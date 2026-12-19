import { database } from '../../config/database.js'
import { AppError } from '../../middleware/errors.js'
import bcrypt from 'bcryptjs'

export async function listUsers(filters) {
  const conditions = []
  const values = []
  if (filters.search) {
    conditions.push('(LOCATE(LOWER(?), LOWER(full_name)) > 0 OR LOCATE(LOWER(?), LOWER(email)) > 0)')
    values.push(filters.search, filters.search)
  }
  if (filters.role) { conditions.push('role = ?'); values.push(filters.role) }
  if (filters.status) { conditions.push('is_active = ?'); values.push(filters.status === 'active' ? 1 : 0) }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const [countRows] = await database.execute(`SELECT COUNT(*) AS total FROM users ${where}`, values)
  const [rows] = await database.execute(
    `SELECT id, full_name, email, role, is_active, created_at
     FROM users ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
    [...values, filters.limit, (filters.page - 1) * filters.limit],
  )
  return {
    users: rows.map((row) => ({ id: String(row.id), fullName: row.full_name, email: row.email, role: row.role, isActive: Boolean(row.is_active), createdAt: row.created_at })),
    pagination: { page: filters.page, limit: filters.limit, total: Number(countRows[0].total), totalPages: Math.ceil(Number(countRows[0].total) / filters.limit) },
  }
}

export async function createAdminAccount(input) {
  const passwordHash = await bcrypt.hash(input.password, 12)
  try {
    const [result] = await database.execute(
      "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
      [input.fullName, input.email, passwordHash],
    )
    const [rows] = await database.execute('SELECT id, full_name, email, role, is_active, created_at FROM users WHERE id = ? LIMIT 1', [result.insertId])
    const row = rows[0]
    return { id: String(row.id), fullName: row.full_name, email: row.email, role: row.role, isActive: Boolean(row.is_active), createdAt: row.created_at }
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw new AppError(409, 'An account with this email already exists.', { email: 'This email is already registered.' })
    throw error
  }
}

export async function getAdminAnalytics() {
  const [[summaryRows], [monthlyRows], [categoryRows], [locationRows]] = await Promise.all([
    database.execute(`SELECT
      COUNT(*) AS total_reports,
      SUM(report_type = 'lost') AS lost_reports,
      SUM(report_type = 'found') AS found_reports,
      SUM(status = 'open') AS open_reports,
      SUM(review_status = 'pending') AS pending_reports,
      SUM(status = 'resolved') AS resolved_reports,
      SUM(review_status = 'approved') AS approved_reports,
      SUM(review_status = 'rejected') AS rejected_reports
      FROM items`),
    database.execute(`SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, report_type, COUNT(*) AS total
      FROM items WHERE created_at >= DATE_SUB(UTC_DATE(), INTERVAL 5 MONTH)
      GROUP BY month, report_type ORDER BY month`),
    database.execute(`SELECT c.name, COUNT(i.id) AS total FROM categories c
      INNER JOIN items i ON i.category_id = c.id GROUP BY c.id, c.name ORDER BY total DESC, c.name LIMIT 8`),
    database.execute(`SELECT l.name, COUNT(i.id) AS total FROM locations l
      INNER JOIN items i ON i.location_id = l.id GROUP BY l.id, l.name ORDER BY total DESC, l.name LIMIT 8`),
  ])
  const [userRows] = await database.query('SELECT COUNT(*) AS total, SUM(is_active = 1) AS active, SUM(role = \'admin\') AS admins FROM users')
  const [claimRows] = await database.query("SELECT COUNT(*) AS total, SUM(status = 'pending') AS pending, SUM(status = 'approved') AS approved FROM claims")
  return {
    summary: Object.fromEntries(Object.entries(summaryRows[0]).map(([key, value]) => [key, Number(value ?? 0)])),
    users: Object.fromEntries(Object.entries(userRows[0]).map(([key, value]) => [key, Number(value ?? 0)])),
    claims: Object.fromEntries(Object.entries(claimRows[0]).map(([key, value]) => [key, Number(value ?? 0)])),
    monthly: monthlyRows.map((row) => ({ month: row.month, reportType: row.report_type, total: Number(row.total) })),
    categories: categoryRows.map((row) => ({ name: row.name, total: Number(row.total) })),
    locations: locationRows.map((row) => ({ name: row.name, total: Number(row.total) })),
  }
}

export async function changeUserStatus(actorId, userId, isActive) {
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const [rows] = await connection.execute('SELECT id, full_name, email, role, is_active, created_at FROM users WHERE id = ? FOR UPDATE', [userId])
    const target = rows[0]
    if (!target) throw new AppError(404, 'User account was not found.')
    if (!isActive && String(actorId) === String(userId)) throw new AppError(409, 'You cannot deactivate your own administrator account.')
    if (!isActive && target.role === 'admin' && target.is_active) {
      const [admins] = await connection.query("SELECT id FROM users WHERE role = 'admin' AND is_active = 1 FOR UPDATE")
      if (admins.length <= 1) throw new AppError(409, 'The last active administrator cannot be deactivated.')
    }
    await connection.execute('UPDATE users SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, userId])
    if (!isActive) await connection.execute('UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP(3) WHERE user_id = ? AND revoked_at IS NULL', [userId])
    await connection.commit()
    return { id: String(target.id), fullName: target.full_name, email: target.email, role: target.role, isActive, createdAt: target.created_at }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally { connection.release() }
}

export async function changeUserRole(userId, role) {
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const [users] = await connection.execute(
      'SELECT id, full_name, email, role, created_at FROM users WHERE id = ? FOR UPDATE',
      [userId],
    )
    const target = users[0]
    if (!target) throw new AppError(404, 'User account was not found.')

    if (target.role === 'admin' && role !== 'admin') {
      const [admins] = await connection.query('SELECT id FROM users WHERE role = \'admin\' AND is_active = 1 FOR UPDATE')
      if (admins.length <= 1) throw new AppError(409, 'The last active administrator cannot be demoted.')
    }

    await connection.execute('UPDATE users SET role = ? WHERE id = ?', [role, userId])
    await connection.commit()
    return {
      id: String(target.id),
      fullName: target.full_name,
      email: target.email,
      role,
      createdAt: target.created_at,
    }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}
