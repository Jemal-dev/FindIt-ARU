import { app } from './app.js'
import { checkDatabaseConnection, database } from './config/database.js'
import { assertRuntimeEnvironment, env } from './config/env.js'

async function start() {
  assertRuntimeEnvironment()
  await checkDatabaseConnection()
  const server = app.listen(env.port, () => {
    console.log(`FindIt@ARU API listening on http://localhost:${env.port}`)
  })

  const shutdown = () => server.close(async () => {
    await database.end()
    process.exit(0)
  })
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

start().catch((error) => {
  console.error(`FindIt@ARU API could not start: ${error.message}`)
  process.exitCode = 1
})
