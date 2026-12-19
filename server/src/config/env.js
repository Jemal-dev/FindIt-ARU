import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(currentDir, '../../.env') })

const port = Number.parseInt(process.env.PORT ?? '4000', 10)
const dbPort = Number.parseInt(process.env.DB_PORT ?? '3306', 10)
const jwtExpiresInSeconds = Number.parseInt(process.env.JWT_EXPIRES_IN_SECONDS ?? '3600', 10)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port number.')
}

if (!Number.isInteger(dbPort) || dbPort < 1 || dbPort > 65535) {
  throw new Error('DB_PORT must be a valid TCP port number.')
}

if (!Number.isInteger(jwtExpiresInSeconds) || jwtExpiresInSeconds < 60 || jwtExpiresInSeconds > 604800) {
  throw new Error('JWT_EXPIRES_IN_SECONDS must be between 60 and 604800.')
}

export function assertRuntimeEnvironment() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('replace-this-placeholder')) {
    throw new Error('Set JWT_SECRET in server/.env to a private random value of at least 32 characters.')
  }
}

const clientOrigins = (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port,
  clientOrigins,
  database: {
    host: process.env.DB_HOST ?? 'localhost',
    port: dbPort,
    name: process.env.DB_NAME ?? 'findit_aru',
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
  },
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresInSeconds,
})
