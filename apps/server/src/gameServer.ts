import {
  MAP_SPAWN,
  FOREST_DOC_KEY,
  FOREST_RANKING_DOC_KEY,
  upgradeForestDoc,
  upgradeForestRankingDoc,
  CHAMPIONSHIP_DOC_KEY,
  upgradeChampionshipDoc,
  MINE_DOC_KEY,
  upgradeMineDoc,
  upgradeVillageDoc,
  upgradeWeatherDoc,
  VILLAGE_DOC_KEY,
  WEATHER_DOC_KEY,
} from '@ff2/shared'
import { registerDevClockRoute } from './clock/devClockRoute'
import { ServerClock } from './clock/ServerClock'
import { AccountService } from './account/AccountService'
import { relocateFarmsAtBoot } from './account/worldPlacement'
import { createAuth, type Auth } from './auth/createAuth'
import { loadAuthPlugins } from './auth/loadAuthPlugins'
import { WEATHER_TICK_MS } from './config/constants'
import type { ServerConfig } from './config/env'
import type { Database } from './db/database'
import { loadFarmSpawn } from './farmSpawn'
import { registerClientErrorRoute } from './http/clientErrorRoute'
import { createHttpApp } from './http/createHttpApp'
import { registerMailRoutes } from './http/mailRoutes'
import { registerPushRoutes } from './http/pushRoutes'
import { registerGiftRoute } from './http/friendRoutes'
import { registerTrailRoute } from './http/trailRoute'
import { attachGameRooms } from './rooms/attachGameRooms'
import { registerFarmRoomRoute } from './rooms/farmRoomRoute'
import { loadFarmWorlds } from './rooms/farmWorld'
import { registerMineRoomRoute } from './rooms/mineRoomRoute'
import { loadTrailMapBuilder } from './rooms/trailMaps'
import { parkedHorsesOf } from './rooms/parkedHorses'
import { registerTrailRoomRoute } from './rooms/trailRoomRoute'
import { registerVillageRoomRoute } from './rooms/villageRoomRoute'
import { loadWorldMaps, type WorldMaps } from './rooms/worldMaps'
import { createPushSender } from './push/createPushSender'
import { startAwayChecks } from './push/awayChecks'
import { BuildPush } from './push/BuildPush'
import { CookingPush } from './push/CookingPush'
import { HarvestPush } from './push/HarvestPush'
import { MailPush } from './push/MailPush'
import { PushDevices } from './push/PushDevices'
import { PushService } from './push/PushService'
import { startFlushLoop } from './store/flushLoop'
import { GameStore } from './store/GameStore'
import { createPostgresPersistence } from './store/postgresPersistence'
import { FishingChampionship } from './social/FishingChampionship'
import { FriendService } from './social/FriendService'
import { TrailService } from './social/TrailService'
import { GiftService } from './social/GiftService'
import { PlayerNotices } from './social/PlayerNotices'
import { forestOf } from './rooms/ForestHill'
import { ForestFeed } from './weather/forestFeed'
import { WeatherService } from './weather/WeatherService'
import { createPostgresWeatherHistory } from './weather/weatherHistoryStore'

/** Listen on every interface (inside a container the proxy reaches the server from outside). */
const LISTEN_HOST = '0.0.0.0'

