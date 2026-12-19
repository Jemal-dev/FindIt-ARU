import mysql from 'mysql2/promise'
import { env } from './env.js'
import { createDatabaseOptions, enforceConnectionLifetime } from './database-options.js'

const pool = mysql.createPool(createDatabaseOptions(env.database, env.nodeEnv))
export const database = env.database.ssl ? enforceConnectionLifetime(pool) : pool

export async function checkDatabaseConnection() {
  const [rows] = await database.query('SELECT 1 AS connected')
  return rows[0]?.connected === 1
}
