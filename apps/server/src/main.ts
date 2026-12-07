import { loadServerConfig } from './config/env'
import { connectPostgres, migratePostgres } from './db/connectPostgres'
import { startGameServer } from './gameServer'

const SHUTDOWN_SIGNALS = ['SIGTERM', 'SIGINT'] as const

async function main(): Promise<void> {
  const config = loadServerConfig(process.env)
  const logError = (error: unknown) => console.error('[server]', error)

  const postgres = connectPostgres(config.databaseUrl)
  await migratePostgres(postgres.db)
  const server = await startGameServer(postgres.db, config, logError)

  // Stop taking requests and close the rooms, write every dirty doc, then close the database.
  const shutdown = async () => {
    await server.close()
    await postgres.close()
    process.exit(0)
  }
  for (const signal of SHUTDOWN_SIGNALS) process.once(signal, () => void shutdown().catch(logError))
}

main().catch((error: unknown) => {
  console.error('[server] failed to start', error)
  process.exit(1)
})
