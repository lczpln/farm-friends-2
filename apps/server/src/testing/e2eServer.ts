import { MAP_ID, MAP_SPAWN } from '@ff2/shared'
import { HTTP_STATUS } from '../http/httpErrors'
import { registerWithSession } from '../http/sessionScope'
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
  const server = await startGameServer(
    db,
    config,
    (error) => console.error('[e2e-server]', error),
    (http, auth, store, maps) => {
      // Only Playwright, never pnpm dev. Seed the signed-in farmer at the real village gate before opening the game.
      if (process.env.FF2_PLAYWRIGHT !== '1') return
      registerWithSession(http, auth, (scope) => {
        scope.post('/api/e2e/village', async (request, reply) => {
          const doc = store.getPlayer(request.userId)
          if (doc?.location.mapId !== MAP_ID.farm || doc.progress.seenAt !== undefined)
            return reply.status(HTTP_STATUS.conflict).send()
          const { x, y } = maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
          doc.location = { mapId: MAP_ID.village, x, y }
          store.markPlayerDirty(request.userId)
          return reply.status(HTTP_STATUS.noContent).send()
        })
      })
    },
  )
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
