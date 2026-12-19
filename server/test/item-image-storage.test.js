import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { AppError } from '../src/middleware/errors.js'
import { createPresignItemImageUpload } from '../src/modules/items/image-upload.controller.js'
import { createLocalImageStorage, createVercelBlobImageStorage } from '../src/modules/items/image-storage.js'
import { createItem, deleteItem, getImage, removeItemImage, updateItem } from '../src/modules/items/item.service.js'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==', 'base64')
const reportInput = {
  reportType: 'lost', title: 'Blue notebook',
  description: 'Blue ruled notebook with a silver star sticker on the front cover.',
  keywords: '', categoryId: '1', locationName: 'Main library reading room',
  eventDate: '2026-06-05', latitude: null, longitude: null, status: 'open',
}
const itemRow = {
  id: '77', reporter_id: '5', report_type: 'lost', title: 'Blue notebook',
  description: reportInput.description, keywords: '', latitude: null, longitude: null,
  category_id: '1', category_name: 'Electronics', location_id: '42', location_name: 'Main library reading room',
  event_date: '2026-06-05', status: 'open', review_status: 'pending', created_at: new Date(), updated_at: new Date(),
}

function mockExecutor() {
  const state = { committed: false, rollbacks: 0, released: false, images: [], itemDeleted: false, item: { ...itemRow } }
  const connection = {
    async beginTransaction() {},
    async commit() { state.committed = true },
    async rollback() { state.rollbacks += 1 },
    release() { state.released = true },
    async execute(sql, values = []) {
      if (sql.startsWith('SELECT id FROM categories')) return [[{ id: '1' }], []]
      if (sql.startsWith('INSERT INTO locations')) return [{ insertId: '42' }, []]
      if (sql.startsWith('INSERT INTO items')) {
        state.item.report_type = values[1]
        state.item.title = values[2]
        state.item.description = values[3]
        state.item.keywords = values[4]
        state.item.event_date = values[7]
        return [{ insertId: '77' }, []]
      }
      if (sql.startsWith('SELECT id, reporter_id FROM items')) return [[{ id: '77', reporter_id: '5' }], []]
      if (sql.startsWith('SELECT COUNT(*) AS total FROM item_images')) return [[{ total: state.images.length }], []]
      if (sql.startsWith('UPDATE items SET')) {
        state.item.title = values[0]
        state.item.description = values[1]
        state.item.keywords = values[2]
        state.item.event_date = values[5]
        return [{ affectedRows: 1 }, []]
      }
      if (sql.startsWith('INSERT INTO item_images')) {
        state.images.push({ id: String(state.images.length + 1), item_id: '77', storage_key: values[1], mime_type: values[2], file_size: values[3], display_order: values[4] })
        return [{ insertId: String(state.images.length) }, []]
      }
      if (sql.startsWith('SELECT storage_key FROM item_images WHERE id')) {
        const image = state.images.find((entry) => entry.id === String(values[0]))
        return [[image ? { storage_key: image.storage_key } : undefined].filter(Boolean), []]
      }
      if (sql.startsWith('SELECT storage_key FROM item_images WHERE item_id')) return [state.images.map(({ storage_key }) => ({ storage_key })), []]
      if (sql.startsWith('DELETE FROM item_images')) {
        state.images = state.images.filter((entry) => entry.id !== String(values[0]))
        return [{ affectedRows: 1 }, []]
      }
      if (sql.startsWith('DELETE FROM items')) { state.itemDeleted = true; return [{ affectedRows: 1 }, []] }
      throw new Error(`Unexpected transaction query: ${sql}`)
    },
  }
  const executor = {
    async getConnection() { return connection },
    async execute(sql, values = []) {
      if (sql.startsWith('SELECT i.id, i.reporter_id')) return [[{ ...state.item }], []]
      if (sql.startsWith('SELECT id, item_id, mime_type, file_size FROM item_images')) {
        return [state.images.map(({ id, item_id, mime_type, file_size }) => ({ id, item_id, mime_type, file_size })), []]
      }
      if (sql.startsWith('SELECT im.storage_key')) {
        const image = state.images.find((entry) => entry.id === String(values[0]))
        return [[image ? { ...image, reporter_id: '5', review_status: 'pending' } : undefined].filter(Boolean), []]
      }
      throw new Error(`Unexpected executor query: ${sql}`)
    },
  }
  return { executor, state }
}

