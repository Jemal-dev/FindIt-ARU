import { database } from '../../config/database.js'
import { AppError } from '../../middleware/errors.js'
import { imageStorage, isBlobImageKey, itemImageDirectory } from './image-storage.js'
import { refreshItemMatches } from '../matches/match.service.js'

export { itemImageDirectory }

const itemSelect = `SELECT i.id, i.reporter_id, i.report_type, i.title, i.description,
  i.keywords, i.latitude, i.longitude,
  i.category_id, c.name AS category_name, i.location_id, l.name AS location_name,
  DATE_FORMAT(i.event_date, '%Y-%m-%d') AS event_date, i.status, i.review_status, i.created_at, i.updated_at
  FROM items i
  INNER JOIN categories c ON c.id = i.category_id
  INNER JOIN locations l ON l.id = i.location_id`

function publicItem(row, images = []) {
  return {
    id: String(row.id),
    reportType: row.report_type,
    title: row.title,
    description: row.description,
    keywords: row.keywords ?? '',
    category: { id: String(row.category_id), name: row.category_name },
    location: { id: String(row.location_id), name: row.location_name },
    eventDate: row.event_date,
    coordinates: row.latitude === null || row.latitude === undefined ? null : { latitude: Number(row.latitude), longitude: Number(row.longitude) },
    status: row.status,
    reviewStatus: row.review_status ?? 'approved',
    isClaimed: Boolean(row.has_approved_claim),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    images: images.map((image) => ({
      id: String(image.id),
      url: `/api/items/images/${image.id}`,
      mimeType: image.mime_type,
      sizeBytes: Number(image.file_size),
    })),
  }
}

async function imagesForItems(executor, ids) {
  if (ids.length === 0) return new Map()
  const placeholders = ids.map(() => '?').join(', ')
  const [rows] = await executor.execute(
    `SELECT id, item_id, mime_type, file_size FROM item_images WHERE item_id IN (${placeholders}) ORDER BY display_order, id`,
    ids,
  )
  const byItem = new Map()
  for (const row of rows) {
    const key = String(row.item_id)
    if (!byItem.has(key)) byItem.set(key, [])
    byItem.get(key).push(row)
  }
  return byItem
}

async function saveFilesAndMetadata(connection, itemId, files = [], existingCount = 0, { imageUploads = [], userId, storage = imageStorage } = {}) {
  if (!files.length && !imageUploads.length) return { storageKeys: [], stagedKeys: [] }
  if (files.length && imageUploads.length) throw new AppError(400, 'Submit image files using one upload method at a time.')
  if (imageUploads.length && storage.mode !== 'blob') throw new AppError(400, 'Direct image uploads are only available in production.')
  const uploadCount = files.length + imageUploads.length
  const currentCount = existingCount + uploadCount
  if (currentCount > 4) throw new AppError(400, 'An item can have no more than four images.')

  const stored = []
  try {
    for (let index = 0; index < uploadCount; index += 1) {
      const record = index < files.length
        ? await storage.saveFile(files[index])
        : await storage.promoteStagedImage(imageUploads[index - files.length], userId)
      if (Buffer.byteLength(record.storageKey, 'ascii') > 48) {
        await storage.remove([record.storageKey])
        throw new Error('The image storage identifier does not fit the database column.')
      }
      stored.push(record.storageKey)
      await connection.execute(
        'INSERT INTO item_images (item_id, storage_key, mime_type, file_size, display_order) VALUES (?, ?, ?, ?, ?)',
        [itemId, record.storageKey, record.mimeType, record.size, existingCount + index],
      )
    }
    return { storageKeys: stored, stagedKeys: imageUploads }
  } catch (error) {
    await storage.remove(stored)
    throw error
  }
}

async function ensureCategory(connection, categoryId) {
  const [rows] = await connection.execute('SELECT id FROM categories WHERE id = ? AND is_active = 1 LIMIT 1', [categoryId])
  if (!rows[0]) throw new AppError(400, 'The selected category is unavailable.', { categoryId: 'Choose an available category.' })
}

async function ensureLocation(connection, name) {
  const [result] = await connection.execute(
    'INSERT INTO locations (name) VALUES (?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)',
    [name],
  )
  return String(result.insertId)
}

async function getItemRow(executor, itemId) {
  const [rows] = await executor.execute(`${itemSelect} WHERE i.id = ? LIMIT 1`, [itemId])
  return rows[0]
}

async function getItemForOwner(itemId, executor = database) {
  const row = await getItemRow(executor, itemId)
  if (!row) throw new AppError(404, 'Item report was not found.')
  const imageMap = await imagesForItems(executor, [String(itemId)])
  return publicItem(row, imageMap.get(String(itemId)) ?? [])
}

