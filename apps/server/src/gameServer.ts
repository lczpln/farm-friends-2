import { AccountService } from './account/AccountService'
import { createAuth } from './auth/createAuth'
import { loadAuthPlugins } from './auth/loadAuthPlugins'
import type { ServerConfig } from './config/env'
import type { Database } from './db/database'
import { loadFarmSpawn } from './farmSpawn'
import { registerClientErrorRoute } from './http/clientErrorRoute'
import { createHttpApp } from './http/createHttpApp'
import { attachGameRooms } from './rooms/attachGameRooms'
import { registerFarmRoomRoute } from './rooms/farmRoomRoute'
import { loadFarmWorlds } from './rooms/farmWorld'
import { registerVillageRoomRoute } from './rooms/villageRoomRoute'
import { loadWorldMaps } from './rooms/worldMaps'
import { startFlushLoop } from './store/flushLoop'
import { GameStore } from './store/GameStore'
import { createPostgresPersistence } from './store/postgresPersistence'

/** Listen on every interface (inside a container the proxy reaches the server from outside). */
const LISTEN_HOST = '0.0.0.0'

export interface GameServer {
  store: GameStore
  /** Stops taking requests, closes the rooms and writes every dirty doc (the caller closes the database). */
  close: () => Promise<void>
}

/**
 * The whole game server on a migrated database: the in-memory store (flushed every few seconds), Better Auth, the
 * HTTP routes (Fastify) and the farm rooms (Colyseus) on the same port. `main.ts` runs it on Postgres; the e2e
 * server runs it on an in-memory PGlite.
 */
export async function startGameServer(
  db: Database,
  config: ServerConfig,
  onError: (error: unknown) => void,
): Promise<GameServer> {
  const store = new GameStore(createPostgresPersistence(db))
  await store.hydrate()
  const flushLoop = startFlushLoop(store, config.flushIntervalMs, onError)

  const auth = createAuth(db, config, await loadAuthPlugins(config))
  const accounts = new AccountService({ db, store, spawn: await loadFarmSpawn() })
  const http = createHttpApp({ auth, accounts, onError })
  // Colyseus rooms share the HTTP server (same port); seats are handed out by HTTP routes that know the session.
  const worlds = await loadFarmWorlds()
  const rooms = await attachGameRooms(http.server, {
    store,
    worlds,
    maps: await loadWorldMaps(worlds.plain.map),
    now: Date.now,
    random: Math.random,
  })
  registerFarmRoomRoute(http, {
    auth,
    accounts,
    db,
    store,
    rooms,
    worlds,
    allowVisits: !config.production,
    allowDevStart: config.devLogin,
  })
  registerVillageRoomRoute(http, { auth, accounts, store, rooms })
  // Test servers log the errors players' devices hit (a phone's console is out of reach).
  if (!config.production) registerClientErrorRoute(http)
  await http.listen({ port: config.port, host: LISTEN_HOST })
  console.info(`[server] listening on :${config.port}, ${store.playerCount} players loaded`)
  if (config.devLogin) console.warn('[server] DEV LOGIN ENABLED (FF2_DEV_LOGIN=1)')

  return {
    store,
    close: async () => {
      await rooms.close()
      await http.close()
      await flushLoop.stop()
    },
  }
}
