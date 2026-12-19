import mysql from 'mysql2/promise'
import { env } from './env.js'

export const database = mysql.createPool({
  host: env.database.host,
  port: env.database.port,
  database: env.database.name,
  user: env.database.user,
  password: env.database.password,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  timezone: 'Z',
})

export async function checkDatabaseConnection() {
  const [rows] = await database.query('SELECT 1 AS connected')
  return rows[0]?.connected === 1
}
