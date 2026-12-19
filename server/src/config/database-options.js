import { X509Certificate } from 'node:crypto'
import { createSecureContext } from 'node:tls'

export const TIDB_MAX_CONNECTION_AGE_MS = 5 * 60 * 1000

export function decodeDatabaseCa(base64) {
  if (typeof base64 !== 'string' || !base64.trim()) {
    throw new Error('DB_SSL_CA_BASE64 is required when DB_SSL is true.')
  }

  const encoded = base64.trim()
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    throw new Error('DB_SSL_CA_BASE64 must contain a valid base64-encoded CA certificate.')
  }

  const ca = Buffer.from(encoded, 'base64')
  try {
    const pem = ca.toString('utf8')
    const certificates = [...pem.matchAll(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g)]
    if (!certificates.length) throw new Error('No PEM certificates found.')
    for (const certificate of certificates) new X509Certificate(certificate[0])
    createSecureContext({ ca })
  } catch {
    throw new Error('DB_SSL_CA_BASE64 must contain a valid CA certificate.')
  }
  return ca
}

export function createDatabaseOptions(database, nodeEnv = 'development') {
  if (nodeEnv === 'production' && !database.ssl) {
    throw new Error('DB_SSL must be true in production.')
  }

  const options = {
    host: database.host,
    port: database.port,
    database: database.name,
    user: database.user,
    password: database.password,
    waitForConnections: true,
    connectionLimit: database.connectionLimit,
    maxIdle: database.connectionLimit,
    idleTimeout: nodeEnv === 'production' ? 300_000 : 60_000,
    queueLimit: 0,
    charset: 'utf8mb4',
    timezone: 'Z',
  }

  if (database.ssl) {
    options.ssl = {
      ca: decodeDatabaseCa(database.sslCaBase64),
      rejectUnauthorized: true,
      minVersion: 'TLSv1.2',
    }
  }

  return options
}

// mysql2 has no native max connection lifetime option. Replace its release
// method so an expired connection is discarded rather than returned to the pool.
export function enforceConnectionLifetime(pool, maxAgeMs = TIDB_MAX_CONNECTION_AGE_MS, now = Date.now) {
  pool.on('connection', (connection) => {
    const createdAt = now()
    const release = connection.release.bind(connection)
    connection.release = () => {
      if (now() - createdAt >= maxAgeMs) {
        connection.destroy()
        return
      }
      release()
    }
  })
  return pool
}
