import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { database } from '../../config/database.js'
import { env } from '../../config/env.js'
import { AppError } from '../../middleware/errors.js'

const BCRYPT_ROUNDS = 12

function toPublicUser(row) {
  return {
    id: String(row.id),
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
  }
}

async function createSession(user, executor = database) {
  const tokenId = randomUUID()
  const expiresAt = new Date(Date.now() + env.jwtExpiresInSeconds * 1000)

  await executor.execute(
    'INSERT INTO auth_sessions (token_id, user_id, expires_at) VALUES (?, ?, ?)',
    [tokenId, user.id, expiresAt],
  )

  const token = jwt.sign({}, env.jwtSecret, {
    algorithm: 'HS256',
    subject: String(user.id),
    jwtid: tokenId,
    expiresIn: env.jwtExpiresInSeconds,
  })

  return { token, expiresAt }
}

export async function registerUser(input) {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS)
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const [result] = await connection.execute(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [input.fullName, input.email, passwordHash, input.role],
    )
    const [rows] = await connection.execute(
      'SELECT id, full_name, email, role, created_at FROM users WHERE id = ? LIMIT 1',
      [result.insertId],
    )
    const userRow = rows[0]
    const session = await createSession(userRow, connection)
    await connection.commit()
    return { user: toPublicUser(userRow), ...session }
  } catch (error) {
    await connection.rollback()
    if (error.code === 'ER_DUP_ENTRY') throw new AppError(409, 'An account with this email already exists.', { email: 'This email is already registered.' })
    throw error
  } finally {
    connection.release()
  }
}

export async function loginUser(input) {
  const [rows] = await database.execute(
    'SELECT id, full_name, email, password_hash, role, created_at, is_active FROM users WHERE email = ? LIMIT 1',
    [input.email],
  )
  const userRow = rows[0]
  const passwordMatches = userRow
    ? await bcrypt.compare(input.password, userRow.password_hash)
    : await bcrypt.compare(input.password, '$2a$12$C6UzMDM.H6dfI/f/IKcEe.3qWL0hwvGBiD78y5c8dQp2cRjNGdAvu')

  if (!userRow || !userRow.is_active || !passwordMatches) {
    throw new AppError(401, 'Email or password is incorrect.')
  }

  const session = await createSession(userRow)
  return { user: toPublicUser(userRow), ...session }
}

export async function updateUserProfile(userId, input) {
  try {
    await database.execute('UPDATE users SET full_name = ?, email = ? WHERE id = ?', [input.fullName, input.email, userId])
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw new AppError(409, 'An account with this email already exists.', { email: 'This email is already registered.' })
    throw error
  }
  const [rows] = await database.execute('SELECT id, full_name, email, role, created_at FROM users WHERE id = ? LIMIT 1', [userId])
  if (!rows[0]) throw new AppError(404, 'User account was not found.')
  return toPublicUser(rows[0])
}

export async function changeUserPassword(userId, currentSessionId, input) {
  const [rows] = await database.execute('SELECT password_hash FROM users WHERE id = ? AND is_active = 1 LIMIT 1', [userId])
  if (!rows[0]) throw new AppError(404, 'User account was not found.')
  if (!await bcrypt.compare(input.currentPassword, rows[0].password_hash)) throw new AppError(400, 'Your current password is incorrect.', { currentPassword: 'Check your current password.' })
  const passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS)
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    await connection.execute('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, userId])
    await connection.execute('UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE user_id = ? AND token_id <> ? AND revoked_at IS NULL', [userId, currentSessionId])
    await connection.commit()
  } catch (error) { await connection.rollback(); throw error } finally { connection.release() }
}

export async function revokeSession(tokenId, userId) {
  await database.execute(
    'UPDATE auth_sessions SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP(3)) WHERE token_id = ? AND user_id = ?',
    [tokenId, userId],
  )
}

export async function revokeToken(token) {
  let claims
  try {
    claims = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'], ignoreExpiration: true })
  } catch {
    // Clearing an invalid cookie remains an idempotent logout.
    return
  }
  if (typeof claims.jti === 'string' && typeof claims.sub === 'string') {
    await revokeSession(claims.jti, claims.sub)
  }
}
