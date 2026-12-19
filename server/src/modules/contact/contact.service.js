import { database } from '../../config/database.js'
import { AppError } from '../../middleware/errors.js'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const invalidText = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/

function readText(body, key, { required = true, min = 1, max }) {
  const value = typeof body[key] === 'string' ? body[key].trim().replace(/\s+/g, ' ') : ''
  if (!value && !required) return ''
  if (value.length < min || value.length > max || invalidText.test(value)) return null
  return value
}

export function validateContactMessage(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AppError(400, 'Provide your contact details and message.')
  const allowed = new Set(['name', 'phone', 'email', 'subject', 'message'])
  const fields = {}
  for (const key of Object.keys(body)) if (!allowed.has(key)) fields[key] = 'This field is not accepted.'

  const name = readText(body, 'name', { min: 2, max: 120 })
  const phone = readText(body, 'phone', { required: false, min: 0, max: 32 })
  const email = readText(body, 'email', { min: 3, max: 254 })
  const subject = readText(body, 'subject', { min: 3, max: 160 })
  const message = typeof body.message === 'string' ? body.message.trim() : ''

  if (name === null) fields.name = 'Enter a name between 2 and 120 characters.'
  if (phone === null || (phone && !/^\+?[0-9() .-]{7,32}$/.test(phone))) fields.phone = 'Enter a valid phone number, or leave this field blank.'
  if (email === null || (email && !emailPattern.test(email))) fields.email = 'Enter a valid email address.'
  if (subject === null) fields.subject = 'Enter a subject between 3 and 160 characters.'
  if (message.length < 10 || message.length > 5000 || invalidText.test(message)) fields.message = 'Enter a message between 10 and 5,000 characters.'
  if (Object.keys(fields).length) throw new AppError(400, 'Please correct the highlighted fields.', fields)

  return { name, phone: phone || null, email: email.toLowerCase(), subject, message }
}

export async function createContactMessage(input) {
  const [result] = await database.execute(
    'INSERT INTO contact_messages (name, phone, email, subject, message) VALUES (?, ?, ?, ?, ?)',
    [input.name, input.phone, input.email, input.subject, input.message],
  )
  return { id: String(result.insertId), status: 'new', createdAt: new Date().toISOString() }
}

export function validateContactListQuery(query) {
  const status = query.status ?? ''
  const page = Number(query.page ?? 1)
  const limit = Number(query.limit ?? 20)
  if (status && !['new', 'read', 'closed'].includes(status)) throw new AppError(400, 'Choose a valid contact message status.', { status: 'Choose new, read, or closed.' })
  if (!Number.isInteger(page) || page < 1 || page > 1000000) throw new AppError(400, 'Page must be a positive integer.', { page: 'Enter a valid page.' })
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new AppError(400, 'Limit must be between 1 and 50.', { limit: 'Enter a limit from 1 to 50.' })
  return { status, page, limit }
}

export async function listContactMessages({ status, page, limit }) {
  const where = status ? 'WHERE status = ?' : ''
  const values = status ? [status] : []
  const [[count]] = await database.execute(`SELECT COUNT(*) AS total FROM contact_messages ${where}`, values)
  const total = Number(count.total)
  const offset = (page - 1) * limit
  const [rows] = await database.execute(
    `SELECT id, name, phone, email, subject, message, status, created_at, updated_at
     FROM contact_messages ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
    [...values, limit, offset],
  )
  return {
    messages: rows.map((row) => ({
      id: String(row.id), name: row.name, phone: row.phone, email: row.email,
      subject: row.subject, message: row.message, status: row.status,
      createdAt: row.created_at, updatedAt: row.updated_at,
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
}

export async function updateContactMessageStatus(id, status) {
  if (!/^\d{1,18}$/.test(id ?? '') || BigInt(id || '0') < 1n) throw new AppError(400, 'Contact message ID must be a positive integer.')
  if (!['read', 'closed'].includes(status)) throw new AppError(400, 'Choose read or closed.', { status: 'Choose read or closed.' })
  const [result] = await database.execute('UPDATE contact_messages SET status = ? WHERE id = ?', [status, id])
  if (!result.affectedRows) throw new AppError(404, 'Contact message was not found.')
  return { id, status }
}
