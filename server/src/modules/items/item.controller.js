import { AppError } from '../../middleware/errors.js'
import {
  createItem,
  deleteItem,
  getCategories,
  getImage,
  getItem,
  getMyItem,
  getLocations,
  listItems,
  listReviewQueue,
  removeItemImage,
  updateItem,
  reviewItem,
} from './item.service.js'
import { validateBrowseQuery, validateItemId, validateItemInput, validateLocationQuery, validateReviewDecision, validateReviewQuery } from './item.validation.js'
import { createClaim, validateClaimInput } from '../claims/claim.service.js'

export async function categories(_request, response, next) {
  try { return response.json({ categories: await getCategories() }) } catch (error) { return next(error) }
}

export async function locations(request, response, next) {
  try { return response.json({ locations: await getLocations(validateLocationQuery(request.query)) }) } catch (error) { return next(error) }
}

export async function browse(request, response, next) {
  try {
    const filters = validateBrowseQuery(request.query)
    return response.json(await listItems(filters))
  } catch (error) { return next(error) }
}

export async function myItems(request, response, next) {
  try {
    const filters = validateBrowseQuery(request.query)
    return response.json(await listItems(filters, { userId: request.user.id }))
  } catch (error) { return next(error) }
}

export async function itemDetails(request, response, next) {
  try { return response.json({ item: await getItem(validateItemId(request.params.itemId)) }) } catch (error) { return next(error) }
}

export async function myItemDetails(request, response, next) {
  try {
    return response.json({ item: await getMyItem(request.user.id, validateItemId(request.params.itemId)) })
  } catch (error) { return next(error) }
}

export async function create(request, response, next) {
  try {
    const input = validateItemInput(request.body)
    const item = await createItem(request.user.id, input, request.files ?? [])
    return response.status(201).json({ item })
  } catch (error) { return next(error) }
}

export async function submitClaim(request, response, next) {
  try {
    const itemId = validateItemId(request.params.itemId)
    const claim = await createClaim(request.user.id, itemId, validateClaimInput(request.body))
    return response.status(201).json({ claim })
  } catch (error) { return next(error) }
}

export async function reviewQueue(request, response, next) {
  try { return response.json(await listReviewQueue(validateReviewQuery(request.query))) } catch (error) { return next(error) }
}

export async function moderateItem(request, response, next) {
  try {
    const item = await reviewItem(request.user, validateItemId(request.params.itemId), validateReviewDecision(request.body))
    return response.json({ item })
  } catch (error) { return next(error) }
}

export async function update(request, response, next) {
  try {
    const itemId = validateItemId(request.params.itemId)
    const input = validateItemInput(request.body, { update: true })
    const item = await updateItem(request.user.id, itemId, input, request.files ?? [])
    return response.json({ item })
  } catch (error) { return next(error) }
}

export async function remove(request, response, next) {
  try {
    await deleteItem(request.user.id, validateItemId(request.params.itemId))
    return response.status(204).end()
  } catch (error) { return next(error) }
}

export async function removeImage(request, response, next) {
  try {
    const item = await removeItemImage(
      request.user.id,
      validateItemId(request.params.itemId),
      validateItemId(request.params.imageId),
    )
    return response.json({ item })
  } catch (error) { return next(error) }
}

export async function serveImage(request, response, next) {
  try {
    const image = await getImage(validateItemId(request.params.imageId), request.user)
    response.set({
      'Content-Type': image.mimeType,
      'Content-Length': String(image.size),
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cache-Control': image.restricted ? 'private, no-store' : 'public, max-age=3600, immutable',
      'Content-Disposition': 'inline',
    })
    if (image.buffer) return response.send(image.buffer)
    return response.sendFile(image.path, (error) => {
      if (!error) return
      if (error.code === 'ENOENT') return next(new AppError(404, 'Item image was not found.'))
      return next(error)
    })
  } catch (error) { return next(error) }
}