function fakeBlobStore({ failPut = false } = {}) {
  const files = new Map()
  const calls = { deleted: [], puts: [], gets: [] }
  return {
    files,
    calls,
    async put(key, body, options) {
      calls.puts.push({ key, options })
      if (failPut) throw new Error('Blob write failed')
      files.set(key, { body: Buffer.from(body), contentType: options.contentType })
      return { pathname: key }
    },
    async get(key, options) {
      calls.gets.push({ key, options })
      const file = files.get(key)
      if (!file) return null
      return { statusCode: 200, blob: { size: file.body.length, contentType: file.contentType }, stream: new Response(file.body).body }
    },
    async del(key, options) {
      calls.deleted.push({ key, options })
      files.delete(key)
    },
  }
}

test('local filesystem storage keeps private UUID files and removes them', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'findit-local-images-'))
  try {
    const storage = createLocalImageStorage({ directory })
    const stored = await storage.saveFile({ buffer: png, mimetype: 'image/png' })
    assert.match(stored.storageKey, /^[0-9a-f-]{36}\.png$/i)
    assert.equal((await storage.get(stored.storageKey)).path.includes(directory), true)
    assert.equal(stored.size, png.length)
    await storage.remove([stored.storageKey])
    await assert.rejects(readFile(path.join(directory, stored.storageKey)), { code: 'ENOENT' })
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

test('private Blob storage verifies staging ownership, content and schema-safe keys', async () => {
  const blob = fakeBlobStore()
  const storage = createVercelBlobImageStorage(blob)
  const stagedKey = `pending/5/550e8400-e29b-41d4-a716-446655440000.png`
  blob.files.set(stagedKey, { body: png, contentType: 'image/png' })

  await assert.rejects(storage.verifyPendingImage(stagedKey, '6'), AppError)
  const promoted = await storage.promoteStagedImage(stagedKey, '5')
  assert.match(promoted.storageKey, /^items\/[0-9a-f-]{36}\.png$/i)
  assert.ok(Buffer.byteLength(promoted.storageKey, 'ascii') <= 48)
  assert.equal(promoted.size, png.length)
  assert.equal(blob.calls.puts[0].options.access, 'private')
  assert.deepEqual((await storage.get(promoted.storageKey)).buffer, png)
  await storage.remove([promoted.storageKey])
  assert.equal(blob.files.has(promoted.storageKey), false)
  assert.equal(blob.calls.deleted.at(-1).options.access, 'private')
})

test('private Blob storage rejects invalid actual image bytes and cleans failed writes', async () => {
  const blob = fakeBlobStore()
  const storage = createVercelBlobImageStorage(blob)
  const stagedKey = 'pending/5/550e8400-e29b-41d4-a716-446655440000.png'
  blob.files.set(stagedKey, { body: Buffer.from('not an image'), contentType: 'image/png' })
  await assert.rejects(storage.verifyPendingImage(stagedKey, '5'), AppError)

  const failing = createVercelBlobImageStorage(fakeBlobStore({ failPut: true }))
  await assert.rejects(failing.saveFile({ buffer: png, mimetype: 'image/png' }), /Blob write failed/)
})

test('presigned upload authorization requires an authenticated owner and scopes limits to one private path', async () => {
  const storage = { mode: 'blob', async verifyPendingImage() {}, async remove() {} }
  let issued = 0
  let options
  const route = createPresignItemImageUpload({
    storage,
    getUser: async () => ({ id: '5' }),
    checkOwnership: async (userId, itemId, count) => {
      assert.deepEqual([userId, itemId, count], ['5', '77', 2])
    },
    signToken: async (value) => { issued += 1; return { token: 'signed', ...value } },
    uploadHandler: async (value) => { options = await value.getSignedToken('pending/5/550e8400-e29b-41d4-a716-446655440000.png', JSON.stringify({ itemId: '77', imageCount: 2 })); return { presignedUrlPayload: 'test' } },
  })
  let responsePayload
  await route({ body: {} }, { json(value) { responsePayload = value; return value } }, (error) => { throw error })
  assert.equal(responsePayload.presignedUrlPayload, 'test')
  assert.equal(issued, 1)
  assert.equal(options.urlOptions.maximumSizeInBytes, 5 * 1024 * 1024)
  assert.equal(options.urlOptions.ttlDays, 1)
  assert.equal(options.urlOptions.addRandomSuffix, false)
  assert.equal(JSON.parse(options.urlOptions.tokenPayload).userId, '5')

  const denied = createPresignItemImageUpload({ storage, getUser: async () => { throw new AppError(401, 'Authentication is required.') }, signToken: async () => { throw new Error('must not sign') }, uploadHandler: async ({ getSignedToken }) => getSignedToken('pending/5/550e8400-e29b-41d4-a716-446655440000.png', JSON.stringify({ imageCount: 1 })) })
  let authError
  await denied({ body: {} }, { json() {} }, (error) => { authError = error })
  assert.ok(authError)
  assert.equal(issued, 1)
})

test('invalid completed Blob uploads are deleted through the verified callback', async () => {
  const removed = []
  const storage = {
    mode: 'blob',
    async verifyPendingImage() { throw new AppError(400, 'The image bytes are invalid.') },
    async remove(keys) { removed.push(...keys) },
  }
  const pathname = 'pending/5/550e8400-e29b-41d4-a716-446655440000.png'
  const tokenPayload = JSON.stringify({ userId: '5', pathname })
  const route = createPresignItemImageUpload({
    storage,
    uploadHandler: async ({ onUploadCompleted }) => {
      await onUploadCompleted({ blob: { pathname }, tokenPayload })
      return { ok: true }
    },
  })
  let callbackError
  await route({ body: {} }, { json() {} }, (error) => { callbackError = error })
  assert.match(callbackError.message, /image bytes are invalid/i)
  assert.deepEqual(removed, [pathname])
})

test('report creation and update attach only staged images and clean staging after commit', async () => {
  const { executor, state } = mockExecutor()
  const removed = []
  const storage = {
    mode: 'blob',
    async promoteStagedImage(key, ownerId) {
      assert.equal(ownerId, '5')
      return { storageKey: `items/${key.split('/').at(-1)}`, mimeType: 'image/png', size: png.length }
    },
    async saveFile() { throw new Error('Blob report must not proxy browser files') },
    async remove(keys) { removed.push(...keys) },
  }
  const firstStage = 'pending/5/550e8400-e29b-41d4-a716-446655440000.png'
  const created = await createItem('5', { ...reportInput, imageUploads: [firstStage] }, [], {
    executor, storage, refreshMatches: async () => {}, logger: { error() {} },
  })
  assert.equal(created.id, '77')
  assert.equal(state.committed, true)
  assert.equal(state.images.length, 1)
  assert.deepEqual(removed, [firstStage])

  const secondStage = 'pending/5/550e8400-e29b-41d4-a716-446655440001.png'
  const updated = await updateItem('5', '77', { ...reportInput, imageUploads: [secondStage] }, [], {
    executor, storage, refreshMatches: async () => {}, logger: { error() {} },
  })
  assert.equal(updated.images.length, 2)
  assert.deepEqual(removed, [firstStage, secondStage])
})

test('image retrieval preserves reporter/admin access for restricted images and returns private bytes', async () => {
  const { executor, state } = mockExecutor()
  const storageKey = 'items/550e8400-e29b-41d4-a716-446655440000.png'
  state.images.push({ id: '1', item_id: '77', storage_key: storageKey, mime_type: 'image/png', file_size: png.length })
  const storage = { async get(key) { assert.equal(key, storageKey); return { buffer: png, mimeType: 'image/png', size: png.length } } }
  const queryExecutor = {
    ...executor,
    async execute(sql, values = []) {
      if (sql.startsWith('SELECT im.storage_key')) return [[{ ...state.images[0], reporter_id: '5', review_status: 'pending' }], []]
      return executor.execute(sql, values)
    },
  }
  const image = await getImage('1', { id: '5', role: 'student' }, { executor: queryExecutor, storage })
  assert.equal(image.restricted, true)
  assert.equal(image.isBlob, true)
  assert.deepEqual(image.buffer, png)
  await assert.rejects(getImage('1', { id: '6', role: 'student' }, { executor: queryExecutor, storage }), { status: 404 })
  assert.equal((await getImage('1', { id: '6', role: 'admin' }, { executor: queryExecutor, storage })).restricted, true)
})

test('image deletion verifies report ownership before deleting private Blob objects', async () => {
  const { executor, state } = mockExecutor()
  const storageKey = 'items/550e8400-e29b-41d4-a716-446655440000.png'
  state.images.push({ id: '1', item_id: '77', storage_key: storageKey, mime_type: 'image/png', file_size: png.length })
  const removed = []
  const storage = { async remove(keys) { removed.push(...keys) } }
  await removeItemImage('5', '77', '1', { executor, storage })
  assert.deepEqual(removed, [storageKey])

  const unauthorizedExecutor = {
    ...executor,
    async getConnection() {
      const connection = await executor.getConnection()
      return { ...connection, async execute(sql, values) {
        if (sql.startsWith('SELECT id, reporter_id FROM items')) return [[{ id: '77', reporter_id: 'other-user' }], []]
        return connection.execute(sql, values)
      } }
    },
  }
  await assert.rejects(deleteItem('6', '77', { executor: unauthorizedExecutor, storage }), { status: 403 })
  assert.deepEqual(removed, [storageKey])
})
