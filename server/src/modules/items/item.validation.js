import { AppError } from '../../middleware/errors.js'

const allowedTypes = new Set(['lost', 'found'])
const allowedStatuses = new Set(['open', 'resolved', 'closed'])
const reportFields = ['reportType', 'title', 'description', 'keywords', 'categoryId', 'locationName', 'eventDate', 'latitude', 'longitude']

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function localToday() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function validateItemInput(body, { update = false } = {}) {
  const fields = {}
  if (!isRecord(body)) throw new AppError(400, 'Provide item report details.', { form: 'Provide item report details.' })

  const allowed = [...(update ? [...reportFields.slice(1), 'status'] : reportFields), 'imageUploads']
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) fields[key] = 'This field is not accepted.'
  }

  const reportType = body.reportType
  const title = typeof body.title === 'string' ? body.title.trim().replace(/\s+/g, ' ') : ''
  const description = typeof body.description === 'string' ? body.description.trim() : ''
  const keywords = typeof body.keywords === 'string' ? body.keywords.trim().replace(/\s+/g, ' ') : ''
  const categoryId = typeof body.categoryId === 'string' || typeof body.categoryId === 'number' ? String(body.categoryId) : ''
  const locationName = typeof body.locationName === 'string' ? body.locationName.trim().replace(/\s+/g, ' ') : ''
  const eventDate = typeof body.eventDate === 'string' ? body.eventDate : ''
  const status = body.status === undefined ? (update ? null : 'open') : body.status
  const coordinate = (value, field, min, max) => {
    if (value === undefined || value === null || value === '') return null
    const parsed = typeof value === 'number' ? value : (typeof value === 'string' && value.trim() ? Number(value) : NaN)
    if (!Number.isFinite(parsed) || parsed < min || parsed > max) fields[field] = `Enter a number between ${min} and ${max}.`
    return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : null
  }
  const latitude = coordinate(body.latitude, 'latitude', -90, 90)
  const longitude = coordinate(body.longitude, 'longitude', -180, 180)
  const imageUploads = body.imageUploads ?? []
  if (!Array.isArray(imageUploads) || imageUploads.length > 4 || new Set(imageUploads).size !== imageUploads.length || imageUploads.some((key) => typeof key !== 'string' || !/^pending\/\d+\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(key))) {
    fields.imageUploads = 'Upload up to four supported image files.'
  }
  if ((latitude === null) !== (longitude === null)) {
    fields.latitude = 'Provide both coordinates or leave both blank.'
    fields.longitude = 'Provide both coordinates or leave both blank.'
  }

  if (!update && !allowedTypes.has(reportType)) fields.reportType = 'Choose lost or found.'
  if (title.length < 3 || title.length > 140 || /[\u0000-\u001f\u007f]/.test(title)) fields.title = 'Enter a title between 3 and 140 characters.'
  if (description.length < 10 || description.length > 4000 || /[\u0000\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(description)) fields.description = 'Enter a description between 10 and 4,000 characters.'
  if ((body.keywords !== undefined && typeof body.keywords !== 'string') || keywords.length > 500 || /[\u0000-\u001f\u007f]/.test(keywords)) fields.keywords = 'Enter up to 500 characters of keywords.'
  if (!/^\d{1,18}$/.test(categoryId) || BigInt(categoryId || '0') < 1n) fields.categoryId = 'Choose a category.'
  if (locationName.length < 2 || locationName.length > 160 || /[\u0000-\u001f\u007f]/.test(locationName)) fields.locationName = 'Enter a campus location between 2 and 160 characters.'

  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(eventDate) ? new Date(`${eventDate}T00:00:00.000Z`) : null
  if (!parsedDate || Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== eventDate) {
    fields.eventDate = 'Choose a valid date.'
  } else if (eventDate < '1000-01-01') {
    fields.eventDate = 'Choose a date after January 1, 1000.'
  } else if (eventDate > localToday()) {
    fields.eventDate = 'The report date cannot be in the future.'
  }
  if (status !== null && !allowedStatuses.has(status)) fields.status = 'Choose open, resolved, or closed.'

  if (Object.keys(fields).length) throw new AppError(400, 'Please correct the highlighted fields.', fields)
  return { reportType, title, description, keywords, categoryId, locationName, eventDate, latitude, longitude, status, imageUploads }
}

export function validateItemId(value) {
  if (!/^\d{1,18}$/.test(value ?? '') || BigInt(value || '0') < 1n) throw new AppError(400, 'Item ID must be a positive integer.')
  return value
}

export function validateBrowseQuery(query) {
  const fields = {}
  const reportType = query.reportType ?? ''
  const status = query.status ?? ''
  const categoryId = query.categoryId ?? ''
  const locationId = query.locationId ?? ''
  const keyword = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : ''
  const page = query.page === undefined ? 1 : Number(query.page)
  const limit = query.limit === undefined ? 20 : Number(query.limit)

  if (reportType && !allowedTypes.has(reportType)) fields.reportType = 'Choose lost or found.'
  if (status && !allowedStatuses.has(status)) fields.status = 'Choose open, resolved, or closed.'
  if (categoryId && (!/^\d{1,18}$/.test(String(categoryId)) || BigInt(String(categoryId)) < 1n)) fields.categoryId = 'Choose a valid category.'
  if (locationId && (!/^\d{1,18}$/.test(String(locationId)) || BigInt(String(locationId)) < 1n)) fields.locationId = 'Choose a valid location.'
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000) fields.page = 'Page must be between 1 and 10,000.'
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 40) fields.limit = 'Page size must be between 1 and 40.'

  if (Object.keys(fields).length) throw new AppError(400, 'Invalid search filters.', fields)
  return { reportType, status, categoryId, locationId, keyword, page, limit }
}

export function validateLocationQuery(query) {
  return typeof query.q === 'string' ? query.q.trim().slice(0, 100) : ''
}

export function validateReviewQuery(query) {
  const reportType = query.reportType ?? ''
  const reviewStatus = query.reviewStatus ?? 'pending'
  const categoryId = query.categoryId ?? ''
  const keyword = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : ''
  const page = query.page === undefined ? 1 : Number(query.page)
  const limit = query.limit === undefined ? 20 : Number(query.limit)
  if (reportType && !allowedTypes.has(reportType)) throw new AppError(400, 'Choose a supported report type.', { reportType: 'Choose lost or found.' })
  if (!['all', 'pending', 'approved', 'rejected', 'claimed', 'closed'].includes(reviewStatus)) throw new AppError(400, 'Choose a supported item verification status.', { reviewStatus: 'Choose all, pending, approved, rejected, claimed, or closed.' })
  if (categoryId && (!/^\d{1,18}$/.test(String(categoryId)) || BigInt(String(categoryId)) < 1n)) throw new AppError(400, 'Choose a valid category.', { categoryId: 'Choose a valid category.' })
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000) throw new AppError(400, 'Choose a valid page.', { page: 'Choose a valid page.' })
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 40) throw new AppError(400, 'Choose a page size from 1 to 40.', { limit: 'Choose a page size from 1 to 40.' })
  return { reportType, reviewStatus, categoryId, keyword, page, limit }
}

export function validateReviewDecision(body) {
  if (!body || Array.isArray(body) || !['approved', 'rejected'].includes(body.decision)) throw new AppError(400, 'Choose approve or reject.', { decision: 'Choose approve or reject.' })
  return body.decision
}
