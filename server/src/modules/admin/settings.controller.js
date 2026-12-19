import { checkDatabaseConnection } from '../../config/database.js'
import { env } from '../../config/env.js'
import { ACCEPTED_ITEM_IMAGE_TYPES, MAX_ITEM_IMAGE_BYTES, MAX_ITEM_IMAGES } from '../items/image-upload.js'

export async function getAdminSettings(_request, response, next) {
  try {
    const databaseConnected = await checkDatabaseConnection()
    return response.json({
      settings: {
        services: {
          status: databaseConnected ? 'ready' : 'unavailable',
          api: 'available',
          database: databaseConnected ? 'connected' : 'disconnected',
        },
        security: {
          sessionCookie: 'HTTP-only',
          sessionExpiresInSeconds: env.jwtExpiresInSeconds,
          databaseBackedSessions: true,
          roleBasedAdministration: true,
          passwordHashing: 'bcryptjs',
        },
        uploads: {
          maxImagesPerReport: MAX_ITEM_IMAGES,
          maxImageSizeBytes: MAX_ITEM_IMAGE_BYTES,
          acceptedMimeTypes: ACCEPTED_ITEM_IMAGE_TYPES,
          storage: 'local development storage',
        },
      },
    })
  } catch (error) {
    return next(error)
  }
}
