import { mkdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { del, get, put } from '@vercel/blob'
import { AppError } from '../../middleware/errors.js'
import { inspectImage, MAX_ITEM_IMAGE_BYTES } from './image-upload.js'

const moduleDirectory = path.dirname(fileURLToPath(import.meta.url))
export const itemImageDirectory = path.resolve(moduleDirectory, '../../../uploads/items')
const localKeyPattern = /^[0-9a-f-]{36}\.(?:jpg|png|webp)$/i
const blobKeyPattern = /^items\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i

function imageBytes(file) {
  const inspected = inspectImage(file)
  if (inspected.size < 1 || inspected.size > MAX_ITEM_IMAGE_BYTES) {
    throw new AppError(413, 'Each image must be 5 MB or smaller.')
  }
  return inspected
}

function localImagePath(directory, key) {
  if (!localKeyPattern.test(key ?? '')) return null
  const resolvedDirectory = path.resolve(directory)
  const resolvedPath = path.resolve(resolvedDirectory, key)
  return resolvedPath.startsWith(`${resolvedDirectory}${path.sep}`) ? resolvedPath : null
}

function blobPendingKeyPattern(userId) {
  return new RegExp(`^pending/${String(userId)}/[0-9a-f-]{36}\\.(?:jpg|png|webp)$`, 'i')
}

async function toBuffer(stream) {
  if (!stream) throw new AppError(404, 'Item image was not found.')
  const response = new Response(stream)
  return Buffer.from(await response.arrayBuffer())
}

export function createLocalImageStorage({ directory = itemImageDirectory } = {}) {
  return {
    mode: 'local',
    async saveFile(file) {
      const inspected = imageBytes(file)
      await mkdir(directory, { recursive: true })
      const storageKey = `${randomUUID()}${inspected.extension}`
      const destination = localImagePath(directory, storageKey)
      await writeFile(destination, file.buffer, { flag: 'wx', mode: 0o600 })
      return { storageKey, mimeType: inspected.mimeType, size: inspected.size }
    },
    async promoteStagedImage() {
      throw new AppError(400, 'Direct image uploads are only available in production.')
    },
    async verifyPendingImage() {
      throw new AppError(400, 'Direct image uploads are only available in production.')
    },
    async get(storageKey) {
      const imagePath = localImagePath(directory, storageKey)
      if (!imagePath) return null
      return { path: imagePath }
    },
    async remove(storageKeys) {
      await Promise.all((storageKeys ?? []).map(async (key) => {
        const imagePath = localImagePath(directory, key)
        if (imagePath) await unlink(imagePath).catch(() => {})
      }))
    },
  }
}

export function createVercelBlobImageStorage(blob = { del, get, put }) {
  async function readPrivate(storageKey) {
    if (!blobKeyPattern.test(storageKey ?? '') && !/^pending\/\d+\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(storageKey ?? '')) return null
    const result = await blob.get(storageKey, { access: 'private' })
    if (!result || result.statusCode !== 200) return null
    const buffer = await toBuffer(result.stream)
    if (buffer.length < 1 || buffer.length > MAX_ITEM_IMAGE_BYTES) {
      throw new AppError(413, 'Each image must be 5 MB or smaller.')
    }
    const mimeType = result.blob?.contentType
    const inspected = imageBytes({ buffer, mimetype: mimeType })
    if (Number(result.blob?.size) !== buffer.length) throw new AppError(400, 'The uploaded image could not be verified.')
    return { buffer, ...inspected }
  }

  return {
    mode: 'blob',
    async saveFile(file) {
      const inspected = imageBytes(file)
      const storageKey = `items/${randomUUID()}${inspected.extension}`
      if (Buffer.byteLength(storageKey, 'ascii') > 48 || !blobKeyPattern.test(storageKey)) {
        throw new Error('The generated image storage identifier does not fit the database column.')
      }
      try {
        await blob.put(storageKey, file.buffer, {
          access: 'private',
          contentType: inspected.mimeType,
          addRandomSuffix: false,
          allowOverwrite: false,
        })
      } catch (error) {
        await this.remove([storageKey])
        throw error
      }
      return { storageKey, mimeType: inspected.mimeType, size: inspected.size }
    },
    async verifyPendingImage(storageKey, userId) {
      if (!blobPendingKeyPattern(userId).test(storageKey ?? '')) throw new AppError(400, 'The uploaded image is not authorized for this account.')
      return readPrivate(storageKey)
    },
    async promoteStagedImage(storageKey, userId) {
      const inspected = await this.verifyPendingImage(storageKey, userId)
      const stagedName = path.posix.basename(storageKey)
      const permanentKey = `items/${stagedName}`
      if (Buffer.byteLength(permanentKey, 'ascii') > 48 || !blobKeyPattern.test(permanentKey)) {
        throw new Error('The generated image storage identifier does not fit the database column.')
      }
      try {
        await blob.put(permanentKey, inspected.buffer, {
          access: 'private',
          contentType: inspected.mimeType,
          addRandomSuffix: false,
          allowOverwrite: false,
        })
      } catch (error) {
        await this.remove([permanentKey])
        throw error
      }
      return { storageKey: permanentKey, mimeType: inspected.mimeType, size: inspected.size }
    },
    async get(storageKey) {
      if (!blobKeyPattern.test(storageKey ?? '')) return null
      const result = await blob.get(storageKey, { access: 'private' })
      if (!result || result.statusCode !== 200) return null
      const buffer = await toBuffer(result.stream)
      if (buffer.length < 1 || buffer.length > MAX_ITEM_IMAGE_BYTES) return null
      const inspected = imageBytes({ buffer, mimetype: result.blob?.contentType })
      if (Number(result.blob?.size) !== buffer.length) return null
      return { buffer, mimeType: inspected.mimeType, size: inspected.size }
    },
    async remove(storageKeys) {
      await Promise.all((storageKeys ?? []).map(async (key) => {
        if (!blobKeyPattern.test(key ?? '') && !/^pending\/\d+\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(key ?? '')) return
        try {
          await blob.del(key, { access: 'private' })
        } catch (error) {
          console.error('Item image storage cleanup failed.', { storageKey: key, message: error?.message })
        }
      }))
    },
  }
}

export const imageStorage = process.env.VERCEL === '1'
  ? createVercelBlobImageStorage()
  : createLocalImageStorage()

export function isPendingImageKeyForUser(storageKey, userId) {
  return blobPendingKeyPattern(userId).test(storageKey ?? '')
}

export function isBlobImageKey(storageKey) {
  return blobKeyPattern.test(storageKey ?? '')
}
