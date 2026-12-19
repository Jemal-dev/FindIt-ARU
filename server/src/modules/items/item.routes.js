import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { authenticate, authenticateIfPresent, authorizeRoles } from '../../middleware/authenticate.js'
import { requireAllowedOrigin } from '../../middleware/origin-guard.js'
import {
  browse,
  categories,
  create,
  itemDetails,
  locations,
  moderateItem,
  myItemDetails,
  myItems,
  remove,
  removeImage,
  reviewQueue,
  serveImage,
  submitClaim,
  update,
} from './item.controller.js'
import { parseItemImages } from './image-upload.js'
import { presignItemImageUpload } from './image-upload.controller.js'

export const itemRouter = Router()
const browseLimiter = rateLimit({ windowMs: 60 * 1000, limit: 90, standardHeaders: 'draft-7', legacyHeaders: false })
const userKey = (request) => `user:${request.user.id}`
const reportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  keyGenerator: userKey,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many item report changes. Please wait and try again.' },
})
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  keyGenerator: userKey,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many image uploads. Please wait and try again.' },
})
const uploadAuthorizationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many image upload authorizations. Please wait and try again.' },
})

itemRouter.get('/categories', browseLimiter, categories)
itemRouter.get('/locations', browseLimiter, locations)
itemRouter.post('/uploads/presigned', requireAllowedOrigin, uploadAuthorizationLimiter, presignItemImageUpload)
itemRouter.get('/images/:imageId', browseLimiter, authenticateIfPresent, serveImage)
itemRouter.get('/review-queue', authenticate, authorizeRoles('admin'), reviewQueue)
itemRouter.patch('/:itemId/review', requireAllowedOrigin, authenticate, authorizeRoles('admin'), reportLimiter, moderateItem)
itemRouter.get('/mine', authenticate, myItems)
itemRouter.get('/mine/:itemId', authenticate, myItemDetails)
itemRouter.get('/', browseLimiter, browse)
itemRouter.post('/', requireAllowedOrigin, authenticate, reportLimiter, uploadLimiter, parseItemImages, create)
itemRouter.post('/:itemId/claims', requireAllowedOrigin, authenticate, reportLimiter, submitClaim)
itemRouter.get('/:itemId', browseLimiter, itemDetails)
itemRouter.patch('/:itemId', requireAllowedOrigin, authenticate, reportLimiter, uploadLimiter, parseItemImages, update)
itemRouter.delete('/:itemId/images/:imageId', requireAllowedOrigin, authenticate, reportLimiter, removeImage)
itemRouter.delete('/:itemId', requireAllowedOrigin, authenticate, reportLimiter, remove)
