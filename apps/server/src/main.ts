import { AccountService } from './account/AccountService'
import { loadAuthPlugins } from './auth/loadAuthPlugins'
import { createAuth } from './auth/createAuth'
import { loadServerConfig } from './config/env'
import { connectPostgres, migratePostgres } from './db/connectPostgres'
import { loadFarmSpawn } from './farmSpawn'
import { createHttpApp } from './http/createHttpApp'
import { attachFarmRooms } from './rooms/attachFarmRooms'
import { registerFarmRoomRoute } from './rooms/farmRoomRoute'
import { loadFarmWorld } from './rooms/farmWorld'
import { startFlushLoop } from './store/flushLoop'
import { GameStore } from './store/GameStore'
import { createPostgresPersistence } from './store/postgresPersistence'

/** Listen on every interface (inside a container the proxy reaches the server from outside). */
const LISTEN_HOST = '0.0.0.0'
const SHUTDOWN_SIGNALS = ['SIGTERM', 'SIGINT'] as const

async function main(): Promise<void> {
  const config = loadServerConfig(process.env)
  const logError = (error: unknown) => console.error('[server]', error)

  const postgres = connectPostgres(config.databaseUrl)
  await migratePostgres(postgres.db)

  const store = new GameStore(createPostgresPersistence(postgres.db))
  await store.hydrate()
  const flushLoop = startFlushLoop(store, config.flushIntervalMs, logError)

  const auth = createAuth(postgres.db, config, await loadAuthPlugins(config))
  const accounts = new AccountService({ db: postgres.db, store, spawn: await loadFarmSpawn() })
  const http = createHttpApp({ auth, accounts, onError: logError })
  // Colyseus rooms share the HTTP server (same port); seats are handed out by an HTTP route that knows the session.
  const rooms = await attachFarmRooms(http.server, {
    store,
    world: await loadFarmWorld(),
    now: Date.now,
    random: Math.random,
  })
  registerFarmRoomRoute(http, { auth, accounts, db: postgres.db, store, rooms, allowVisits: !config.production })
  await http.listen({ port: config.port, host: LISTEN_HOST })
  console.info(`[server] listening on :${config.port}, ${store.playerCount} players loaded`)
  if (config.devLogin) console.warn('[server] DEV LOGIN ENABLED (FF2_DEV_LOGIN=1)')

  // Stop taking requests and close the rooms, write every dirty doc, then close the database.
  const shutdown = async () => {
    await rooms.close()
    await http.close()
    await flushLoop.stop()
    await postgres.close()
    process.exit(0)
  }
  for (const signal of SHUTDOWN_SIGNALS) process.once(signal, () => void shutdown().catch(logError))
}

main().catch((error: unknown) => {
  console.error('[server] failed to start', error)
  process.exit(1)
})