async function refreshMatchesAfterCommit(itemId, refreshMatches, logger) {
  try {
    await refreshMatches(String(itemId))
  } catch (error) {
    logger.error('Matching refresh failed after the item report was committed.', {
      itemId: String(itemId),
      error: { name: error?.name, message: error?.message, code: error?.code },
    })
  }
}

async function getOwnedItem(connection, itemId, userId, { lock = false } = {}) {
  const [rows] = await connection.execute(
    `SELECT id, reporter_id FROM items WHERE id = ? LIMIT 1${lock ? ' FOR UPDATE' : ''}`,
    [itemId],
  )
  const row = rows[0]
  if (!row) throw new AppError(404, 'Item report was not found.')
  if (String(row.reporter_id) !== String(userId)) throw new AppError(403, 'You can only manage reports you submitted.')
  return row
}

export async function getCategories() {
  const [rows] = await database.query('SELECT id, slug, name FROM categories WHERE is_active = 1 ORDER BY name')
  return rows.map((row) => ({ id: String(row.id), slug: row.slug, name: row.name }))
}

export async function getLocations(search = '') {
  const parameters = search ? [search] : []
  const [rows] = await database.execute(
    `SELECT id, name FROM locations WHERE is_active = 1 ${search ? 'AND LOCATE(LOWER(?), LOWER(name)) > 0' : ''} ORDER BY name LIMIT 100`,
    parameters,
  )
  return rows.map((row) => ({ id: String(row.id), name: row.name }))
}

