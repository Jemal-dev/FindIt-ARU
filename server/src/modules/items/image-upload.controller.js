import { issueSignedToken } from '@vercel/blob'
import { handleUploadPresigned } from '@vercel/blob/client'
import { authenticate } from '../../middleware/authenticate.js'
import { AppError } from '../../middleware/errors.js'
import { assertImageUploadOwnership } from './item.service.js'
import { ACCEPTED_ITEM_IMAGE_TYPES, MAX_ITEM_IMAGE_BYTES } from './image-upload.js'
import { imageStorage, isPendingImageKeyForUser } from './image-storage.js'

const pendingPathPattern = /^pending\/(\d{1,18})\/([0-9a-f-]{36})\.(jpg|png|webp)$/i

function currentUser(request) {
  return new Promise((resolve, reject) => {
    authenticate(request, null, (error) => error ? reject(error) : resolve(request.user))
  })
}

function uploadContext(clientPayload) {
  if (clientPayload == null || clientPayload === '') throw new AppError(400, 'The image upload request is invalid.')
  let payload
  try { payload = JSON.parse(clientPayload) } catch { throw new AppError(400, 'The image upload request is invalid.') }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new AppError(400, 'The image upload request is invalid.')
  const keys = Object.keys(payload)
  if (keys.some((key) => !['itemId', 'imageCount'].includes(key))) throw new AppError(400, 'The image upload request is invalid.')
  const imageCount = Number(payload.imageCount)
  if (!Number.isInteger(imageCount) || imageCount < 1 || imageCount > 4) throw new AppError(400, 'Upload no more than four images.')
  if (payload.itemId === null || payload.itemId === undefined || payload.itemId === '') return { itemId: null, imageCount }
  if (typeof payload.itemId !== 'string' || !/^\d{1,18}$/.test(payload.itemId) || BigInt(payload.itemId) < 1n) {
    throw new AppError(400, 'The report ID is invalid.')
  }
  return { itemId: payload.itemId, imageCount }
}

export function createPresignItemImageUpload({
  storage = imageStorage,
  uploadHandler = handleUploadPresigned,
  signToken = issueSignedToken,
  getUser = currentUser,
  checkOwnership = assertImageUploadOwnership,
} = {}) {
  return async function presignItemImageUpload(request, response, next) {
    if (storage.mode !== 'blob') return next(new AppError(404, 'Direct image uploads are not enabled in local development.'))

    try {
      const result = await uploadHandler({
        body: request.body,
        request,
        getSignedToken: async (pathname, clientPayload) => {
          const user = await getUser(request)
          const match = pendingPathPattern.exec(pathname ?? '')
          if (!match || match[1] !== user.id) throw new AppError(403, 'You are not allowed to upload this image.')
          const { itemId, imageCount } = uploadContext(clientPayload)
          await checkOwnership(user.id, itemId, imageCount)

          const validUntil = Date.now() + 10 * 60 * 1000
          const token = await signToken({
            pathname,
            operations: ['put'],
            allowedContentTypes: ACCEPTED_ITEM_IMAGE_TYPES,
            maximumSizeInBytes: MAX_ITEM_IMAGE_BYTES,
            validUntil,
          })
          return {
            token,
            urlOptions: {
              allowedContentTypes: ACCEPTED_ITEM_IMAGE_TYPES,
              maximumSizeInBytes: MAX_ITEM_IMAGE_BYTES,
              validUntil,
              addRandomSuffix: false,
              allowOverwrite: false,
              ttlDays: 1,
              tokenPayload: JSON.stringify({ userId: user.id, pathname }),
            },
          }
        },
        onUploadCompleted: async ({ blob, tokenPayload }) => {
          let trustedUpload
          try {
            trustedUpload = JSON.parse(tokenPayload ?? '')
            if (!trustedUpload || typeof trustedUpload.userId !== 'string' || trustedUpload.pathname !== blob.pathname
              || !isPendingImageKeyForUser(blob.pathname, trustedUpload.userId)) {
              throw new AppError(400, 'The uploaded image could not be verified.')
            }
            await storage.verifyPendingImage(blob.pathname, trustedUpload.userId)
          } catch (error) {
            if (trustedUpload?.userId && isPendingImageKeyForUser(blob?.pathname, trustedUpload.userId)) {
              await storage.remove([blob.pathname])
            }
            throw error
          }
        },
      })
      return response.json(result)
    } catch (error) {
      return next(error)
    }
  }
}

export const presignItemImageUpload = createPresignItemImageUpload()
