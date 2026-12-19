import multer from 'multer'
import { AppError } from '../../middleware/errors.js'

export const MAX_ITEM_IMAGES = 4
export const MAX_ITEM_IMAGE_BYTES = 5 * 1024 * 1024
export const ACCEPTED_ITEM_IMAGE_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp'])
const acceptedMimeTypes = new Set(ACCEPTED_ITEM_IMAGE_TYPES)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_ITEM_IMAGE_BYTES,
    files: MAX_ITEM_IMAGES,
    fields: 12,
    parts: 16,
    fieldSize: 16384,
  },
  fileFilter(_request, file, callback) {
    if (!acceptedMimeTypes.has(file.mimetype)) return callback(new AppError(400, 'Use JPEG, PNG, or WebP images only.'))
    return callback(null, true)
  },
})

export function parseItemImages(request, response, next) {
  upload.array('images', MAX_ITEM_IMAGES)(request, response, (error) => {
    if (!error) return next()
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') return next(new AppError(413, `Each image must be ${Math.floor(MAX_ITEM_IMAGE_BYTES / 1024 / 1024)} MB or smaller.`))
      if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') return next(new AppError(400, `Upload no more than ${MAX_ITEM_IMAGES} images using the images field.`))
      return next(new AppError(400, 'The image upload could not be accepted.'))
    }
    return next(error)
  })
}

export function inspectImage(file) {
  if (!file || !acceptedMimeTypes.has(file.mimetype)) throw new AppError(400, 'Use JPEG, PNG, or WebP images only.')
  const bytes = file.buffer
  let mimeType
  let extension

  if (bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && bytes.toString('ascii', 12, 16) === 'IHDR') {
    mimeType = 'image/png'
    extension = '.png'
  } else if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    mimeType = 'image/jpeg'
    extension = '.jpg'
  } else if (bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') {
    mimeType = 'image/webp'
    extension = '.webp'
  } else {
    throw new AppError(400, 'The uploaded file is not a supported image.', { images: 'Choose an actual JPEG, PNG, or WebP image.' })
  }

  if (file.mimetype !== mimeType) {
    throw new AppError(400, 'The image content does not match its declared type.', { images: 'Choose the image file again.' })
  }

  return { mimeType, extension, size: bytes.length }
}