export async function listItems(filters, { userId, reviewStatus } = {}) {
  const conditions = []
  const values = []
  if (userId) {
    conditions.push('i.reporter_id = ?')
    values.push(userId)
  }
  if (reviewStatus) { conditions.push('i.review_status = ?'); values.push(reviewStatus) }
  else if (!userId) { conditions.push("i.review_status = 'approved'") }
  if (filters.reportType) { conditions.push('i.report_type = ?'); values.push(filters.reportType) }
  if (filters.categoryId) { conditions.push('i.category_id = ?'); values.push(filters.categoryId) }
  if (filters.locationId) { conditions.push('i.location_id = ?'); values.push(filters.locationId) }
  if (filters.status) { conditions.push('i.status = ?'); values.push(filters.status) }
  if (filters.keyword) {
    conditions.push('(LOCATE(LOWER(?), LOWER(i.title)) > 0 OR LOCATE(LOWER(?), LOWER(i.description)) > 0 OR LOCATE(LOWER(?), LOWER(i.keywords)) > 0 OR LOCATE(LOWER(?), LOWER(l.name)) > 0)')
    values.push(filters.keyword, filters.keyword, filters.keyword, filters.keyword)
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const [countRows] = await database.execute(
    `SELECT COUNT(*) AS total FROM items i INNER JOIN locations l ON l.id = i.location_id ${where}`,
    values,
  )
  const total = Number(countRows[0].total)
  const offset = (filters.page - 1) * filters.limit
  const [rows] = await database.execute(
    `${itemSelect} ${where} ORDER BY i.created_at DESC, i.id DESC LIMIT ? OFFSET ?`,
    [...values, filters.limit, offset],
  )
  const imageMap = await imagesForItems(database, rows.map((row) => String(row.id)))
  return {
    items: rows.map((row) => publicItem(row, imageMap.get(String(row.id)) ?? [])),
    pagination: { page: filters.page, limit: filters.limit, total, totalPages: Math.ceil(total / filters.limit) },
  }
}

export async function getItem(itemId, { includeUnreviewed = false } = {}) {
  const row = await getItemRow(database, itemId)
  if (!row) throw new AppError(404, 'Item report was not found.')
  if (!includeUnreviewed && row.review_status !== 'approved') throw new AppError(404, 'Item report was not found.')
  const imageMap = await imagesForItems(database, [String(itemId)])
  return publicItem(row, imageMap.get(String(itemId)) ?? [])
}

export async function getMyItem(userId, itemId) {
  const connection = await database.getConnection()
  try {
    await getOwnedItem(connection, itemId, userId)
  } finally {
    connection.release()
  }
  const [rows] = await database.execute(`${itemSelect} WHERE i.id = ? LIMIT 1`, [itemId])
  if (!rows[0]) throw new AppError(404, 'Item report was not found.')
  const imageMap = await imagesForItems(database, [String(itemId)])
  return publicItem(rows[0], imageMap.get(String(itemId)) ?? [])
}

export async function createItem(userId, input, files, { executor = database, refreshMatches = refreshItemMatches, logger = console, storage = imageStorage } = {}) {
  const connection = await executor.getConnection()
  let savedFiles = []
  let stagedFiles = []
  try {
    await connection.beginTransaction()
    await ensureCategory(connection, input.categoryId)
    const locationId = await ensureLocation(connection, input.locationName)
    const [result] = await connection.execute(
      `INSERT INTO items (reporter_id, report_type, title, description, keywords, category_id, location_id, event_date, latitude, longitude, review_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [userId, input.reportType, input.title, input.description, input.keywords, input.categoryId, locationId, input.eventDate, input.latitude, input.longitude],
    )
    const savedImages = await saveFilesAndMetadata(connection, result.insertId, files, 0, { imageUploads: input.imageUploads, userId, storage })
    savedFiles = savedImages.storageKeys
    stagedFiles = savedImages.stagedKeys
    await connection.commit()
    savedFiles = []
    await refreshMatchesAfterCommit(result.insertId, refreshMatches, logger)
    await storage.remove(stagedFiles)
    return await getItemForOwner(String(result.insertId), executor)
  } catch (error) {
    await connection.rollback()
    await storage.remove(savedFiles)
    throw error
  } finally {
    connection.release()
  }
}

export async function updateItem(userId, itemId, input, files, { executor = database, refreshMatches = refreshItemMatches, logger = console, storage = imageStorage } = {}) {
  const connection = await executor.getConnection()
  let savedFiles = []
  let stagedFiles = []
  try {
    await connection.beginTransaction()
    const owned = await getOwnedItem(connection, itemId, userId, { lock: true })
    await ensureCategory(connection, input.categoryId)
    const locationId = await ensureLocation(connection, input.locationName)
    const [imageCountRows] = await connection.execute('SELECT COUNT(*) AS total FROM item_images WHERE item_id = ?', [itemId])
    const currentImageCount = Number(imageCountRows[0].total)

    await connection.execute(
      `UPDATE items SET title = ?, description = ?, keywords = ?, category_id = ?, location_id = ?, event_date = ?, latitude = ?, longitude = ?, status = COALESCE(?, status), review_status = IF(review_status = 'rejected', 'pending', review_status)
       WHERE id = ? AND reporter_id = ?`,
      [input.title, input.description, input.keywords, input.categoryId, locationId, input.eventDate, input.latitude, input.longitude, input.status, owned.id, userId],
    )
    const savedImages = await saveFilesAndMetadata(connection, itemId, files, currentImageCount, { imageUploads: input.imageUploads, userId, storage })
    savedFiles = savedImages.storageKeys
    stagedFiles = savedImages.stagedKeys
    await connection.commit()
    savedFiles = []
    await refreshMatchesAfterCommit(itemId, refreshMatches, logger)
    await storage.remove(stagedFiles)
    return await getItemForOwner(String(itemId), executor)
  } catch (error) {
    await connection.rollback()
    await storage.remove(savedFiles)
    throw error
  } finally {
    connection.release()
  }
}

export async function removeItemImage(userId, itemId, imageId, { storage = imageStorage, executor = database } = {}) {
  const connection = await executor.getConnection()
  let storageKey
  try {
    await connection.beginTransaction()
    await getOwnedItem(connection, itemId, userId, { lock: true })
    const [rows] = await connection.execute('SELECT storage_key FROM item_images WHERE id = ? AND item_id = ? LIMIT 1', [imageId, itemId])
    if (!rows[0]) throw new AppError(404, 'Item image was not found.')
    storageKey = rows[0].storage_key
    await connection.execute('DELETE FROM item_images WHERE id = ? AND item_id = ?', [imageId, itemId])
    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
  await storage.remove([storageKey])
  return getItemForOwner(String(itemId), executor)
}

export async function deleteItem(userId, itemId, { storage = imageStorage, executor = database } = {}) {
  const connection = await executor.getConnection()
  let storageKeys = []
  try {
    await connection.beginTransaction()
    const owned = await getOwnedItem(connection, itemId, userId, { lock: true })
    const [images] = await connection.execute('SELECT storage_key FROM item_images WHERE item_id = ?', [owned.id])
    storageKeys = images.map((image) => image.storage_key)
    await connection.execute('DELETE FROM items WHERE id = ? AND reporter_id = ?', [owned.id, userId])
    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
  await storage.remove(storageKeys)
}

export async function getImage(imageId, viewer, { storage = imageStorage, executor = database } = {}) {
  const [rows] = await executor.execute(
    `SELECT im.storage_key, im.mime_type, im.file_size, i.reporter_id, i.review_status
     FROM item_images im INNER JOIN items i ON i.id = im.item_id
     WHERE im.id = ? LIMIT 1`,
    [imageId],
  )
  const image = rows[0]
  if (!image) throw new AppError(404, 'Item image was not found.')
  if (image.review_status !== 'approved' && viewer?.role !== 'admin' && String(image.reporter_id) !== String(viewer?.id ?? '')) throw new AppError(404, 'Item image was not found.')
  const isBlob = isBlobImageKey(image.storage_key)
  const storedImage = await storage.get(image.storage_key)
  if (!storedImage) throw new AppError(404, 'Item image was not found.')
  if (isBlob && (storedImage.mimeType !== image.mime_type || Number(storedImage.size) !== Number(image.file_size))) {
    throw new AppError(404, 'Item image was not found.')
  }
  return { ...storedImage, mimeType: image.mime_type, size: Number(image.file_size), restricted: image.review_status !== 'approved', isBlob }
}

export async function assertImageUploadOwnership(userId, itemId, uploadCount = 1) {
  if (itemId === null || itemId === undefined || itemId === '') return
  const [rows] = await database.execute(
    `SELECT i.id, (SELECT COUNT(*) FROM item_images im WHERE im.item_id = i.id) AS image_count
     FROM items i WHERE i.id = ? AND i.reporter_id = ? LIMIT 1`,
    [itemId, userId],
  )
  if (!rows[0]) throw new AppError(403, 'You can only upload images for reports you submitted.')
  if (Number(rows[0].image_count) + uploadCount > 4) throw new AppError(400, 'An item can have no more than four images.')
}

export async function listReviewQueue(filters) {
  const statusConditions = {
    pending: "i.review_status = 'pending'",
    approved: "i.review_status = 'approved'",
    rejected: "i.review_status = 'rejected'",
    claimed: "EXISTS (SELECT 1 FROM claims cl WHERE cl.item_id = i.id AND cl.status = 'approved')",
    closed: "i.status = 'closed'",
  }
  const conditions = statusConditions[filters.reviewStatus] ? [statusConditions[filters.reviewStatus]] : []
  const values = []
  if (filters.reportType) { conditions.push('i.report_type = ?'); values.push(filters.reportType) }
  if (filters.categoryId) { conditions.push('i.category_id = ?'); values.push(filters.categoryId) }
  if (filters.keyword) {
    conditions.push('(LOCATE(LOWER(?), LOWER(i.title)) > 0 OR LOCATE(LOWER(?), LOWER(i.description)) > 0 OR LOCATE(LOWER(?), LOWER(i.keywords)) > 0 OR LOCATE(LOWER(?), LOWER(l.name)) > 0)')
    values.push(filters.keyword, filters.keyword, filters.keyword, filters.keyword)
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const [countRows] = await database.execute(`SELECT COUNT(*) AS total FROM items i INNER JOIN locations l ON l.id = i.location_id ${where}`, values)
  const reviewSelect = itemSelect
    .replace('i.status, i.review_status,', "i.status, i.review_status, EXISTS (SELECT 1 FROM claims cl WHERE cl.item_id = i.id AND cl.status = 'approved') AS has_approved_claim, u.full_name AS reporter_name, u.email AS reporter_email,")
    .replace('FROM items i', 'FROM items i INNER JOIN users u ON u.id = i.reporter_id')
  const [rows] = await database.execute(
    `${reviewSelect} ${where} ORDER BY i.created_at ASC, i.id ASC LIMIT ? OFFSET ?`,
    [...values, filters.limit, (filters.page - 1) * filters.limit],
  )
  const imageMap = await imagesForItems(database, rows.map((row) => String(row.id)))
  return { items: rows.map((row) => ({ ...publicItem(row, imageMap.get(String(row.id)) ?? []), reporter: { fullName: row.reporter_name, email: row.reporter_email } })), pagination: { page: filters.page, limit: filters.limit, total: Number(countRows[0].total), totalPages: Math.ceil(Number(countRows[0].total) / filters.limit) } }
}

export async function reviewItem(user, itemId, decision) {
  const connection = await database.getConnection()
  try {
    await connection.beginTransaction()
    const [rows] = await connection.execute('SELECT id, reporter_id, title, review_status FROM items WHERE id = ? FOR UPDATE', [itemId])
    const item = rows[0]
    if (!item) throw new AppError(404, 'Item report was not found.')
    if (item.review_status !== 'pending') throw new AppError(409, 'This report has already been reviewed.')
    await connection.execute('UPDATE items SET review_status = ? WHERE id = ?', [decision, itemId])
    await connection.execute(
      `INSERT INTO notifications (user_id, event_type, title, message, related_item_id)
       VALUES (?, 'report_updated', ?, ?, ?)`,
      [item.reporter_id, decision === 'approved' ? 'Your report is now visible' : 'Your report was not approved', decision === 'approved' ? `Your report “${item.title}” is now visible to the campus community.` : `Your report “${item.title}” was not approved. Please review the details or contact campus support.`, itemId],
    )
    await connection.commit()
  } catch (error) { await connection.rollback(); throw error } finally { connection.release() }
  if (decision === 'approved') await refreshItemMatches(itemId)
  const [rows] = await database.execute(`${itemSelect} WHERE i.id = ? LIMIT 1`, [itemId])
  const imageMap = await imagesForItems(database, [String(itemId)])
  return publicItem(rows[0], imageMap.get(String(itemId)) ?? [])
}
