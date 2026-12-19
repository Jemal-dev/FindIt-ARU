import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { rootCertificates } from 'node:tls'
import test from 'node:test'
import {
  createDatabaseOptions,
  decodeDatabaseCa,
  enforceConnectionLifetime,
  TIDB_MAX_CONNECTION_AGE_MS,
} from '../src/config/database-options.js'

const localDatabase = {
  host: 'localhost',
  port: 3306,
  name: 'findit_aru',
  user: 'root',
  password: '',
  ssl: false,
  sslCaBase64: '',
  connectionLimit: 10,
}

test('local XAMPP pool keeps ten connections and does not enable TLS', () => {
  const options = createDatabaseOptions(localDatabase, 'development')
  assert.equal(options.connectionLimit, 10)
  assert.equal(options.host, 'localhost')
  assert.equal(options.port, 3306)
  assert.equal(options.ssl, undefined)
  assert.equal(options.idleTimeout, 60_000)
})

test('production requires TLS and configures a verified TiDB CA', () => {
  assert.throws(() => createDatabaseOptions({ ...localDatabase, connectionLimit: 2 }, 'production'), /DB_SSL must be true/)

  const caBase64 = Buffer.from(rootCertificates[0]).toString('base64')
  const options = createDatabaseOptions({
    ...localDatabase,
    port: 4000,
    ssl: true,
    sslCaBase64: caBase64,
    connectionLimit: 2,
  }, 'production')

  assert.equal(options.connectionLimit, 2)
  assert.equal(options.ssl.rejectUnauthorized, true)
  assert.equal(options.ssl.minVersion, 'TLSv1.2')
  assert.ok(Buffer.isBuffer(options.ssl.ca))
  assert.equal(options.idleTimeout, 300_000)
})

test('TLS configuration rejects missing, malformed, and invalid CA values', () => {
  assert.throws(() => decodeDatabaseCa(''), /required/)
  assert.throws(() => decodeDatabaseCa('not-base64'), /base64-encoded/)
  assert.throws(() => decodeDatabaseCa(Buffer.from('not a certificate').toString('base64')), /valid CA certificate/)
})

test('expired mysql2 connections are destroyed instead of returned to the pool', () => {
  let now = 100
  const pool = new EventEmitter()
  const releaseCalls = []
  const destroyCalls = []
  enforceConnectionLifetime(pool, TIDB_MAX_CONNECTION_AGE_MS, () => now)

  const freshConnection = {
    release() { releaseCalls.push('fresh') },
    destroy() { destroyCalls.push('fresh') },
  }
  pool.emit('connection', freshConnection)
  freshConnection.release()
  assert.deepEqual(releaseCalls, ['fresh'])
  assert.deepEqual(destroyCalls, [])

  const expiredConnection = {
    release() { releaseCalls.push('expired') },
    destroy() { destroyCalls.push('expired') },
  }
  pool.emit('connection', expiredConnection)
  now += TIDB_MAX_CONNECTION_AGE_MS
  expiredConnection.release()
  assert.deepEqual(releaseCalls, ['fresh'])
  assert.deepEqual(destroyCalls, ['expired'])
})
