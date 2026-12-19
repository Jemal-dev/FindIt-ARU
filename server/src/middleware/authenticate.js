import jwt from 'jsonwebtoken'
import { database } from '../config/database.js'
import { env } from '../config/env.js'
import { AppError } from './errors.js'

export async function authenticate(request, _response, next) {
  const token = request.cookies?.findit_session
  if (!token) return next(new AppError(401, 'Authentication is required.'))

  let claims
  try {
    claims = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] })
  } catch {
    return next(new AppError(401, 'Your session is invalid or has expired. Please sign in again.'))
  }

  if (typeof claims.sub !== 'string' || typeof claims.jti !== 'string') {
    return next(new AppError(401, 'Your session is invalid. Please sign in again.'))
  }

  try {
    const [rows] = await database.execute(
      `SELECT u.id, u.full_name, u.email, u.role, u.created_at
       FROM users u
       INNER JOIN auth_sessions s ON s.user_id = u.id
       WHERE s.token_id = ? AND s.user_id = ? AND s.revoked_at IS NULL
         AND s.expires_at > UTC_TIMESTAMP(3) AND u.is_active = 1
       LIMIT 1`,
      [claims.jti, claims.sub],
    )

    const row = rows[0]
    if (!row) return next(new AppError(401, 'Your session is no longer active. Please sign in again.'))

    request.user = {
      id: String(row.id),
      fullName: row.full_name,
      email: row.email,
      role: row.role,
      createdAt: row.created_at,
    }
    request.sessionId = claims.jti
    return next()
  } catch (error) {
    return next(error)
  }
}

export function authenticateIfPresent(request, response, next) {
  if (!request.cookies?.findit_session) return next()
  return authenticate(request, response, (error) => {
    if (error?.status === 401) return next()
    return next(error)
  })
}

export function authorizeRoles(...allowedRoles) {
  return (request, _response, next) => {
    if (!request.user) return next(new AppError(401, 'Authentication is required.'))
    if (!allowedRoles.includes(request.user.role)) return next(new AppError(403, 'You do not have permission to access this resource.'))
    return next()
  }
}
