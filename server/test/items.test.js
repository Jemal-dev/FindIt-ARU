import assert from 'node:assert/strict'
import test from 'node:test'
import { AppError } from '../src/middleware/errors.js'
import { inspectImage } from '../src/modules/items/image-upload.js'
import { validateBrowseQuery, validateItemId, validateItemInput, validateReviewQuery } from '../src/modules/items/item.validation.js'

const today = new Date()
const currentDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

function validInput(overrides = {}) {
  return {
    reportType: 'lost',
    title: 'Blue notebook',
    description: 'Blue ruled notebook with a silver star sticker on the front cover.',
    categoryId: '1',
    locationName: 'Main library reading room',
    eventDate: currentDate,
    ...overrides,
  }
}

test('item input accepts report data and normalizes title and location', () => {
  const result = validateItemInput(validInput({ title: '  Blue   notebook ', locationName: '  Main   Library  ', keywords: '  blue   ruled ', latitude: '7.9500', longitude: '39.1200' }))
  assert.equal(result.title, 'Blue notebook')
  assert.equal(result.locationName, 'Main Library')
  assert.equal(result.status, 'open')
  assert.equal(result.keywords, 'blue ruled')
  assert.equal(result.latitude, 7.95)
  assert.equal(result.longitude, 39.12)
})

test('item input rejects unsupported fields, dates, types, and weak details', () => {
  assert.throws(() => validateItemInput(validInput({ reportType: 'claimed' })), AppError)
  assert.throws(() => validateItemInput(validInput({ eventDate: '2999-01-01' })), AppError)
  assert.throws(() => validateItemInput(validInput({ title: 'x' })), AppError)
  assert.throws(() => validateItemInput(validInput({ injected: 'value' })), AppError)
  assert.throws(() => validateItemInput(validInput({ latitude: '7' })), AppError)
  assert.throws(() => validateItemInput(validInput({ latitude: '91', longitude: '39' })), AppError)
})

test('updates preserve status if omitted and validate any supplied status', () => {
  const { reportType: _reportType, status: _status, ...update } = validInput()
  assert.equal(validateItemInput(update, { update: true }).status, null)
  assert.throws(() => validateItemInput({ ...update, status: 'private' }, { update: true }), AppError)
})

test('browse filters validate IDs, status, and pagination', () => {
  assert.deepEqual(validateBrowseQuery({ reportType: 'found', status: 'open', categoryId: '2', page: '2', limit: '10' }), {
    reportType: 'found', status: 'open', categoryId: '2', locationId: '', keyword: '', page: 2, limit: 10,
  })
  assert.throws(() => validateBrowseQuery({ status: 'pending' }), AppError)
  assert.throws(() => validateBrowseQuery({ categoryId: '1 or 1=1' }), AppError)
  assert.throws(() => validateItemId('../1'), AppError)
})

test('admin review filters default to pending and validate review state and category', () => {
  assert.deepEqual(validateReviewQuery({}), { reportType: '', reviewStatus: 'pending', categoryId: '', keyword: '', page: 1, limit: 20 })
  assert.deepEqual(validateReviewQuery({ reviewStatus: 'approved', reportType: 'found', categoryId: '12', q: '  blue bag  ' }), {
    reportType: 'found', reviewStatus: 'approved', categoryId: '12', keyword: 'blue bag', page: 1, limit: 20,
  })
  for (const reviewStatus of ['all', 'pending', 'approved', 'rejected', 'claimed', 'closed']) {
    assert.equal(validateReviewQuery({ reviewStatus }).reviewStatus, reviewStatus)
  }
  assert.throws(() => validateReviewQuery({ reviewStatus: 'archived' }), { status: 400 })
  assert.throws(() => validateReviewQuery({ categoryId: '0' }), { status: 400 })
})

test('image inspection checks actual content and declared MIME agreement', () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==', 'base64')
  assert.equal(inspectImage({ buffer: png, mimetype: 'image/png' }).extension, '.png')
  assert.throws(() => inspectImage({ buffer: Buffer.from('MZ executable'), mimetype: 'image/png' }), AppError)
  assert.throws(() => inspectImage({ buffer: png, mimetype: 'image/jpeg' }), AppError)
})
