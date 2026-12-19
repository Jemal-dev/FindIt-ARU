import { randomUUID } from 'node:crypto'
import { database } from '../../config/database.js'
import { AppError } from '../../middleware/errors.js'

function id(value) {
  if (!/^\d{1,18}$/.test(value ?? '') || BigInt(value || '0') < 1n) throw new AppError(400, 'Record ID must be a positive integer.')
  return value
}

function record(body, requiredKey) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AppError(400, 'Provide a catalog value.')
  for (const key of Object.keys(body)) if (key !== requiredKey) throw new AppError(400, 'This catalog field is not accepted.', { [key]: 'This field is not accepted.' })
  if (requiredKey === 'isActive') {
    if (typeof body.isActive !== 'boolean') throw new AppError(400, 'Choose whether this value is active.', { isActive: 'Choose active or inactive.' })
    return { isActive: body.isActive }
  }
  const name = typeof body[requiredKey] === 'string' ? body[requiredKey].trim().replace(/\s+/g, ' ') : ''
  if (name.length < 2 || name.length > (requiredKey === 'name' ? 160 : 80) || /[\u0000-\u001f\u007f]/.test(name)) {
    throw new AppError(400, 'Enter a valid catalog name.', { [requiredKey]: `Enter a name between 2 and ${requiredKey === 'name' ? 160 : 80} characters.` })
  }
  return { name }
}

function slugify(name) {
  const slug = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64)
  return slug || `category-${randomUUID().slice(0, 8)}`
}

export async function listCatalog() {
  const [[categories], [locations]] = await Promise.all([
    database.execute('SELECT id, slug, name, is_active FROM categories ORDER BY name'),
    database.execute('SELECT id, name, is_active FROM locations ORDER BY name'),
  ])
  return {
    categories: categories.map((row) => ({ id: String(row.id), slug: row.slug, name: row.name, isActive: Boolean(row.is_active) })),
    locations: locations.map((row) => ({ id: String(row.id), name: row.name, isActive: Boolean(row.is_active) })),
  }
}

export async function createCatalogValue(type, body) {
  const { name } = record(body, 'name')
  try {
    if (type === 'category') {
      const slug = slugify(name)
      const [result] = await database.execute('INSERT INTO categories (slug, name) VALUES (?, ?)', [slug, name])
      return { id: String(result.insertId), slug, name, isActive: true }
    }
    const [result] = await database.execute('INSERT INTO locations (name) VALUES (?)', [name])
    return { id: String(result.insertId), name, isActive: true }
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw new AppError(409, `A ${type} with that name already exists.`)
    throw error
  }
}

export async function setCatalogStatus(type, recordId, body) {
  const valueId = id(recordId)
  const { isActive } = record(body, 'isActive')
  const table = type === 'category' ? 'categories' : 'locations'
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const [rows] = await connection.execute(`SELECT id, is_active FROM ${table} WHERE id = ? FOR UPDATE`, [valueId])
    if (!rows[0]) throw new AppError(404, `Campus ${type} was not found.`)
    if (!isActive) {
      const [activeRows] = await connection.execute(`SELECT id FROM ${table} WHERE is_active = 1 FOR UPDATE`)
      if (activeRows.length <= 1) throw new AppError(409, `At least one active ${type} must remain.`)
    }
    await connection.execute(`UPDATE ${table} SET is_active = ? WHERE id = ?`, [isActive ? 1 : 0, valueId])
    await connection.commit()
    return { id: String(valueId), isActive }
  } catch (error) { await connection.rollback(); throw error } finally { connection.release() }
}
