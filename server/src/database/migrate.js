import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { database } from '../config/database.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const migrationsDirectory = path.resolve(here, '../../../database/migrations')
const migrationLock = 'findit_aru_schema_migrations'

async function runMigrations() {
  const connection = await database.getConnection()
  let lockHeld = false
  try {
    const [lockRows] = await connection.query('SELECT GET_LOCK(?, 30) AS acquired', [migrationLock])
    if (lockRows[0]?.acquired !== 1) throw new Error('Could not obtain the database migration lock.')
    lockHeld = true

    await connection.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      migration_name VARCHAR(190) NOT NULL,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (migration_name)
    ) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)

    const files = (await readdir(migrationsDirectory))
      .filter((file) => /^\d{3}_[a-z0-9_]+\.sql$/i.test(file))
      .sort((left, right) => left.localeCompare(right))
    const [appliedRows] = await connection.query('SELECT migration_name FROM schema_migrations')
    const applied = new Set(appliedRows.map((row) => row.migration_name))

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`Already applied: ${file}`)
        continue
      }
      const sql = (await readFile(path.join(migrationsDirectory, file), 'utf8')).trim()
      if (!sql) throw new Error(`Migration ${file} is empty.`)
      await connection.query(sql)
      await connection.execute('INSERT INTO schema_migrations (migration_name) VALUES (?)', [file])
      console.log(`Applied: ${file}`)
    }
  } finally {
    if (lockHeld) await connection.query('SELECT RELEASE_LOCK(?)', [migrationLock])
    connection.release()
    await database.end()
  }
}

runMigrations().catch((error) => {
  console.error('Migration failed:', error.message)
  process.exitCode = 1
})