export interface GameServer {
  store: GameStore
  /** The port it listens on (the configured one, or the one the system gave for port 0). */
  port: number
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
  registerFixtures?: (http: ReturnType<typeof createHttpApp>, auth: Auth, store: GameStore, maps: WorldMaps) => void,
): Promise<GameServer> {
  const store = new GameStore(
    createPostgresPersistence(db, {
      [VILLAGE_DOC_KEY]: upgradeVillageDoc,
      [WEATHER_DOC_KEY]: upgradeWeatherDoc,
      [FOREST_DOC_KEY]: upgradeForestDoc,
      [FOREST_RANKING_DOC_KEY]: upgradeForestRankingDoc,
      [MINE_DOC_KEY]: upgradeMineDoc,
      [CHAMPIONSHIP_DOC_KEY]: upgradeChampionshipDoc,
    }),
  )
  await store.hydrate()
  await relocateFarmsAtBoot(db, store)
  const flushLoop = startFlushLoop(store, config.flushIntervalMs, onError)
  const clock = new ServerClock()
  const worlds = await loadFarmWorlds()
  const maps = await loadWorldMaps(worlds.plain.map)
  const hill = forestOf({ store, maps, now: clock.now, random: Math.random })
  const forest = new ForestFeed({
    store,
    worlds,
    now: clock.now,
    hillStanding: () => hill.treesStandingOnHill(clock.now()),
  })
  const weather = new WeatherService({
    store,
    history: createPostgresWeatherHistory(db),
    now: clock.now,
    onError,
    forestShare: () => forest.share(),
  })
  await weather.start()
  const weatherTimer = setInterval(() => weather.tick(), WEATHER_TICK_MS)
  weatherTimer.unref()

  const auth = createAuth(db, config, await loadAuthPlugins(config))
  const accounts = new AccountService({ db, store, spawn: await loadFarmSpawn() })
  const notices = new PlayerNotices()
  const friends = new FriendService(db, notices, { docOf: (id) => store.getPlayer(id), now: clock.now })
  const http = createHttpApp({ auth, accounts, friends, onError })
  registerMailRoutes(http, auth, store)
  const devices = new PushDevices(db)
  registerPushRoutes(http, { auth, store, devices, key: config.push?.publicKey ?? null })
  const push = config.push
    ? new PushService({
        devices,
        send: createPushSender(config.push),
        isPlaying: (id) => notices.isConnected(id),
        now: clock.now,
        onError,
      })
    : undefined
  if (!push) console.warn('[server] no VAPID keys: notifications are off')
  const mailPush = push && new MailPush({ store, push, now: clock.now })
  const isPlaying = (id: string) => notices.isConnected(id)
  const harvestPush = push && new HarvestPush({ store, push, devices, isPlaying, worlds, weather, now: clock.now })
  const buildPush = push && new BuildPush({ store, push, now: clock.now })
  const cookingPush = push && new CookingPush({ store, push, isPlaying, now: clock.now })
  // Now too: the server may have been down as somebody's horse should have gone home.
  const horsesGoHome = { check: async () => parkedHorsesOf(store).sendHome(clock.now()) }
  await horsesGoHome.check()
  const championship = new FishingChampionship({ store, notices, now: clock.now, random: Math.random })
  championship.turn()
  const awayTimer = startAwayChecks(
    // The championship before the mail: its letters come in the same round.
    [horsesGoHome, championship, mailPush, buildPush, harvestPush, cookingPush].filter((check) => check !== undefined),
    onError,
  )
  const onGiftLeft = mailPush && ((id: string) => void mailPush.giftLeft(id))
  registerGiftRoute(http, auth, new GiftService({ friends, store, notices, now: clock.now, onGiftLeft }))
  const trails = new TrailService({
    db,
    store,
    friends,
    isOnline: (id) => notices.isConnected(id),
  })
  registerTrailRoute(http, auth, trails)
  // Colyseus rooms share the HTTP server (same port); seats are handed out by HTTP routes that know the session.
  const rooms = await attachGameRooms(http.server, {
    friends,
    store,
    worlds,
    maps,
    now: clock.now,
    random: Math.random,
    notices,
    weather,
    push,
    championship,
    buildTrailMap: await loadTrailMapBuilder(),
  })
  registerFarmRoomRoute(http, {
    auth,
    accounts,
    db,
    store,
    rooms,
    worlds,
    friends,
    allowVisits: !config.production,
    allowDevStart: config.devLogin,
    now: clock.now,
    mineArrival: maps.mine.spawns.get(MAP_SPAWN.mineFromMouth)!,
  })
  // The game clock moves only on a dev-login server: elsewhere the route does not exist (404).
  if (config.devLogin) {
    registerDevClockRoute(http, clock)
    registerFixtures?.(http, auth, store, maps)
  }
  registerVillageRoomRoute(http, { auth, accounts, store, rooms, now: clock.now })
  registerMineRoomRoute(http, { auth, accounts, store, rooms, allowDevFloor: config.devLogin })
  registerTrailRoomRoute(http, { auth, accounts, store, rooms, trails, onError })
  // Test servers log the errors players' devices hit (a phone's console is out of reach).
  if (!config.production) registerClientErrorRoute(http)
  await http.listen({ port: config.port, host: LISTEN_HOST })
  console.info(`[server] listening on :${config.port}, ${store.playerCount} players loaded`)
  if (config.devLogin) console.warn('[server] DEV LOGIN ENABLED (FF2_DEV_LOGIN=1)')

  const address = http.server.address()
  return {
    store,
    port: typeof address === 'object' && address ? address.port : config.port,
    close: async () => {
      clearInterval(weatherTimer)
      clearInterval(awayTimer)
      await rooms.close()
      await http.close()
      await flushLoop.stop()
    },
  }
}
