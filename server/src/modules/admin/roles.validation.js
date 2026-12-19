import { AppError } from '../../middleware/errors.js'

const supportedRoles = new Set(['student', 'instructor', 'staff', 'admin'])

export function validateRoleChange(userId, body) {
  const fields = {}
  if (!/^\d{1,18}$/.test(userId) || BigInt(userId || '0') < 1n) fields.userId = 'A valid account ID is required.'
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { fields: { role: 'Choose a supported role.' } }
  for (const key of Object.keys(body)) {
    if (key !== 'role') fields[key] = 'This field is not accepted.'
  }
  if (typeof body.role !== 'string' || !supportedRoles.has(body.role)) fields.role = 'Choose student, instructor, staff, or admin.'
  return Object.keys(fields).length ? { fields } : { value: { userId, role: body.role } }
}

export function validateUserListQuery(query) {
  const fields = {}
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 100) : ''
  const role = query.role ?? ''
  const status = query.status ?? ''
  const page = query.page === undefined ? 1 : Number(query.page)
  const limit = query.limit === undefined ? 20 : Number(query.limit)
  if (role && !['student', 'instructor', 'staff', 'admin'].includes(role)) fields.role = 'Choose a supported role.'
  if (status && !['active', 'inactive'].includes(status)) fields.status = 'Choose active or inactive.'
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000) fields.page = 'Choose a valid page.'
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) fields.limit = 'Choose a page size between 1 and 100.'
  if (Object.keys(fields).length) throw new AppError(400, 'Invalid user filters.', fields)
  return { search, role, status, page, limit }
}

export function validateUserStatus(userId, body) {
  if (!/^\d{1,18}$/.test(userId ?? '') || BigInt(userId || '0') < 1n) throw new AppError(400, 'User ID must be a positive integer.')
  if (!body || typeof body !== 'object' || typeof body.isActive !== 'boolean') throw new AppError(400, 'Choose whether the account should be active.', { isActive: 'Choose active or inactive.' })
  return { userId, isActive: body.isActive }
}

export function validateAdminAccount(body) {
  const fields = {}
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { fields: { form: 'Provide administrator account details.' } }
  for (const key of Object.keys(body)) if (!['fullName', 'email', 'password'].includes(key)) fields[key] = 'This field is not accepted.'
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim().replace(/\s+/g, ' ') : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  if (fullName.length < 2 || fullName.length > 120 || /[\u0000-\u001f\u007f]/.test(fullName)) fields.fullName = 'Enter a name between 2 and 120 characters.'
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fields.email = 'Enter a valid email address.'
  if (password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) fields.password = 'Use a password between 12 and 72 bytes.'
  return Object.keys(fields).length ? { fields } : { value: { fullName, email, password } }
}
