import { ENV, loadServerConfig } from '../config/env'
import { startGameServer } from '../gameServer'
import { createTestDatabase } from './testDatabase'

/**
 * The game server for Playwright's checks and `pnpm dev` (Lucas, 2026-12-07: PGlite, no Postgres needed; the game is
 * online only): the real server on an in-memory PGlite with every migration, dev login on. Never for production: the
 * data dies with the process.
 */
async function main(): Promise<void> {
  const { db, close } = await createTestDatabase()
  const config = loadServerConfig({ ...process.env, [ENV.databaseUrl]: 'pglite://memory', [ENV.devLogin]: '1' })
  const server = await startGameServer(db, config, (error) => console.error('[e2e-server]', error))
  const stop = async () => {
    await server.close()
    await close()
    process.exit(0)
  }
  process.once('SIGTERM', () => void stop())
  process.once('SIGINT', () => void stop())
}

main().catch((error: unknown) => {
  console.error('[e2e-server] failed to start', error)
  process.exit(1)
})
