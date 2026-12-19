import assert from 'node:assert/strict'
import test from 'node:test'
import { createItem, updateItem } from '../src/modules/items/item.service.js'

const savedItemRow = {
  id: '77', reporter_id: '5', report_type: 'lost', title: 'Blue notebook',
  description: 'Blue ruled notebook with a silver star sticker on the front cover.',
  keywords: '', latitude: null, longitude: null, category_id: '1', category_name: 'Electronics',
  location_id: '42', location_name: 'Main library reading room', event_date: '2026-06-05',
  status: 'open', review_status: 'pending', created_at: new Date(), updated_at: new Date(),
}

function mockExecutor() {
  const state = { committed: false, rollbacks: 0, released: false }
  const itemRow = { ...savedItemRow }
  const connection = {
    async beginTransaction() {},
    async commit() { state.committed = true },
    async rollback() { state.rollbacks += 1 },
    release() { state.released = true },
    async execute(sql, values = []) {
      if (sql.startsWith('SELECT id FROM categories')) return [[{ id: '1' }], []]
      if (sql.startsWith('INSERT INTO locations')) return [{ insertId: '42' }, []]
      if (sql.startsWith('INSERT INTO items')) {
        itemRow.report_type = values[1]
        itemRow.title = values[2]
        itemRow.description = values[3]
        itemRow.keywords = values[4]
        itemRow.event_date = values[7]
        return [{ insertId: '77' }, []]
      }
      if (sql.startsWith('SELECT id, reporter_id FROM items')) return [[{ id: '77', reporter_id: '5' }], []]
      if (sql.startsWith('SELECT COUNT(*) AS total FROM item_images')) return [[{ total: 0 }], []]
      if (sql.startsWith('UPDATE items SET')) {
        itemRow.title = values[0]
        itemRow.description = values[1]
        itemRow.keywords = values[2]
        itemRow.event_date = values[5]
        return [{ affectedRows: 1 }, []]
      }
      throw new Error(`Unexpected transaction query: ${sql}`)
    },
  }
  const executor = {
    async getConnection() { return connection },
    async execute(sql) {
      if (sql.startsWith('SELECT i.id, i.reporter_id')) return [[{ ...itemRow }], []]
      if (sql.startsWith('SELECT id, item_id, mime_type, file_size FROM item_images')) return [[], []]
      throw new Error(`Unexpected database query: ${sql}`)
    },
  }
  return { executor, state }
}

const input = {
  reportType: 'lost', title: 'Blue notebook',
  description: 'Blue ruled notebook with a silver star sticker on the front cover.',
  keywords: '', categoryId: '1', locationName: 'Main library reading room',
  eventDate: '2026-06-05', latitude: null, longitude: null, status: 'open',
}

function failingMatcherAndLogger() {
  const errors = []
  return {
    errors,
    refreshMatches: async () => { throw Object.assign(new Error('Temporary match database failure'), { code: 'ER_LOCK_WAIT_TIMEOUT' }) },
    logger: { error: (...args) => errors.push(args) },
  }
}

test('report creation returns the committed report when matching refresh fails', async () => {
  const { executor, state } = mockExecutor()
  const { errors, refreshMatches, logger } = failingMatcherAndLogger()

  const item = await createItem('5', input, [], { executor, refreshMatches, logger })

  assert.equal(item.id, '77')
  assert.equal(item.title, input.title)
  assert.equal(state.committed, true)
  assert.equal(state.rollbacks, 0)
  assert.equal(state.released, true)
  assert.equal(errors.length, 1)
  assert.match(errors[0][0], /matching refresh failed/i)
  assert.deepEqual(errors[0][1], {
    itemId: '77',
    error: { name: 'Error', message: 'Temporary match database failure', code: 'ER_LOCK_WAIT_TIMEOUT' },
  })
})

test('report update returns the committed report when matching refresh fails', async () => {
  const { executor, state } = mockExecutor()
  const { errors, refreshMatches, logger } = failingMatcherAndLogger()
  const updateInput = { ...input, title: 'Updated blue notebook' }
  delete updateInput.reportType

  const item = await updateItem('5', '77', updateInput, [], { executor, refreshMatches, logger })

  assert.equal(item.id, '77')
  assert.equal(item.title, updateInput.title)
  assert.equal(state.committed, true)
  assert.equal(state.rollbacks, 0)
  assert.equal(state.released, true)
  assert.equal(errors.length, 1)
  assert.match(errors[0][0], /matching refresh failed/i)
})

test('report transaction errors still fail and roll back', async () => {
  const { executor, state } = mockExecutor()
  const connection = await executor.getConnection()
  connection.commit = async () => { throw new Error('Commit failed') }

  await assert.rejects(createItem('5', input, [], { executor, refreshMatches: async () => {}, logger: { error() {} } }), /Commit failed/)
  assert.equal(state.rollbacks, 1)
})
