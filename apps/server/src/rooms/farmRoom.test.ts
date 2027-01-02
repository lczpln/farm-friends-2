import { CloseCode, matchMaker } from '@colyseus/core'
import { Client, type SeatReservation, type Room } from '@colyseus/sdk'
import {
  barnStations,
  FORGE_ECHO,
  DANCE,
  DOG_STORY,
  CAUSO_MEMORY,
  causoMemories,
  danceSpot,
  VANE_FRAME,
  danceUnlocked,
  rehearsalSpot,
  rememberWolf,
  invitationReady,
  firstWolfNight,
  PANDORA,
  RIVER_WITNESS,
  DEED,
  crystalOf,
  addItem,
  BUILD_ID,
  FOOTPRINT_HALF_SIZE_TILES,
  FOREST_ROOM_JOIN_PATH,
  isInteriorMap,
  type CollisionGrid,
  type MapId,
  type PlayerDoc,
  type Vec2,
  USE_DECORATION,
  STOP_DECORATION,
  STOVE_SIDE,
  type DecorationNotice,
  shipItem,
  shippingValue,
  unreadPayoutReis,
  type DaniloSaidMessage,
  countOf,
  newBarnAnimal,
  parseFarmLayout,
  parseRepairsView,
  PLACED_PIECE_FIRST_ID,
  newHen,
  queueLetter,
  readLetter,
  UNLOCK,
  MINE_DOOR,
  RIVER_DOOR,
  RIVER_HOME_DOOR,
  BREJO_ROOM_JOIN_PATH,
  CLINIC_ROOM_JOIN_PATH,
  BREJO_MSG,
  BREJO_GATHER_ENERGY,
  sideWorkXp,
  type BrejoGathered,
  type CorrectMessage,
  type PaidRescue,
  ACUPUNCTURE_REFUSAL,
  acupunctureEnergy,
  acupuncturePrice,
  type Treated,
  type WilsoSaid,
  riverGate,
  settleFlood,
  marshGate,
  bedside,
  RIVER_ROOM_JOIN_PATH,
  RIVER_SPAWN,
  RIVER_SPOT,
  spotOf,
  type LineEnd,
  type TimeReply,
  closestInZone,
  REEL_EARLY_SLACK_MS,
  ZONE_KIND,
  readCastView,
  MINE_CART_DOOR,
  MINE_CART_PIECE,
  MINE_ENTRANCE_FLOOR,
  MINE_FLOORS,
  FARM_MSG,
  werewolfDraw,
  werewolfNight,
  FARM_ROOM_JOIN_PATH,
  VOICE_MSG,
  VOICE_PAIRING,
  type VoicePairedMessage,
  type VoicePartedMessage,
  type VoiceSignal,
  type VoiceMutesMessage,
  PROTOCOL_HEADER,
  parseRockMarks,
  PROTOCOL_VERSION,
  snappedPosition,
  doorCentre,
  doorAt,
  KNOCK_COOLDOWN_MS,
  type Knocked,
  MAP_ID,
  MAP_SPAWN,
  TRAVEL_MSG,
  withLayout,
  emptyLayout,
  INTERIOR_MAP,
  type EnterReply,
  VILLAGE_ROOM_JOIN_PATH,
  FOUNTAIN,
  fountainNight,
  tileToWorld,
  vec2,
  VILLAGE_DOC_KEY,
  goldenTierOf,
  ORDER_REFUSAL,
  ORDERS,
  orderXp,
  type OrdersReply,
  VILLAGE_MSG,
  VILLAGE_PIECE,
  type DonatedReply,
  type GoldenBookReply,
  WORKBENCH_FRAME,
  type RecipeResultReply,
  type ForgeResultReply,
  type CraftResultReply,
  forgeCraftOf,
  RARE_ID,
  smeltPrice,
  type SmeltResultReply,
  type EatReply,
  type FishingGearReply,
  type NpcSaidReply,
  type DecorationResultReply,
  DECORATION_REFUSAL,
  type BuildResultReply,
  PLACED_BUILDS,
  pieceOf,
  REPAIR_ID,
  type RepairResultReply,
  REPAIRS,
  REPAIR_REFUSAL,
  npcSpawn,
  forgeBoardOf,
  fishingBoardOf,
  orderBoardOf,
  type VillageDoc,
  MINE_ROOM_JOIN_PATH,
  MINE_MSG,
  MINE_OPEN_LEVEL,
  MINE_ENERGY_PER_HIT,
  drawMineRocks,
  itemOfOre,
  mineDay,
  mineRockCells,
  mineZoneCells,
  drawPassageSpot,
  MINE_ZONE,
  MINE_STAIR_DOOR,
  PASSAGE_ROCK,
  type MinePassageHitAppliedReply,
  type MinePassageView,
  hitsToBreak,
  pickaxeForOre,
  energyAt,
  type MineHitAppliedReply,
  type TravelReply,
  canTill,
  cropById,
  BRAZIL_UTC_OFFSET_MS,
  DAY_MS,
  FARM_MAP_FILE,
  FARM_CLOSE,
  MALFORMED_COMMAND_REFUSAL,
  FARM_PIECE,
  fishOf,
  HOUR_MS,
  type OnOtherMapReply,
  isNearWater,
  levelSpan,
  JAR_MAX_HOURS,
  jarCreatures,
  MINUTE_MS,
  perfectTaps,
  rodOfDoc,
  replayFight,
  plotViewOf,
  farmGrowth,
  isCellInGarden,
  gardenSign,
  GARDEN_SIGN_ID,
  GARDEN_STEPS,
  fenceHop,
  recordFence,
  gardenFencePieces,
  wildSpotsOf,
  overlapsFence,
  isNearFence,
  gardenSizes,
  WILD_FENCE_CLEARANCE_TILES,
  isWorkableCell,
  PredictedFarm,
  ROOMS_WS_PATH,
  tileKey,
  gardenBounds,
  bicaMorning,
  WET_FLOOR_MS,
  totalOf,
  FORAGE,
  forageFrame,
  WILD_FRAME,
  isTreeFrame,
  blowsToCut,
  wildSheetOf,
  type AppliedCommand,
  type DocMessage,
  type FarmSeatReply,
  type GameMap,
  type FarmerView,
  type PlayerCommand,
  type PlotView,
  type RefusedMessage,
  epochHourOf,
  grownSpots,
  GROWN_WILD_FIRST_ID,
  FRIEND_ROUTES,
  startBuild,
  JOB_HELP_MINUTES,
  BODY_DEED,
  FARM_REFUSAL,
  PLACE_REFUSAL,
  REACTION,
  REPUTATION_POINTS,
  type BuildHelp,
  SOCIAL_MSG,
  type FriendList,
  type FriendNotice,
  type GiftNotice,
  VISITOR_EVENT,
  FENCE_ITEM,
  fenceFoot,
  fenceFootprint,
  type FenceRun,
  canHorseEnter,
  canHorseWait,
  gardenFences,
  HORSE_ID,
  HORSE_MSG,
  HORSE_REFUSAL,
  HORSE_WHISTLE,
  HORSE_GOES_HOME_DAYS,
  HORSES,
  STABLE_MSG,
  type StableReply,
  type StableRequest,
  PIECE_REACH_TILES,
  type HorseGround,
  type HorseReply,
  type HorseView,
  isPointInPolygon,
  type VisitorNotice,
  visitorEntry,
  PUSH_EVENT,
  PUSH_SHEETS,
  THEFT_EVENT,
  THEFT_REFUSAL,
  THEFT_SCENE,
  type TheftNotice,
  type DeedNotice,
  TRAIL_ROOM_JOIN_PATH,
  TRAIL_GATE_KIND,
  TRAIL_MAP,
  isTrailSeatReply,
  TRAIL_MSG,
  STALL_MSG,
  STALL_REFUSAL,
  stallPriceBand,
  stallSpotOf,
  type GateStallReply,
  type StallAction,
  gateDoorOf,
  gateSpawnOf,
  planTrail,
  TRAIL_PIECE,
  type TrailGateMessage,
  type TrailSeatReply,
  FARM_COMMAND,
  CELL_DEED,
  LUCK_REFUSAL,
  type LuckRefused,
  SATIETY,
} from '@ff2/shared'
import { onTestFinished, afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { AccountService } from '../account/AccountService'
import { createAuth } from '../auth/createAuth'
import { loadAuthPlugins } from '../auth/loadAuthPlugins'
import { ENV, loadServerConfig } from '../config/env'
import { createHttpApp } from '../http/createHttpApp'
import { registerGiftRoute } from '../http/friendRoutes'
import { FriendService } from '../social/FriendService'
import { GiftService } from '../social/GiftService'
import type { PlayerPush } from '../push/PushService'
import { PlayerNotices } from '../social/PlayerNotices'
import { TrailService } from '../social/TrailService'
import { GameStore } from '../store/GameStore'
import { createPostgresPersistence } from '../store/postgresPersistence'
import { newDevFarmer, sendJson } from '../testing/devFarmer'
import { createTestDatabase } from '../testing/testDatabase'
import { attachGameRooms, type GameRooms } from './attachGameRooms'
import { SEAT_HOLD_SECONDS } from './constants'
import { forestRankingOf } from './forestRanking'
import { parkedHorsesOf } from './parkedHorses'
import { registerFarmRoomRoute } from './farmRoomRoute'
import { villageDocOf } from './villageDoc'
import { SKY_CHECK_MS, SkyFeed } from './skyFeed'
import { SoilFeed } from './soilFeed'
import { loadFarmWorlds, type FarmWorld, type FarmWorlds } from './farmWorld'
import { registerMineRoomRoute } from './mineRoomRoute'
import { loadTrailMapBuilder } from './trailMaps'
import type { TrailRoom } from './TrailRoom'
import { registerTrailRoomRoute } from './trailRoomRoute'
import { registerVillageRoomRoute } from './villageRoomRoute'
import { isFreeSpot } from './walking'
import { loadWorldMaps, type WorldMaps } from './worldMaps'

const CLIENT_ORIGIN = 'http://localhost:5173'
const TIMEOUT_MS = 30_000

interface RoomState {
  barnAnimals: { at(i: number): { milk: number } | undefined }
  hens: { at(i: number): { egg: number } | undefined }
  thieves: Map<string, boolean>
  radios: Map<string, boolean>
  biome: string
  farmName: string
  repairs: string
  farmers: Map<string, FarmerView>
  /** By their owner's player id, on maps a horse may come into (#888). */
  horses?: Map<string, HorseView>
  plots: Map<string, PlotView>
  estufaPlots: Map<string, PlotView>
  wilds: Map<string, { stage: string; moved: boolean; u: number; v: number }>
  rockMarks: string
  gardenCols: number
  gardenRows: number
  job: string
  layout: string
  machines: string
  arrumando: boolean
  robbable: boolean
  /** Plants that took good luck powder today (#359). */
  luckReceived: number
  /** Village rooms only (#174). */
  donated: number
  /** Mine rooms only (#180). */
  floor: number
  /** The trail only (#763). */
  stalls: Map<string, string>
  /** The trail only. */
  gateDecorations: Map<string, string>
  rocks?: Map<string, { ore: string; size: string; x: number; y: number }>
  passage?: MinePassageView
}

let url = ''
let store: GameStore
let notices: PlayerNotices
let worlds: FarmWorlds
/** The farm without water: every variant has the same field, spawns and doors. */
let world: FarmWorld
let maps: WorldMaps
let stop: () => Promise<void>
/** How far the server clock runs ahead of the real one: a test moves it to see crops grow and midnight pass. */
let clockShiftMs = 0
/** What the farm seat route allows: dev builds visit any farm; a test turns that off to play as production does. */
const routeFlags = { allowVisits: true }
/** Hears what the server would notify players of on their phones. */
const tellAway = vi.fn(async (..._news: Parameters<PlayerPush['tell']>) => {})
/** Hears of gifts left for a player who is away. */
const giftLeft = vi.fn()
/** The server's dice: 0 unless a test needs another roll (most rules give the least on 0). */
let diceRoll = 0

beforeAll(async () => {
  const { db, close } = await createTestDatabase()
  const config = loadServerConfig({
    [ENV.databaseUrl]: 'pglite://memory',
    [ENV.clientOrigin]: CLIENT_ORIGIN,
    [ENV.devLogin]: '1',
  })
  store = new GameStore(createPostgresPersistence(db))
  await store.hydrate()
  worlds = await loadFarmWorlds()
  world = worlds.plain
  const auth = createAuth(
    db,
    { ...config, auth: { ...config.auth, url: 'http://127.0.0.1' } },
    await loadAuthPlugins(config),
  )
  const spawn = { mapId: 'farm', ...world.map.spawns.values().next().value! }
  const accounts = new AccountService({ db, store, spawn })
  notices = new PlayerNotices()
  const friends = new FriendService(db, notices, { docOf: (id) => store.getPlayer(id), now: () => Date.now() })
  const app = createHttpApp({ auth, accounts, friends, onError: (error) => console.error(error) })
  registerGiftRoute(
    app,
    auth,
    new GiftService({ friends, store, notices, now: () => Date.now() + clockShiftMs, onGiftLeft: giftLeft }),
  )
  maps = await loadWorldMaps(world.map)
  const rooms: GameRooms = await attachGameRooms(app.server, {
    friends,
    store,
    worlds,
    maps,
    now: () => Date.now() + clockShiftMs,
    random: () => diceRoll,
    notices,
    push: { tell: tellAway },
    buildTrailMap: await loadTrailMapBuilder(),
  })
  registerFarmRoomRoute(app, {
    auth,
    accounts,
    db,
    store,
    rooms,
    worlds,
    friends,
    // Read on every request: a test turns visits off to play as production does.
    get allowVisits() {
      return routeFlags.allowVisits
    },
    allowDevStart: true,
    now: () => Date.now() + clockShiftMs,
    mineArrival: maps.mine.spawns.get(MAP_SPAWN.mineFromMouth)!,
  })
  registerVillageRoomRoute(app, { auth, accounts, store, rooms, now: () => Date.now() + clockShiftMs })
  registerMineRoomRoute(app, { auth, accounts, store, rooms, allowDevFloor: true })
  const trails = new TrailService({
    db,
    store,
    friends,
    isOnline: (id) => notices.isConnected(id),
  })
  registerTrailRoomRoute(app, { auth, accounts, store, rooms, trails })
  url = await app.listen({ port: 0, host: '127.0.0.1' })
  stop = async () => {
    await rooms.close()
    await app.close()
    await close()
  }
}, TIMEOUT_MS)

afterAll(async () => {
  await stop()
})

const post = (path: string, cookie: string | undefined, body?: unknown, method = 'POST') =>
  sendJson(url, CLIENT_ORIGIN, path, cookie, body, method)

/** A dev player with a character and a farm; returns their session cookie and id. */
const newFarmer = (name: string, farmName: string) => newDevFarmer(url, CLIENT_ORIGIN, name, farmName)

/** `visit`: a farm to visit by name, or the whole seat request (a mine floor). */
async function joinRoom(cookie: string, visit?: string | object, path = FARM_ROOM_JOIN_PATH): Promise<Room> {
  const response = await post(path, cookie, typeof visit === 'string' ? { visit } : (visit ?? {}))
  expect(response.status).toBe(200)
  return takeSeat((await response.json()) as object)
}

function takeSeat(reply: object): Promise<Room> {
  const client = new Client(`${url}${ROOMS_WS_PATH}`)
  // A farm's seat comes with its map and the trail's with its gates; the others are the seat alone.
  return client.consumeSeatReservation(('seat' in reply ? reply.seat : reply) as SeatReservation)
}

/** A free place to stand on the bank of a map's water, within casting reach. */
function bankOf(map: GameMap): { x: number; y: number } {
  for (let v = 0; v < map.heightTiles; v++) {
    for (let u = 0; u < map.widthTiles; u++) {
      const at = { x: u + 0.5, y: v + 0.5 }
      if (!map.collision.isSquareBlocked(at.x, at.y, 0.18) && isNearWater(map, at)) return at
    }
  }
  throw new Error('the map has no bank to fish from')
}

/** Collects one kind of message; `next()` waits for the next one. */
function inbox<T>(room: Room, type: string) {
  const queue: T[] = []
  const waiting: ((message: T) => void)[] = []
  room.onMessage(type, (message: T) => {
    const resolve = waiting.shift()
    if (resolve) resolve(message)
    else queue.push(message)
  })
  return {
    next: () => (queue.length > 0 ? Promise.resolve(queue.shift()!) : new Promise<T>((r) => waiting.push(r))),
    get count() {
      return queue.length
    },
  }
}

/** Ends a room's socket with this close code, from the server's end (a client may not send 1001), and waits for it. */
async function endSocket(room: Room, code: number): Promise<void> {
  const { clients } = matchMaker.getLocalRoomById(room.roomId)
  const seat = () => clients.find((client) => client.sessionId === room.sessionId)
  seat()!.leave(code)
  await until(() => !seat())
}
const closeBrowser = (room: Room) => endSocket(room, CloseCode.GOING_AWAY)
const dropConnection = (room: Room) => endSocket(room, CloseCode.MAY_TRY_RECONNECT)

const stateOf = (room: Room) => room.state as unknown as RoomState

async function until(check: () => boolean): Promise<void> {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((r) => setTimeout(r, 20))
  expect(check()).toBe(true)
}

/** A free place to stand within reach of a piece's foot. */
function standBeside(map: GameMap, foot: { x: number; y: number }): { x: number; y: number } {
  for (const [du, dv] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
    [1, 1],
    [-1, -1],
  ] as const) {
    const at = { x: foot.x + du, y: foot.y + dv }
    if (!map.collision.isSquareBlocked(at.x, at.y, 0.18)) return at
  }
  throw new Error('nowhere to stand beside the piece')
}

/** A grass cell inside an expanded 5x4 garden that the farmer can till, and where to stand beside it. */
function fieldCell(): { u: number; v: number; stand: { x: number; y: number } } {
  const ground = world.newGround()
  const expanded = { cols: 5, rows: 4 }
  for (let v = 0; v < world.map.heightTiles; v++) {
    for (let u = 0; u < world.map.widthTiles; u++) {
      if (!isWorkableCell(world.map, u, v)) continue
      if (world.fieldOrigin && !isCellInGarden(u, v, world.fieldOrigin, expanded)) continue
      if (!canTill(ground, u, v) || world.wilds.inCell(u, v).length > 0) continue
      const stand = { x: u + 0.5, y: v + 0.5 }
      if (!world.map.collision.isSquareBlocked(stand.x, stand.y, 0.18)) return { u, v, stand }
    }
  }
  throw new Error('the farm map has no free field cell')
}

describe('farm room', () => {
  it('strikes only the visitor outside and delivers the private reward before the updated doc', async () => {
    const owner = await newFarmer('CasaRaio', 'Casa do Raio')
    const guest = await newFarmer('LiaRaio', 'Sitio do Raio')
    const room = await joinRoom(owner.cookie)
    const visit = await joinRoom(guest.cookie, 'Casa do Raio')
    const weather = vi.spyOn(SkyFeed.prototype, 'readingAt').mockReturnValue({
      rainMm: 14,
      storm: 1,
      cloud: 1,
      temperature: 20,
      humidity: 1,
      windU: 0,
      windV: 0,
      fog: 0,
      dew: 0,
      frost: 0,
    })
    try {
      const server = matchMaker.getLocalRoomById(room.roomId)
      const state = server.state as unknown as RoomState
      state.farmers.get(room.sessionId)!.area = INTERIOR_MAP.house
      store.getPlayer(guest.id)!.energy.current = 40
      const events: string[] = []
      visit.onMessage(FARM_MSG.lightning, ({ energy }: { energy: number }) => events.push('+' + energy))
      visit.onMessage(FARM_MSG.doc, ({ doc }: DocMessage) => {
        if (causoMemories(doc).includes('raio-de-sorte')) events.push('album')
      })
      server.clock.currentTime -= SKY_CHECK_MS
      server.clock.tick()
      await until(() => events.includes('album'))
      expect(events).toEqual(['+60', 'album'])
      expect(causoMemories(store.getPlayer(owner.id)!)).toEqual([])
    } finally {
      weather.mockRestore()
      await visit.leave()
      await room.leave()
    }
  }, 30_000)

  it(
    'adds private memories only by a placed vane and the unlocked dance, once even on replay',
    async () => {
      const owner = await newFarmer('CasaGalo', 'Casa do Galo')
      const guest = await newFarmer('LiaGalo', 'Sitio de Lia')
      const host = store.getPlayer(owner.id)!
      const doc = store.getPlayer(guest.id)!
      const position = { x: 21.5, y: 13.5 }
      const id = host.layout.nextPlacedId++
      host.layout.placed.push({ id, frame: VANE_FRAME, map: MAP_ID.farm, position })
      const room = await joinRoom(owner.cookie)
      const visit = await joinRoom(guest.cookie, 'Casa do Galo')
      const barrier = async (peer: Room) => {
        const tick = inbox<TimeReply>(peer, FARM_MSG.time)
        peer.send(FARM_MSG.time, { clientTime: 1 })
        await tick.next()
      }
      const seat = (peer: Room) =>
        (matchMaker.getLocalRoomById(peer.roomId).state as unknown as RoomState).farmers.get(peer.sessionId)!
      Object.assign(seat(visit), { x: 2, y: 2 })
      visit.send(FARM_MSG.sawCap, id)
      await barrier(visit)
      Object.assign(seat(visit), position)
      visit.send(FARM_MSG.sawCap, id + 1)
      await barrier(visit)
      expect(causoMemories(doc)).toEqual([])
      visit.send(FARM_MSG.sawCap, id)
      visit.send(FARM_MSG.sawCap, id)
      await barrier(visit)
      expect(causoMemories(host)).toEqual([])
      expect(causoMemories(doc)).toEqual(['saci'])
      await visit.leave()
      await room.leave()
      const spot = danceSpot(maps.village)!
      doc.location = { mapId: MAP_ID.village, ...spot }
      const village = await joinRoom(guest.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      Object.assign(seat(village), spot)
      village.send(VILLAGE_MSG.sawBow)
      await barrier(village)
      expect(causoMemories(doc)).toEqual(['saci'])
      doc.story.seen.push(DANCE.note, DANCE.heard)
      Object.assign(seat(village), { x: spot.x + 8 })
      village.send(VILLAGE_MSG.sawBow)
      await barrier(village)
      expect(causoMemories(doc)).toEqual(['saci'])
      Object.assign(seat(village), spot)
      village.send(VILLAGE_MSG.sawBow)
      village.send(VILLAGE_MSG.sawBow)
      await barrier(village)
      await village.leave()
      expect(causoMemories(doc)).toEqual(['saci', 'lobo'])
      for (const marker of [CAUSO_MEMORY.saci, CAUSO_MEMORY.lobo])
        expect(doc.story.seen.filter((key) => key === marker)).toHaveLength(1)
    },
    TIMEOUT_MS,
  )
  it(
    'only the owner at the note can ask the uncle about rehearsal, once and in person',
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(10)
      try {
        const owner = await newFarmer('Ensaio', 'Sitio do Ensaio')
        const guest = await newFarmer('Bailado', 'Sitio do Bailado')
        const doc = store.getPlayer(owner.id)!
        const room = await joinRoom(owner.cookie)
        const visit = await joinRoom(guest.cookie, 'Sitio do Ensaio')
        const state = matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
        const spot = rehearsalSpot(world.map.spawns.get(MAP_SPAWN.farmFromVillage)!)
        const attempt = async (peer: Room) => {
          const time = inbox<TimeReply>(peer, FARM_MSG.time)
          peer.send(FARM_MSG.readInvitation)
          peer.send(FARM_MSG.time, { clientTime: 1 })
          await time.next()
        }
        Object.assign(state.farmers.get(visit.sessionId)!, spot)
        await attempt(visit)
        expect(store.getPlayer(guest.id)!.story.seen).not.toContain(DANCE.note)
        await attempt(room)
        expect(doc.story.seen).not.toContain(DANCE.note)
        await visit.leave()
        Object.assign(state.farmers.get(room.sessionId)!, spot)
        await attempt(room)
        expect(doc.story.seen).not.toContain(DANCE.note)
        rememberWolf(doc, 1)
        room.send(FARM_MSG.readInvitation)
        room.send(FARM_MSG.readInvitation)
        await until(() => doc.story.seen.includes(DANCE.note))
        await room.leave()
        expect(doc.story.seen.filter((id) => id === DANCE.note)).toHaveLength(1)
        expect(danceUnlocked(doc)).toBe(false)
        const post = maps.village.spawns.get(npcSpawn('cedinho', 'posto'))!
        doc.location = { mapId: MAP_ID.village, x: post.x, y: post.y + 1 }
        const near = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
        const speech = inbox<NpcSaidReply>(near, VILLAGE_MSG.said)
        near.send(VILLAGE_MSG.talk, { npc: 'cedinho', forecast: true })
        expect((await speech.next()).prediction).toBeDefined()
        expect(danceUnlocked(doc)).toBe(false)
        near.send(VILLAGE_MSG.talk, { npc: 'cedinho' })
        const heard = await speech.next()
        expect(heard.cedinhoRehearsal).toBe(true)
        expect(danceUnlocked(heard.doc!)).toBe(true)
        near.send(VILLAGE_MSG.talk, { npc: 'cedinho' })
        const normal = await speech.next()
        expect(normal.cedinhoRehearsal).toBeUndefined()
        expect(normal.line).toBe(0)
        await near.leave()
      } finally {
        clockShiftMs = before
      }
    },
    TIMEOUT_MS,
  )

  it(
    'only reveals the second bell at the actual fountain, after the clue, on a dry night',
    async () => {
      const before = clockShiftMs
      const village = villageDocOf(store)
      const original = { ...village }
      const sky = vi.spyOn(SkyFeed.prototype, 'isRaining').mockReturnValue(false)
      try {
        clockShiftMs = untilBrazilHour(23)
        village.donated = 75000
        const owner = await newFarmer('Sininho', 'Casa do Sininho')
        const doc = store.getPlayer(owner.id)!
        const fountain = maps.village.pieces.find((piece) => piece.piece === VILLAGE_PIECE.fountain)!
        let night = fountainNight(doc.id, Date.now() + clockShiftMs)
        for (let day = 0; night === undefined && day < 256; day++) {
          clockShiftMs += DAY_MS
          night = fountainNight(doc.id, Date.now() + clockShiftMs)
        }
        expect(night).toBeDefined()
        doc.location = { mapId: MAP_ID.village, ...maps.village.spawns.get(MAP_SPAWN.villageFromFarm)! }
        const room = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
        try {
          const state = matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
          const farmer = state.farmers.get(room.sessionId)!
          const time = inbox<TimeReply>(room, FARM_MSG.time)
          const inspect = async () => {
            room.send(VILLAGE_MSG.inspectFountain)
            room.send(FARM_MSG.time, { clientTime: 1 })
            await time.next()
            return doc.story.seen.filter((step) => step === FOUNTAIN.reflection).length
          }
          const foot = tileToWorld(fountain.position.x, fountain.position.y, vec2())
          const hear = async (horizontal = 0, evening = night) => {
            room.send(VILLAGE_MSG.heardFountain, {
              night: evening,
              view: {
                left: foot.x - 80 + horizontal,
                right: foot.x + 80 + horizontal,
                top: foot.y - 100,
                bottom: foot.y + 100,
              },
            })
            room.send(FARM_MSG.time, { clientTime: 1 })
            await time.next()
            return doc.story.seen.filter((step) => step === FOUNTAIN.heard).length
          }
          sky.mockReturnValue(true)
          expect(await hear()).toBe(0)
          Object.assign(farmer, fountain.position)
          expect(await hear(200)).toBe(0)
          expect(await hear(0, -42)).toBe(0)
          expect(await hear()).toBe(1)
          expect(await hear()).toBe(1)
          sky.mockReturnValue(false)
          expect(await inspect()).toBe(0)
          doc.story.seen.push(FOUNTAIN.clue)
          Object.assign(farmer, maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!)
          expect(await inspect()).toBe(0)
          Object.assign(farmer, fountain.position)
          sky.mockReturnValue(true)
          expect(await inspect()).toBe(0)
          sky.mockReturnValue(false)
          expect(await inspect()).toBe(1)
          expect(await inspect()).toBe(1)
          expect(doc.story.unreadCausos).toBeUndefined()
        } finally {
          await room.leave()
        }
      } finally {
        Object.assign(village, original)
        clockShiftMs = before
        sky.mockRestore()
      }
    },
    TIMEOUT_MS,
  )

  it('grants one full-moon crossing to the outdoor owner only, even past midnight', async () => {
    const owner = await newFarmer('AnaLua', 'Sitio da Lua')
    const guest = await newFarmer('IvoLua', 'Sitio do IvoLua')
    const room = await joinRoom(owner.cookie)
    const visit = await joinRoom(guest.cookie, 'Sitio da Lua')
    const state = matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
    const host = state.farmers.get(room.sessionId)!
    const doc = store.getPlayer(owner.id)!
    const before = clockShiftMs
    const inboxOwner = inbox<number>(room, FARM_MSG.werewolf)
    const barrier = async (peer: Room) => {
      const tick = inbox<TimeReply>(peer, FARM_MSG.time)
      peer.send(FARM_MSG.time, { clientTime: 1 })
      await tick.next()
    }
    try {
      // Auth ids vary. Find an actual winning night, with the moon still full after midnight.
      const start = Date.parse('2026-12-23T22:00:00-03:00')
      let at = start
      let night = werewolfNight(at)
      while (
        night === undefined ||
        werewolfNight(at + 3 * HOUR_MS) !== night ||
        !werewolfDraw(owner.id, night).appears
      ) {
        at += DAY_MS
        if (at > start + 10_000 * DAY_MS) throw new Error('no winning full moon')
        night = werewolfNight(at)
      }
      clockShiftMs = at - Date.now()
      visit.send(FARM_MSG.werewolf, night)
      await barrier(visit)
      host.area = INTERIOR_MAP.house
      room.send(FARM_MSG.werewolf, night)
      await barrier(room)
      host.area = MAP_ID.farm
      room.send(FARM_MSG.werewolf, night + 1)
      await barrier(room)
      expect(doc.werewolfSeen).toBeNull()
      room.send(FARM_MSG.sawWerewolf, night)
      await barrier(room)
      expect(firstWolfNight(doc)).toBeUndefined()
      room.send(FARM_MSG.werewolf, night)
      expect(await inboxOwner.next()).toBe(night)
      expect(doc.werewolfSeen).toBe(night)
      clockShiftMs += 3 * HOUR_MS
      room.send(FARM_MSG.werewolf, night)
      await barrier(room)
      expect(inboxOwner.count).toBe(0)
      visit.send(FARM_MSG.sawWerewolf, night)
      await barrier(visit)
      room.send(FARM_MSG.sawWerewolf, night + 1)
      await barrier(room)
      expect(firstWolfNight(doc)).toBeUndefined()
      expect(invitationReady(doc, at + DAY_MS)).toBe(false)
      room.send(FARM_MSG.sawWerewolf, night)
      await barrier(room)
      expect(firstWolfNight(doc)).toBe(night)
      expect(invitationReady(doc, at + 3 * HOUR_MS)).toBe(false)
      const spot = rehearsalSpot(world.map.spawns.get(MAP_SPAWN.farmFromVillage)!)
      Object.assign(host, spot)
      clockShiftMs = at + 8 * HOUR_MS - 30_000 - Date.now()
      room.send(FARM_MSG.readInvitation)
      await barrier(room)
      expect(doc.story.seen).not.toContain(DANCE.note)
      clockShiftMs += 30_000
      expect(invitationReady(doc, at + 8 * HOUR_MS)).toBe(true)
      expect(rememberWolf(doc, night + 1)).toBe(false)
      expect(invitationReady(doc, at + DAY_MS)).toBe(true)
      room.send(FARM_MSG.readInvitation)
      await barrier(room)
      expect(doc.story.seen).toContain(DANCE.note)
      expect(invitationReady(doc, at + DAY_MS)).toBe(false)
    } finally {
      clockShiftMs = before
      await visit.leave()
      await room.leave()
    }
  })

  it('carries the front door and return spawn with a moved house in both biomes', () => {
    for (const { map } of [worlds.plain, worlds.of('rio')]) {
      const house = map.pieces.find((p) => p.piece === FARM_PIECE.house)!
      const layout = emptyLayout()
      layout.moved[house.id] = { x: house.position.x + 3, y: house.position.y - 2 }
      const moved = withLayout(map, layout)
      expect(doorCentre(moved.doors.find((d) => d.interior)!)).toEqual({ x: 14.5, y: 12.5 })
      expect(moved.spawns.get(MAP_SPAWN.farmFromHouse)).toEqual({ x: 14.5, y: 13 })
      expect(map.spawns.get(MAP_SPAWN.farmFromHouse)).toEqual({ x: 11.5, y: 15 })
    }
  })
  it('echoes only reachable touch pieces to the owner and visitor and lets a walk interrupt the pose', async () => {
    const owner = await newFarmer('IvoDecor', 'Casa de IvoDecor')
    const guest = await newFarmer('AnaDecor', 'Casa de AnaDecor')
    const layout = store.getPlayer(owner.id)!.layout
    const id = layout.nextPlacedId++
    const position = { x: 21.5, y: 13.5 }
    layout.placed.push(
      { frame: 'rede', position, id, map: MAP_ID.farm },
      { frame: 'oratorio', position, id: layout.nextPlacedId++, map: MAP_ID.farm },
      { frame: 'radio-de-pilha', position, id: layout.nextPlacedId++, map: MAP_ID.farm },
    )
    const room = await joinRoom(owner.cookie)
    const visit = await joinRoom(guest.cookie, 'Casa de IvoDecor')
    const seats = matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
    const caller = seats.farmers.get(visit.sessionId)!
    const received = inbox<DecorationNotice>(room, USE_DECORATION)
    const echo = inbox<DecorationNotice>(visit, USE_DECORATION)
    const barrier = async () => {
      const replies = inbox<EnterReply>(visit, TRAVEL_MSG.entered)
      visit.send(TRAVEL_MSG.enter, { door: 'unknown' })
      await replies.next()
    }
    Object.assign(caller, { x: 2, y: 2 })
    visit.send(USE_DECORATION, id)
    await barrier()
    expect(echo.count).toBe(0)
    Object.assign(caller, position)
    visit.send(USE_DECORATION, id + 1)
    visit.send(USE_DECORATION, 'rede')
    await barrier()
    expect(echo.count).toBe(0)
    visit.send(USE_DECORATION, id)
    visit.send(USE_DECORATION, id)
    visit.send(USE_DECORATION, STOP_DECORATION)
    for (const pieceId of [id, STOP_DECORATION]) {
      const notice = { sessionId: visit.sessionId, pieceId }
      expect(await received.next()).toEqual(notice)
      expect(await echo.next()).toEqual(notice)
    }
    await barrier()
    expect(echo.count).toBe(0)
    visit.send(USE_DECORATION, id + 2)
    await echo.next()
    expect(seats.radios.has(String(id + 2))).toBe(true)
    Object.assign(seats.farmers.get(room.sessionId)!, position)
    room.send(USE_DECORATION, id + 2)
    await echo.next()
    expect(seats.radios.has(String(id + 2))).toBe(false)
    await visit.leave()
    await room.leave()
  })
  it('relays only nearby visitor knocks at the private door, with a cooldown even when the owner is inside', async () => {
    const owner = await newFarmer('AnaPorta', 'Casa da AnaPorta')
    const guest = await newFarmer('LuPorta', 'Casa de LuPorta')
    const room = await joinRoom(owner.cookie)
    const visit = await joinRoom(guest.cookie, 'Casa da AnaPorta')
    const seats = matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
    const host = seats.farmers.get(room.sessionId)!
    const caller = seats.farmers.get(visit.sessionId)!
    const door = world.map.doors.find((d) => d.interior)!
    const gate = world.map.doors[0]!
    const received = inbox<Knocked>(room, TRAVEL_MSG.knocked)
    const echo = inbox<Knocked>(visit, TRAVEL_MSG.knocked)
    const request = { door: door.name }
    // A refused travel reply on the same connection is a barrier for each batch.
    const barrier = async (peer: Room) => {
      const replies = inbox<EnterReply>(peer, TRAVEL_MSG.entered)
      peer.send(TRAVEL_MSG.enter, { door: 'unknown' })
      await replies.next()
    }
    tellAway.mockClear()
    Object.assign(host, doorCentre(door))
    room.send(TRAVEL_MSG.knock, request)
    await barrier(room)
    Object.assign(caller, doorCentre(gate))
    visit.send(TRAVEL_MSG.knock, request)
    visit.send(TRAVEL_MSG.knock, { door: gate.name })
    visit.send(TRAVEL_MSG.knock, { door: 'unknown' })
    await barrier(visit)
    expect(echo.count).toBe(0)
    expect(received.count).toBe(0)
    expect(tellAway).not.toHaveBeenCalled()
    Object.assign(caller, doorCentre(door))
    host.area = INTERIOR_MAP.house
    visit.send(TRAVEL_MSG.knock, request)
    visit.send(TRAVEL_MSG.knock, request)
    const expected = { ...request, visitor: 'LuPorta', owner: 'AnaPorta', sessionId: visit.sessionId }
    expect(await received.next()).toEqual(expected)
    expect(await echo.next()).toEqual(expected)
    await barrier(visit)
    expect(echo.count).toBe(0)
    expect(tellAway).not.toHaveBeenCalled()
    clockShiftMs += KNOCK_COOLDOWN_MS
    try {
      visit.send(TRAVEL_MSG.knock, request)
      expect(await echo.next()).toEqual(expected)
    } finally {
      clockShiftMs -= KNOCK_COOLDOWN_MS
    }
    await visit.leave()
    await room.leave()
  })
  it('tells an owner who is away of a knock: in the game on another map, else on the phone', async () => {
    const owner = await newFarmer('AnaLonge', 'Casa da AnaLonge')
    const guest = await newFarmer('LuLonge', 'Casa de LuLonge')
    const visit = await joinRoom(guest.cookie, 'Casa da AnaLonge')
    const seats = matchMaker.getLocalRoomById(visit.roomId).state as unknown as RoomState
    const door = world.map.doors.find((d) => d.interior)!
    Object.assign(seats.farmers.get(visit.sessionId)!, doorCentre(door))
    const echo = inbox<Knocked>(visit, TRAVEL_MSG.knocked)
    const shiftBefore = clockShiftMs
    const knock = async () => {
      clockShiftMs += KNOCK_COOLDOWN_MS
      visit.send(TRAVEL_MSG.knock, { door: door.name })
      await echo.next()
    }
    tellAway.mockClear()
    try {
      await knock()
      const words = expect.objectContaining({ body: 'LuLonge está batendo na sua porta.' })
      expect(tellAway.mock.calls).toEqual([[owner.id, PUSH_EVENT.knock, guest.id, words]])

      const heard = vi.fn()
      const stopHearing = notices.connect(owner.id, heard)
      await knock()
      await knock()
      expect(heard.mock.calls).toEqual([[SOCIAL_MSG.doorKnock, { name: 'LuLonge' }]])
      clockShiftMs += PUSH_SHEETS[PUSH_EVENT.knock].quietMs
      await knock()
      expect(heard).toHaveBeenCalledTimes(2)
      expect(tellAway).toHaveBeenCalledTimes(1)
      stopHearing()
    } finally {
      clockShiftMs = shiftBefore
    }
    await visit.leave()
  })
  it('requires a repaired estufa, checks reach inside and keeps the same outdoor cell untouched', async () => {
    const owner = await newFarmer('SolVidro', 'Casa de vidro')
    const doc = store.getPlayer(owner.id)!
    const building = world.map.pieces.find((p) => p.piece === 'estufa_quebrada')!
    doc.location = { mapId: MAP_ID.farm, x: building.position.x, y: building.position.y + 2 }
    addItem(doc.inventory, 'semente-rabanete', 1)
    const room = await joinRoom(owner.cookie)
    const entries = inbox<EnterReply>(room, TRAVEL_MSG.entered)
    const denied = inbox<RefusedMessage>(room, FARM_MSG.refused)
    const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
    const docs = inbox<DocMessage>(room, FARM_MSG.doc)
    await docs.next()
    const enter = () => room.send(TRAVEL_MSG.enter, { door: 'estufa' })
    enter()
    expect(await entries.next()).toMatchObject({ refused: true })
    doc.repairs.estufa = 1
    enter()
    expect(await entries.next()).toMatchObject({ refused: false, area: INTERIOR_MAP.estufa, x: 2.5, y: 4.5 })
    room.send(FARM_MSG.command, { seq: 1, command: { type: 'till', u: 1, v: 1 } })
    expect(await denied.next()).toMatchObject({ seq: 1, refusal: PLACE_REFUSAL.tooFar })
    room.send(FARM_MSG.command, { seq: 2, command: { type: 'till', u: 2, v: 4 } })
    expect(await denied.next()).toMatchObject({ seq: 2, refusal: PLACE_REFUSAL.notInField })
    let seq = 2
    for (const command of [{ type: 'till' }, { type: 'plant', seedId: 'semente-rabanete' }, { type: 'water' }]) {
      room.send(FARM_MSG.command, { seq: ++seq, command: { ...command, u: 2, v: 3 } })
      let response = await applied.next()
      while (response.seq === undefined) response = await applied.next()
      expect(response).toMatchObject({ seq, estufa: true })
    }
    expect(doc.estufa?.['2,3']?.crop?.cropId).toBe('rabanete')
    expect(doc.estufa?.['2,3']?.wetUntil).toBeGreaterThan(0)
    expect(doc.tiles['2,3']).toBeUndefined()
    await until(() => stateOf(room).estufaPlots?.get('2,3')?.cropId === 'rabanete')
    await room.leave()
    const back = await joinRoom(owner.cookie)
    inbox<AppliedCommand>(back, FARM_MSG.applied)
    const synced = await inbox<DocMessage>(back, FARM_MSG.doc).next()
    expect(synced.doc.estufa?.['2,3']?.crop?.cropId).toBe('rabanete')
    await until(() => stateOf(back).farmers?.get(back.sessionId)?.area === INTERIOR_MAP.estufa)
    expect(stateOf(back).estufaPlots.get('2,3')?.cropId).toBe('rabanete')
    const exits = inbox<EnterReply>(back, TRAVEL_MSG.entered)
    back.send(TRAVEL_MSG.enter, { door: 'sair' })
    expect(await exits.next()).toMatchObject({ refused: false, area: MAP_ID.farm })
    await back.leave()
  })

  it('lets visitors enter the upgraded estufa without working the soil or moving the owner', async () => {
    const owner = await newFarmer('RosaVerde', 'Estufa maior')
    const guest = await newFarmer('BiaVerde', 'Do jardim')
    const doc = store.getPlayer(owner.id)!
    doc.repairs.estufa = 3
    const room = await joinRoom(owner.cookie)
    const visitor = await joinRoom(guest.cookie, 'Estufa maior')
    const state = matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
    const seat = state.farmers.get(visitor.sessionId)!
    const building = world.map.pieces.find((p) => p.piece === 'estufa_quebrada')!
    const entries = inbox<EnterReply>(visitor, TRAVEL_MSG.entered)
    visitor.send(TRAVEL_MSG.enter, { door: 'estufa' })
    expect((await entries.next()).refused).toBe(true)
    Object.assign(seat, { x: building.position.x, y: building.position.y + 2 })
    visitor.send(TRAVEL_MSG.enter, { door: 'estufa' })
    expect(await entries.next()).toMatchObject({ refused: false, area: INTERIOR_MAP.estufa, x: 3.5, y: 6.5 })
    const denied = inbox<RefusedMessage>(visitor, FARM_MSG.refused)
    visitor.send(FARM_MSG.command, { seq: 1, command: { type: 'till', u: 3, v: 5 } })
    await denied.next()
    expect(doc.estufa).toBeUndefined()
    expect(doc.location.mapId).toBe(MAP_ID.farm)
    visitor.send(TRAVEL_MSG.enter, { door: 'sair' })
    expect(await entries.next()).toMatchObject({ refused: false, area: MAP_ID.farm })
    await visitor.leave()
    await room.leave()
  })

  it(
    'keeps estufa theft inside its room and sends the correct plot group to the owner outside',
    async () => {
      const owner = await newFarmer('LilaVerde', 'Folhas de vidro')
      const guest = await newFarmer('LiaVerde', 'Flores')
      const doc = store.getPlayer(owner.id)!
      const thief = store.getPlayer(guest.id)!
      doc.progress.level = thief.progress.level = 8
      doc.repairs.estufa = 2
      const now = Date.now() + clockShiftMs
      const sheet = cropById('rabanete')!
      doc.estufa = {
        '2,4': {
          tilled: true,
          wetUntil: now + DAY_MS,
          crop: {
            cropId: sheet.id,
            plantedAt: now - sheet.growMs,
            grownMs: sheet.growMs,
            wetMs: sheet.growMs,
            checkedAt: now,
          },
        },
      }
      const room = await joinRoom(owner.cookie)
      const visitor = await joinRoom(guest.cookie, 'Folhas de vidro')
      const state = matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
      const seat = state.farmers.get(visitor.sessionId)!
      const building = world.map.pieces.find((p) => p.piece === 'estufa_quebrada')!
      Object.assign(seat, { x: building.position.x, y: building.position.y + 2 })
      const entries = inbox<EnterReply>(visitor, TRAVEL_MSG.entered)
      visitor.send(TRAVEL_MSG.enter, { door: 'estufa' })
      expect(await entries.next()).toMatchObject({ refused: false, x: 2.5, y: 5.5 })
      const heard = inbox<TheftNotice>(visitor, FARM_MSG.theft)
      const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
      visitor.send(FARM_MSG.steal, { u: 2, v: 4 })
      expect((await heard.next()).event).toBe(THEFT_EVENT.started)
      Object.assign(state.farmers.get(room.sessionId)!, { x: seat.x, y: seat.y })
      room.send(FARM_MSG.catchThief, { sessionId: visitor.sessionId })
      expect((await heard.next()).event).toBe(THEFT_EVENT.done)
      let answer = await applied.next()
      while (answer.command.type === 'tick') answer = await applied.next()
      expect(answer).toMatchObject({ estufa: true, command: { type: 'robbed', u: 2, v: 4 } })
      expect(doc.estufa['2,4']!.crop).toBeNull()
      expect(thief.steal.visit?.last?.qty).toBe(sheet.units)
      expect(doc.tiles['2,4']).toBeUndefined()
      expect(thief.steal.visit).toMatchObject({ area: INTERIOR_MAP.estufa, x: seat.x, y: seat.y })
      await visitor.leave()
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'keeps owner pickup private and allows theft only inside the coop on a three-second timer',
    async () => {
      const owner = await newFarmer('BiaNinho', 'Ovinhos')
      const guest = await newFarmer('LiaNinho', 'Visitante Ovo')
      const doc = store.getPlayer(owner.id)!
      const thief = store.getPlayer(guest.id)!
      doc.progress.level = thief.progress.level = 8
      doc.layout.placed.push({
        id: doc.layout.nextPlacedId++,
        map: MAP_ID.farm,
        frame: 'galinheiro_8',
        position: { x: 9, y: 20 },
      })
      doc.coop.size = 8
      doc.coop.hens = [{ ...newHen(0), nest: 2 }]
      const before = { ...doc.location }
      const room = await joinRoom(owner.cookie)
      const visitor = await joinRoom(guest.cookie, 'Ovinhos')
      const state = matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
      const seat = state.farmers.get(visitor.sessionId)!
      const entries = inbox<EnterReply>(visitor, TRAVEL_MSG.entered)
      visitor.send(TRAVEL_MSG.enter, { door: 'galinheiro' })
      expect((await entries.next()).refused).toBe(true)
      Object.assign(seat, { x: 9, y: 22 })
      visitor.send(TRAVEL_MSG.enter, { door: 'galinheiro' })
      expect(await entries.next()).toMatchObject({ refused: false, x: 3.5, y: 5.5, area: INTERIOR_MAP.coop })
      Object.assign(seat, { x: 1.5, y: 1.5 })
      const denied = inbox<RefusedMessage>(visitor, FARM_MSG.refused)
      visitor.send(FARM_MSG.command, { seq: 1, command: { type: 'pegarOvo', hen: 0 } })
      await denied.next()
      expect(doc.coop.hens[0]!.nest).toBe(2)
      const heard = inbox<TheftNotice>(visitor, FARM_MSG.theft)
      const take = () => visitor.send(FARM_MSG.steal, { nest: 0 })
      Object.assign(seat, { x: 5, y: 5 })
      take()
      expect((await heard.next()).refusal).toBe(PLACE_REFUSAL.tooFar)
      Object.assign(seat, { x: 1.5, y: 1.5 })
      take()
      expect((await heard.next()).event).toBe(THEFT_EVENT.started)
      Object.assign(seat, { x: 3.5, y: 6.5 })
      visitor.send(TRAVEL_MSG.enter, { door: 'sair' })
      expect(await entries.next()).toMatchObject({ refused: false, x: 9, y: 22, area: MAP_ID.farm })
      expect(doc.location).toEqual(before)
      expect((await heard.next()).event).toBe(THEFT_EVENT.stopped)
      expect(doc.coop.hens[0]!.nest).toBe(2)
      visitor.send(TRAVEL_MSG.enter, { door: 'galinheiro' })
      expect((await entries.next()).refused).toBe(false)
      Object.assign(seat, { x: 1.5, y: 1.5 })
      take()
      expect((await heard.next()).event).toBe(THEFT_EVENT.started)
      expect(await heard.next()).toMatchObject({
        event: THEFT_EVENT.done,
        area: INTERIOR_MAP.coop,
        itemId: 'ovo',
        quality: 2,
        qty: 1,
      })
      expect(doc.coop.hens[0]!.nest).toBeNull()
      expect(thief.steal.visit?.last).toMatchObject({ itemId: 'ovo', quality: 2, qty: 1 })
      await until(() => stateOf(visitor).hens.at(0)?.egg === -1 && stateOf(room).hens.at(0)?.egg === -1)
      take()
      expect((await heard.next()).refusal).toBe(THEFT_REFUSAL.emptyNest)

      // The browser closes inside: the farmer stays there, and the game reopens at the same nest, whose door still works.
      await closeBrowser(visitor)
      const back = await joinRoom(guest.cookie)
      const guests = [...state.farmers.entries()].filter(([, farmer]) => farmer.playerId === guest.id)
      expect(guests).toEqual([[back.sessionId, expect.objectContaining({ area: INTERIOR_MAP.coop, x: 1.5, y: 1.5 })]])
      const left = inbox<EnterReply>(back, TRAVEL_MSG.entered)
      Object.assign(guests[0]![1], { x: 3.5, y: 6.5 })
      back.send(TRAVEL_MSG.enter, { door: 'sair' })
      expect(await left.next()).toMatchObject({ refused: false, x: 9, y: 22, area: MAP_ID.farm })
      expect(thief.steal.visit).toMatchObject({ x: 9, y: 22 })
      expect(thief.steal.visit).not.toHaveProperty('area')
      await back.leave()
      await room.leave()
    },
    TIMEOUT_MS,
  )
  it(
    'keeps milking private but allows a three-second theft from the selected stall inside the barn',
    async () => {
      const owner = await newFarmer('BiaBaia', 'Leite')
      const guest = await newFarmer('LiaBaia', 'Visitante Vaca')
      const doc = store.getPlayer(owner.id)!
      doc.layout.placed.push({
        id: doc.layout.nextPlacedId++,
        map: MAP_ID.farm,
        frame: 'celeiro-animais_8',
        position: { x: 9, y: 20 },
      })
      const thief = store.getPlayer(guest.id)!
      doc.progress.level = thief.progress.level = 8
      doc.barn.size = 8
      doc.barn.animals = [
        { ...newBarnAnimal(10, 'cabra', 1), milk: 1 },
        { ...newBarnAnimal(0, 'vaca', 0), milk: 2, arrivalCall: true },
      ]
      const before = { ...doc.location }
      const room = await joinRoom(owner.cookie)
      const visitor = await joinRoom(guest.cookie, 'Leite')
      const state = matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
      const seat = state.farmers.get(visitor.sessionId)!
      const entries = inbox<EnterReply>(visitor, TRAVEL_MSG.entered)
      visitor.send(TRAVEL_MSG.enter, { door: 'celeiro' })
      expect((await entries.next()).refused).toBe(true)
      Object.assign(seat, { x: 9, y: 22 })
      visitor.send(TRAVEL_MSG.enter, { door: 'celeiro' })
      expect(await entries.next()).toMatchObject({ refused: false, x: 5, y: 6.5, area: INTERIOR_MAP.barn })
      Object.assign(seat, { x: 2.5, y: 5.5 })
      const denied = inbox<RefusedMessage>(visitor, FARM_MSG.refused)
      visitor.send(FARM_MSG.command, { seq: 1, command: { type: 'ordenhar', animal: 0 } })
      await denied.next()
      expect(doc.barn.animals[1]).toMatchObject({ milk: 2, arrivalCall: true })
      // The owner sets about the goat: the visitor sees it from its start, and the milk stays until the command comes.
      Object.assign(state.farmers.get(room.sessionId)!, { ...barnStations(8)[1]!.approach, area: INTERIOR_MAP.barn })
      const seen = inbox<DeedNotice>(visitor, FARM_MSG.deed)
      room.send(FARM_MSG.setsAbout, { type: 'ordenhar', animal: 10 })
      expect(await seen.next()).toMatchObject({ sessionId: room.sessionId, action: DEED.milk, isBeginning: true })
      expect(doc.barn.animals[0]!.milk).toBe(1)
      const heard = inbox<TheftNotice>(visitor, FARM_MSG.theft)
      const take = () => visitor.send(FARM_MSG.steal, { stall: 0 })
      Object.assign(seat, { x: 8, y: 6 })
      take()
      expect((await heard.next()).refusal).toBe(PLACE_REFUSAL.tooFar)
      Object.assign(seat, { x: 2.5, y: 5.5 })
      take()
      expect((await heard.next()).event).toBe(THEFT_EVENT.started)
      Object.assign(seat, { x: 5.5, y: 7.5 })
      visitor.send(TRAVEL_MSG.enter, { door: 'sair' })
      expect(await entries.next()).toMatchObject({ refused: false, x: 9, y: 22, area: MAP_ID.farm })
      expect(doc.location).toEqual(before)
      expect((await heard.next()).event).toBe(THEFT_EVENT.stopped)
      expect(doc.barn.animals[1]?.milk).toBe(2)
      visitor.send(TRAVEL_MSG.enter, { door: 'celeiro' })
      expect((await entries.next()).refused).toBe(false)
      Object.assign(seat, { x: 2.5, y: 5.5 })
      take()
      expect((await heard.next()).event).toBe(THEFT_EVENT.started)
      expect(await heard.next()).toMatchObject({
        event: THEFT_EVENT.done,
        area: INTERIOR_MAP.barn,
        itemId: 'leite-vaca',
        quality: 2,
        qty: 1,
      })
      expect(doc.barn.animals.map((a) => a.milk)).toEqual([1, null])
      expect(thief.steal.visit?.last).toMatchObject({ itemId: 'leite-vaca', quality: 2, qty: 1 })
      await until(() => stateOf(visitor).barnAnimals.at(1)?.milk === -1 && stateOf(room).barnAnimals.at(1)?.milk === -1)
      take()
      expect((await heard.next()).refusal).toBe(THEFT_REFUSAL.noMilk)
      await visitor.leave()
      await room.leave()
    },
    TIMEOUT_MS,
  )
  it('denies a visitor standing at the private door through either travel route', async () => {
    const owner = await newFarmer('CrisCasa', 'Casa de Cris')
    const guest = await newFarmer('RuiCasa', 'Casa de Rui')
    const room = await joinRoom(owner.cookie)
    const visitor = await joinRoom(guest.cookie, 'Casa de Cris')
    const seats = matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
    const at = doorCentre(world.map.doors.find((d) => d.interior)!)
    Object.assign(seats.farmers.get(visitor.sessionId)!, at)
    const entries = inbox<EnterReply>(visitor, TRAVEL_MSG.entered)
    visitor.send(TRAVEL_MSG.enter, { door: 'casa' })
    expect(await entries.next()).toMatchObject({ ...at, area: MAP_ID.farm, refused: true })
    const trips = inbox<TravelReply>(visitor, TRAVEL_MSG.traveled)
    visitor.send(TRAVEL_MSG.travel, { door: 'casa' })
    expect(await trips.next()).toEqual({ door: 'casa', mapId: null })
    await visitor.leave()
    await room.leave()
  })

  it('sleeps only on the mat, keeps the boosted rate offline and settles before waking', async () => {
    const lu = await newFarmer('LuaSono', 'Sítio Lua Sono')
    const doc = store.getPlayer(lu.id)!
    doc.location = { mapId: INTERIOR_MAP.house, x: 2.5, y: 5.5 }
    const outside = await joinRoom(lu.cookie)
    const denied = inbox<RefusedMessage>(outside, FARM_MSG.refused)
    outside.send(FARM_MSG.command, { seq: 1, command: { type: 'deitar' } })
    expect(await denied.next()).toMatchObject({ seq: 1, refusal: PLACE_REFUSAL.tooFar })
    await outside.leave()
    doc.location = { mapId: INTERIOR_MAP.house, x: 1.5, y: 1 }
    const room = await joinRoom(lu.cookie)
    const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
    room.send(FARM_MSG.command, { seq: 1, command: { type: 'acordar' } })
    expect(await refused.next()).toMatchObject({ seq: 1 })
    Object.assign(doc.energy, { current: 5, updatedAt: Date.now() + clockShiftMs - 600000 })
    room.send(FARM_MSG.command, { seq: 2, command: { type: 'deitar' } })
    await until(() => !!doc.energy.sleep)
    expect(doc.energy.current).toBeCloseTo(10, 1)
    for (const [seq, type] of [
      [3, 'deitar'],
      [4, 'refill'],
    ] as const) {
      room.send(FARM_MSG.command, { seq, command: { type } })
      expect(await refused.next()).toMatchObject({ seq })
    }
    await room.leave()
    clockShiftMs += 600000
    try {
      const back = await joinRoom(lu.cookie)
      expect(doc.energy.sleep?.bedTier).toBe(0)
      await until(() => stateOf(back).farmers?.get(back.sessionId)?.area === INTERIOR_MAP.house)
      const correction = inbox<{ x: number; y: number }>(back, FARM_MSG.correct)
      back.send(FARM_MSG.move, { x: 1.5, y: 2.75, facing: 'down', moving: true })
      expect(await correction.next()).toEqual({ x: 1.5, y: 1 })
      const applied = inbox<AppliedCommand>(back, FARM_MSG.applied)
      back.send(FARM_MSG.command, { seq: 1, command: { type: 'readNote' } })
      expect(await applied.next()).toMatchObject({ seq: 1 })
      back.send(FARM_MSG.command, { seq: 2, command: { type: 'acordar' } })
      await until(() => !doc.energy.sleep)
      expect(doc.energy.current).toBeCloseTo(21, 1)
      await back.leave()
    } finally {
      clockShiftMs -= 600000
    }
  })

  it('presses perfect goat milk at 08:00 and collects perfect goat cheese at noon in the barn', async () => {
    const owner = await newFarmer('LuCabra', 'Sítio do Queijo')
    const doc = store.getPlayer(owner.id)!
    doc.layout.placed.push({
      id: doc.layout.nextPlacedId++,
      map: MAP_ID.farm,
      frame: 'celeiro-animais_8',
      position: { x: 9, y: 20 },
    })
    doc.barn.size = 8
    doc.location = { mapId: INTERIOR_MAP.barn, x: 5, y: 6.5 }
    const id = doc.layout.nextPlacedId++
    doc.layout.placed.push({ id, position: { x: 4.5, y: 5.5 }, map: INTERIOR_MAP.barn, frame: 'prensa' })
    addItem(doc.inventory, 'leite-cabra', 1, 3)
    const room = await joinRoom(owner.cookie)
    const before = clockShiftMs
    try {
      clockShiftMs = untilBrazilHour(8)
      const press = () => doc.layout.placed.find((p) => p.id === id)?.batch
      room.send(FARM_MSG.command, {
        seq: 1,
        command: { type: 'porNaMaquina', placed: id, itemId: 'leite-cabra', tier: 3 },
      })
      await until(() => !!press())
      await until(() => JSON.parse(stateOf(room).machines ?? '[]')[0]?.batch?.itemId === 'leite-cabra')
      clockShiftMs += 4 * HOUR_MS
      room.send(FARM_MSG.command, { seq: 2, command: { type: 'pegarDaMaquina', placed: id } })
      await until(() => press() === null)
      expect(doc.inventory).toContainEqual({ itemId: 'queijo-cabra', quality: 3, qty: 1 })
    } finally {
      clockShiftMs = before
      await room.leave()
    }
  })

  it('refuses both edit commands for a working press in the bedroom', async () => {
    const owner = await newFarmer('LuPrensa', 'Sítio da Prensa')
    const doc = store.getPlayer(owner.id)!
    doc.location = { mapId: INTERIOR_MAP.house, x: 2.5, y: 5.5 }
    const id = doc.layout.nextPlacedId++
    const batch = { itemId: 'leite-vaca', tier: 1 as const, startedAt: Date.now(), readyAt: Date.now() + 3600000 }
    doc.layout.placed.push({ id, position: { x: 2.5, y: 4.5 }, map: INTERIOR_MAP.house, frame: 'prensa', batch })
    const room = await joinRoom(owner.cookie)
    try {
      const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
      room.send(FARM_MSG.command, {
        seq: 1,
        command: { type: 'mover', piece: { placed: id }, position: { x: 1.5, y: 5.5 } },
      })
      expect(await refused.next()).toMatchObject({ seq: 1, refusal: 'trabalhando' })
      room.send(FARM_MSG.command, { seq: 2, command: { type: 'guardar', placed: id } })
      expect(await refused.next()).toMatchObject({ seq: 2, refusal: 'trabalhando' })
      expect(doc.layout.placed[0]).toMatchObject({ batch, position: { x: 2.5, y: 4.5 } })
    } finally {
      await room.leave()
    }
  })

  it('keeps the bedroom walk inside its grid, resumes there and walks back out through the sill', async () => {
    const lu = await newFarmer('LuCasa', 'Sítio da Lu Casa')
    const doc = store.getPlayer(lu.id)!
    doc.location = { mapId: MAP_ID.farm, ...doorCentre(world.map.doors.find((d) => d.interior)!) }
    const room = await joinRoom(lu.cookie)
    const entries = inbox<EnterReply>(room, TRAVEL_MSG.entered)
    room.send(TRAVEL_MSG.enter, { door: 'casa' })
    const inside = { area: INTERIOR_MAP.house, x: 2.5, y: 5.5 }
    expect(await entries.next()).toEqual({ ...inside, refused: false, spawn: MAP_SPAWN.houseFromFarm })
    await until(() => stateOf(room).farmers?.get(room.sessionId)?.area === INTERIOR_MAP.house)
    expect(doc.location).toEqual({ mapId: INTERIOR_MAP.house, x: inside.x, y: inside.y })
    const correction = inbox<{ x: number; y: number }>(room, FARM_MSG.correct)
    room.send(FARM_MSG.move, { x: 1.5, y: 6.5, facing: 'down', moving: true })
    expect(await correction.next()).toEqual({ x: 2.5, y: 5.5 })
    const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
    room.send(FARM_MSG.command, { seq: 1, command: { type: 'till', u: 19, v: 19 } })
    expect(await refused.next()).toMatchObject({ seq: 1, refusal: PLACE_REFUSAL.tooFar })
    // Even a location-independent command such as moving the well must not run inside.
    const well = world.map.pieces.find((p) => p.piece === FARM_PIECE.well)!
    room.send(FARM_MSG.command, {
      seq: 2,
      command: { type: 'mover', piece: { map: well.id }, position: { x: 23, y: 32.5 } },
    })
    expect(await refused.next()).toMatchObject({ seq: 2, refusal: PLACE_REFUSAL.tooFar })
    const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
    room.send(FARM_MSG.command, { seq: 3, command: { type: 'readNote' } })
    expect(await applied.next()).toMatchObject({ seq: 3 })
    room.send(FARM_MSG.move, { x: 2.5, y: 5, facing: 'up', moving: false })
    await until(() => doc.location.y === 5)
    await room.leave()
    const returned = await joinRoom(lu.cookie)
    await until(() => stateOf(returned).farmers?.get(returned.sessionId)?.area === INTERIOR_MAP.house)
    expect(stateOf(returned).farmers.get(returned.sessionId)!.y).toBe(5)
    const exits = inbox<EnterReply>(returned, TRAVEL_MSG.entered)
    returned.send(TRAVEL_MSG.enter, { door: 'sair' })
    expect(await exits.next()).toEqual({
      area: MAP_ID.farm,
      x: 11.5,
      y: 15,
      refused: false,
      spawn: MAP_SPAWN.farmFromHouse,
    })
    await returned.leave()
    expect(doc.location).toEqual({ mapId: MAP_ID.farm, x: 11.5, y: 15 })
  })

  it('opens the kitchen beside the bedroom when the job ends, and cooks only at its stove (#201, #803)', async () => {
    const before = clockShiftMs
    const { id, cookie } = await newFarmer('Zefa', 'Sítio da Zefa')
    const doc = store.getPlayer(id)!
    doc.progress.level = 15
    doc.location = { mapId: INTERIOR_MAP.house, x: 5.5, y: 4.5 }
    addItem(doc.inventory, 'lenha', 1)
    addItem(doc.inventory, 'milho', 2)
    let room: Room | undefined
    try {
      clockShiftMs = untilBrazilHour(6)
      startBuild(doc, { repair: 'casa', level: 1 }, null, Date.now() + clockShiftMs)
      room = await joinRoom(cookie)
      const pastTheWall = { x: 6.2, y: 4.5, facing: 'down-right', moving: true }
      const correction = inbox<{ x: number; y: number }>(room, FARM_MSG.correct)
      room.send(FARM_MSG.move, pastTheWall)
      expect(await correction.next()).toEqual({ x: 5.5, y: 4.5 })

      await room.leave()

      // The job ends with nobody home: he comes back to the same spot, and the wall beside it is gone.
      clockShiftMs = doc.builds[0]!.readyAt - Date.now()
      room = await joinRoom(cookie)
      room.send(FARM_MSG.move, pastTheWall)
      await until(() => doc.location.x === pastTheWall.x)
      expect(doc.repairs.casa).toBe(1)

      const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
      room.send(FARM_MSG.command, { seq: 1, command: { type: 'cozinhar', product: 'pamonha' } })
      expect(await refused.next()).toMatchObject({ seq: 1, refusal: PLACE_REFUSAL.tooFar })
      const { farmers } = matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
      Object.assign(farmers.get(room.sessionId)!, STOVE_SIDE)
      room.send(FARM_MSG.command, { seq: 2, command: { type: 'cozinhar', product: 'pamonha' } })
      await until(() => doc.cooking.stove.dishes[0]?.product === 'pamonha')
      await room.leave()

      room = await joinRoom(cookie)
      const back = { ...STOVE_SIDE, area: INTERIOR_MAP.house }
      await until(() => stateOf(room!).farmers?.size === 1)
      expect(stateOf(room).farmers.get(room.sessionId)).toMatchObject(back)
      clockShiftMs = doc.cooking.stove.dishes[0]!.readyAt - Date.now()
      room.send(FARM_MSG.command, { seq: 1, command: { type: 'tirarDoFogao' } })
      await until(() => countOf(doc.inventory, 'pamonha') === 1)
    } finally {
      clockShiftMs = before
      await room?.leave()
    }
  })

  it('needs a session to hand out a seat', async () => {
    expect((await post(FARM_ROOM_JOIN_PATH, undefined, {})).status).toBe(401)
  })

  it(
    'runs the owner farm commands on the server and streams exactly what it applied',
    async () => {
      const owner = await newFarmer('Dona', 'Sítio da Dona')
      const cell = fieldCell()
      const ownerDoc = store.getPlayer(owner.id)!
      ownerDoc.garden = { cols: 5, rows: 4 }
      ownerDoc.location = { mapId: 'farm', ...cell.stand }
      addItem(ownerDoc.inventory, 'semente-rabanete', 2)

      const room = await joinRoom(owner.cookie)
      const docs = inbox<DocMessage>(room, FARM_MSG.doc)
      const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
      const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
      const { doc } = await docs.next()
      expect(doc.id).toBe(owner.id)
      await applied.next() // the joining tick

      const predicted = new PredictedFarm(doc, world.newGround(), Date.now(), undefined, world.fieldOrigin)
      const send = (command: PlayerCommand) => {
        const { seq, outcome } = predicted.run(command, Date.now())
        expect(outcome.refusal).toBeNull()
        room.send(FARM_MSG.command, { seq, command })
      }
      send({ type: 'till', u: cell.u, v: cell.v })
      send({ type: 'plant', u: cell.u, v: cell.v, seedId: 'semente-rabanete' })
      for (let i = 0; i < 2; i++) predicted.confirm(await applied.next())
      expect(predicted.pendingCount).toBe(0)
      expect(predicted.state.doc).toEqual(store.getPlayer(owner.id))
      await until(() => stateOf(room).plots.get(tileKey(cell.u, cell.v))?.cropId === 'rabanete')

      // Too far from where the server knows the farmer stands: refused with the doc to start again from.
      room.send(FARM_MSG.command, { seq: 3, command: { type: 'till', u: cell.u + 6, v: cell.v + 6 } })
      const refusal = await refused.next()
      expect(refusal.seq).toBe(3)
      expect(['too-far', 'not-in-field']).toContain(refusal.refusal)
      expect(refusal.doc).toEqual(store.getPlayer(owner.id))

      // A malformed command is refused and keeps its seq free; a farm rule refusal also comes back with the doc.
      room.send(FARM_MSG.command, { seq: 4, command: { type: 'till', u: 'x' } })
      expect((await refused.next()).refusal).toBe(MALFORMED_COMMAND_REFUSAL)
      room.send(FARM_MSG.command, { seq: 4, command: { type: 'till', u: cell.u, v: cell.v } })
      expect((await refused.next()).seq).toBe(4)
      expect(store.dirtyCount).toBeGreaterThan(0)
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'tills an area only with a hoe of its tier, and shows every plot it worked (#401)',
    async () => {
      const owner = await newFarmer('Cleo', 'Sítio da Cleo')
      const cell = fieldCell()
      const ownerDoc = store.getPlayer(owner.id)!
      ownerDoc.garden = { cols: 5, rows: 4 }
      ownerDoc.location = { mapId: 'farm', ...cell.stand }

      const room = await joinRoom(owner.cookie)
      const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
      const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
      await applied.next() // the joining tick
      // The new column of the 5x4 garden, worked down its length.
      const line = { type: 'till', u: cell.u, v: cell.v + 1, area: { shape: 'line', axis: 'v' } }

      // An iron hoe has no line.
      room.send(FARM_MSG.command, { seq: 1, command: line })
      expect((await refused.next()).refusal).toBe('tool-too-weak')

      ownerDoc.tools.tiers.enxada = 1
      const energy = ownerDoc.energy.current
      room.send(FARM_MSG.command, { seq: 2, command: line })
      await applied.next()
      for (const v of [cell.v, cell.v + 1, cell.v + 2]) {
        await until(() => stateOf(room).plots.has(tileKey(cell.u, v)))
      }
      expect(ownerDoc.energy.current).toBeCloseTo(energy - 5, 0)
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'lets a visitor (dev only) and the owner see each other walk, and keeps the farm to its owner',
    async () => {
      const owner = await newFarmer('Zeca', 'Sítio do Zeca')
      const visitor = await newFarmer('Mané', 'Sítio do Mané')
      const ownerRoom = await joinRoom(owner.cookie)
      const visits = inbox<VisitorNotice>(ownerRoom, FARM_MSG.visitor)
      const visitorRoom = await joinRoom(visitor.cookie, 'sitio do zeca')
      const visitorHears = inbox<VisitorNotice>(visitorRoom, FARM_MSG.visitor)
      expect(visitorRoom.roomId).toBe(ownerRoom.roomId)
      await until(() => stateOf(ownerRoom).farmers.size === 2 && stateOf(visitorRoom).farmers.size === 2)
      // The owner on the farm is told who came (#169).
      expect(await visits.next()).toEqual({ event: VISITOR_EVENT.arrived, name: 'Mané' })

      // The visitor comes in at the farm's entrance, seated just inside its gate (#168).
      const gate = visitorEntry(world.map.spawns.get(MAP_SPAWN.farmFromVillage)!, world.map.doors[0], () => true)
      const arrived = stateOf(ownerRoom).farmers.get(visitorRoom.sessionId)!
      expect(arrived.x).toBeCloseTo(gate.x)
      expect(arrived.y).toBeCloseTo(gate.y)

      const names = [...stateOf(visitorRoom).farmers.values()].map((f) => [f.name, f.owner])
      expect(names).toContainEqual(['Zeca', true])
      expect(names).toContainEqual(['Mané', false])

      const start = stateOf(ownerRoom).farmers.get(ownerRoom.sessionId)!
      const step = { x: start.x + 0.2, y: start.y, facing: 'right', moving: true }
      await new Promise((r) => setTimeout(r, 100))
      ownerRoom.send(FARM_MSG.move, step)
      await until(() => Math.abs(stateOf(visitorRoom).farmers.get(ownerRoom.sessionId)!.x - step.x) < 1e-3)
      expect(stateOf(visitorRoom).farmers.get(ownerRoom.sessionId)!.facing).toBe('right')

      // A teleport is put back where the server last saw the farmer.
      const corrections = inbox<{ x: number; y: number }>(ownerRoom, FARM_MSG.correct)
      ownerRoom.send(FARM_MSG.move, { ...step, x: step.x + 20 })
      expect((await corrections.next()).x).toBeCloseTo(step.x, 3)

      // Visitors do not work someone else's farm.
      const visitorApplied = inbox<AppliedCommand>(visitorRoom, FARM_MSG.applied)
      const ownerDoc = JSON.stringify(store.getPlayer(owner.id))
      visitorRoom.send(FARM_MSG.command, { seq: 1, command: { type: 'buySeed', seedId: 'semente-rabanete', qty: 1 } })
      await new Promise((r) => setTimeout(r, 200))
      expect(visitorApplied.count).toBe(0)
      expect(JSON.stringify(store.getPlayer(owner.id))).toBe(ownerDoc)

      await visitorRoom.leave()
      await until(() => stateOf(ownerRoom).farmers.size === 1)
      expect(await visits.next()).toEqual({ event: VISITOR_EVENT.left, name: 'Mané' })
      expect(visitorHears.count).toBe(0)
      await ownerRoom.leave()

      // With the owner away nobody is told; coming back, the owner hears only of who arrives from then on.
      const lateVisitor = await joinRoom(visitor.cookie, 'sitio do zeca')
      const back = await joinRoom(owner.cookie)
      const backVisits = inbox<VisitorNotice>(back, FARM_MSG.visitor)
      const onFarm = () => [...(stateOf(back).farmers?.values() ?? [])].map((f) => f.name).sort()
      await until(() => onFarm().join() === 'Mané,Zeca')
      await lateVisitor.leave()
      expect(await backVisits.next()).toEqual({ event: VISITOR_EVENT.left, name: 'Mané' })
      expect(backVisits.count).toBe(0)
      await back.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'settles the 10h doghouse at noon and delivers it once on the farm (#274)',
    async () => {
      const before = clockShiftMs
      try {
        clockShiftMs = untilBrazilHour(10)
        const owner = await newFarmer('Iraci', 'Sítio da Iraci')
        const doc = store.getPlayer(owner.id)!
        const startedAt = Date.now() + clockShiftMs
        expect(startBuild(doc, { repair: 'casinha', level: 1 }, null, startedAt)).toBeNull()
        const noon = startedAt + 2 * HOUR_MS
        expect(doc.builds[0]!.readyAt).toBe(noon)

        clockShiftMs = noon - MINUTE_MS - Date.now()
        const early = await joinRoom(owner.cookie)
        await inbox<AppliedCommand>(early, FARM_MSG.applied).next()
        expect(doc.repairs.casinha ?? 0).toBe(0)
        expect(doc.buildDeliveries ?? []).toEqual([])
        await early.leave()

        clockShiftMs = noon - Date.now()
        const home = await joinRoom(owner.cookie)
        const applied = inbox<AppliedCommand>(home, FARM_MSG.applied)
        await applied.next()
        expect(doc.repairs.casinha).toBe(1)
        expect(doc.builds).toEqual([])
        expect(doc.buildDeliveries).toMatchObject([{ startedAt, what: { repair: 'casinha', level: 1 } }])
        home.send(FARM_MSG.command, { seq: 1, command: { type: 'readBuild', startedAt } })
        await applied.next()
        expect(doc.buildDeliveries).toEqual([])
        await home.leave()
      } finally {
        clockShiftMs = before
      }
    },
    TIMEOUT_MS,
  )

  it(
    'requires a visitor to help at the selected garden and never lets them place an order',
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(10)
      const owner = await newFarmer('Liana', 'Sítio da Liana')
      const friend = await newFarmer('Bertino', 'Sítio do Bertino')
      const doc = store.getPlayer(owner.id)!
      doc.layout.secondGarden = { u: 25, v: 16, bica: 0 }
      doc.repairs.bica = 2
      startBuild(doc, { repair: 'bica', level: 1, garden: 'second' }, null, Date.now() + clockShiftMs)
      const startedAt = doc.builds[0]!.startedAt
      const home = await joinRoom(owner.cookie)
      const visit = await joinRoom(friend.cookie, 'Sítio da Liana')
      try {
        await post(FRIEND_ROUTES.request, friend.cookie, { name: 'Liana' })
        await post(FRIEND_ROUTES.accept, owner.cookie, { name: 'Bertino' })
        const replies = inbox<BuildHelp>(visit, FARM_MSG.buildHelp)
        const denied = inbox<RefusedMessage>(visit, FARM_MSG.refused)
        const seats = matchMaker.getLocalRoomById(visit.roomId).state as unknown as RoomState
        const farmer = seats.farmers.get(visit.sessionId)!
        Object.assign(farmer, { x: 18, y: 16 })
        visit.send(FARM_MSG.helpBuild, { startedAt })
        expect(await replies.next()).toEqual({ refusal: PLACE_REFUSAL.tooFar })
        Object.assign(farmer, { x: 26, y: 16 })
        visit.send(FARM_MSG.helpBuild, { startedAt })
        expect(await replies.next()).toEqual({ name: 'Bertino', startedAt })
        visit.send(FARM_MSG.command, { seq: 1, command: { type: 'bica', level: 1, garden: 'second' } })
        expect(await denied.next()).toMatchObject({ seq: 0, refusal: MALFORMED_COMMAND_REFUSAL })
        expect(JSON.parse(stateOf(visit).layout).secondGarden).toMatchObject({ u: 25, v: 16, bica: 0 })
      } finally {
        await visit.leave()
        await home.leave()
        clockShiftMs = before
      }
    },
    TIMEOUT_MS,
  )

  it(
    'checks friendship, reach, work hours and one help per visitor on a live repair (#447)',
    async () => {
      try {
        clockShiftMs = untilBrazilHour(18)
        const owner = await newFarmer('Dalva', 'Sítio da Dalva')
        const helper = await newFarmer('Juca', 'Sítio do Juca')
        const doc = store.getPlayer(owner.id)!
        startBuild(doc, { repair: 'casinha', level: 1 }, null, Date.now() + clockShiftMs)
        const { startedAt, readyAt } = doc.builds[0]!
        const home = await joinRoom(owner.cookie)
        const visit = await joinRoom(helper.cookie, 'Sítio da Dalva')
        const replies = inbox<BuildHelp>(visit, FARM_MSG.buildHelp)
        const notices = inbox<BuildHelp>(home, FARM_MSG.buildHelp)
        const help = () => {
          visit.send(FARM_MSG.helpBuild, { startedAt })
          return replies.next()
        }
        expect(await help()).toEqual({ refusal: 'not-friend' })
        await post(FRIEND_ROUTES.request, helper.cookie, { name: 'Dalva' })
        await post(FRIEND_ROUTES.accept, owner.cookie, { name: 'Juca' })
        expect(await help()).toEqual({ refusal: PLACE_REFUSAL.tooFar })
        const seats = matchMaker.getLocalRoomById(visit.roomId).state as unknown as RoomState
        Object.assign(
          seats.farmers.get(visit.sessionId)!,
          world.map.pieces.find((p) => p.piece === 'casinha-cachorro_quebrada')!.position,
        )
        tellAway.mockClear()
        expect(await help()).toEqual({ name: 'Juca', startedAt })
        // The owner's phone hears of it too, when they are away.
        const words = expect.objectContaining({ title: 'Juca deu uma mãozinha!' })
        expect(tellAway.mock.calls).toEqual([[owner.id, PUSH_EVENT.build, '', words]])
        expect(await notices.next()).toEqual({ name: 'Juca', startedAt })
        await until(() => JSON.parse(stateOf(visit).job)?.helpers.length === 1)
        expect(JSON.parse(stateOf(visit).job)).toMatchObject({
          helpers: [helper.id],
          readyAt: readyAt - JOB_HELP_MINUTES * MINUTE_MS,
        })
        expect(await help()).toEqual({ refusal: FARM_REFUSAL.alreadyHelped })
        expect(tellAway).toHaveBeenCalledTimes(1)
        // Only the help that counted moves the helper's reputation (#646); the owner's stays.
        expect(store.getPlayer(helper.id)!.reputation).toBe(REPUTATION_POINTS.buildHelp)
        expect(doc.reputation).toBe(0)
        clockShiftMs += 2 * HOUR_MS
        expect(await help()).toEqual({ refusal: FARM_REFUSAL.workClosed })
        await visit.leave()
        await home.leave()
      } finally {
        clockShiftMs = 0
      }
    },
    TIMEOUT_MS,
  )

  it(
    'lets a visiting friend take a whole ripe plot as a 3 s bar fills, broken by a step or the owner (#191)',
    async () => {
      const owner = await newFarmer('Celeste', 'Sítio da Celeste')
      const thief = await newFarmer('Matilde', 'Sítio da Matilde')
      const cell = fieldCell()
      const key = tileKey(cell.u, cell.v)
      const doc = store.getPlayer(owner.id)!
      doc.garden = { cols: 5, rows: 4 }
      doc.progress.level = 8
      const visitingDoc = store.getPlayer(thief.id)!
      visitingDoc.progress.level = 7
      const sheet = cropById('rabanete')!
      const now = Date.now() + clockShiftMs
      const crop = {
        cropId: sheet.id,
        plantedAt: now - HOUR_MS,
        grownMs: sheet.growMs,
        wetMs: sheet.growMs,
        checkedAt: now,
      }
      doc.tiles[key] = { tilled: true, wetUntil: now + DAY_MS, crop }

      const ownerRoom = await joinRoom(owner.cookie)
      const heard = inbox<TheftNotice>(ownerRoom, FARM_MSG.theft)
      const visit = await joinRoom(thief.cookie, 'sitio da celeste')
      const thiefHears = inbox<TheftNotice>(visit, FARM_MSG.theft)
      const thiefDocs = inbox<DocMessage>(visit, FARM_MSG.doc)
      await thiefDocs.next()
      await until(() => stateOf(visit).farmers?.size === 2 && stateOf(visit).plots?.get(key)?.spare === true)
      expect(stateOf(visit).robbable).toBe(true)

      // The owner never steals from themselves; the visitor is put beside the plot (walking there is another test's).
      ownerRoom.send(FARM_MSG.steal, { u: cell.u, v: cell.v })
      const seats = matchMaker.getLocalRoomById(visit.roomId).state as unknown as RoomState
      Object.assign(seats.farmers.get(visit.sessionId)!, cell.stand)
      const steal = () => visit.send(FARM_MSG.steal, { u: cell.u, v: cell.v })

      doc.progress.level = 7
      steal()
      expect((await thiefHears.next()).refusal).toBe(THEFT_REFUSAL.ownerLevel)
      doc.progress.level = 8
      steal()
      expect((await thiefHears.next()).refusal).toBe(THEFT_REFUSAL.visitorLevel)
      visitingDoc.progress.level = 8
      // The transfer must recheck both levels even after the server started a bar.
      steal()
      expect((await heard.next()).event).toBe(THEFT_EVENT.started)
      expect(tellAway).not.toHaveBeenCalled()
      doc.repairs.casinha = 1
      expect((await thiefHears.next()).event).toBe(THEFT_EVENT.started)
      visitingDoc.progress.level = 7
      expect((await heard.next()).event).toBe(THEFT_EVENT.stopped)
      expect((await thiefHears.next()).event).toBe(THEFT_EVENT.stopped)
      expect((await thiefHears.next()).refusal).toBe(THEFT_REFUSAL.visitorLevel)
      expect(doc.tiles[key]!.crop!.stolen ?? 0).toBe(0)
      visitingDoc.progress.level = 8

      // A distant tap is not a capture. Only when the owner reaches the thief can they interrupt.
      steal()
      expect(await heard.next()).toMatchObject({
        event: THEFT_EVENT.started,
        name: 'Matilde',
        sessionId: visit.sessionId,
      })
      // Now a guard dog lives here: he barks, and the owner's phone may hear it.
      expect(tellAway.mock.calls).toEqual([[owner.id, PUSH_EVENT.dogBark, thief.id]])
      ownerRoom.send(FARM_MSG.catchThief, { sessionId: visit.sessionId })
      // Round trip on the owner socket proves the remote catch didn't win.
      const ticks = inbox<{ clientTime: number }>(ownerRoom, FARM_MSG.time)
      ownerRoom.send(FARM_MSG.time, { clientTime: 1 })
      expect(await ticks.next()).toMatchObject({ clientTime: 1 })
      expect(heard.count).toBe(0)
      Object.assign(seats.farmers.get(ownerRoom.sessionId)!, cell.stand)
      ownerRoom.send(FARM_MSG.catchThief, { sessionId: visit.sessionId })
      expect(await heard.next()).toMatchObject({ event: THEFT_EVENT.caught, name: 'Matilde' })
      expect((await thiefDocs.next()).doc.steal.caughtOn?.[doc.id]).toBeDefined()
      steal()
      expect((await thiefHears.next()).event).toBe(THEFT_EVENT.started)
      expect((await thiefHears.next()).event).toBe(THEFT_EVENT.caught)
      expect(await thiefHears.next()).toMatchObject({ event: THEFT_EVENT.refused, refusal: 'theft-caught' })
      // Simulate the next day for the remaining interaction checks.
      delete store.getPlayer(thief.id)!.steal.caughtOn

      // A walk that says "moving" a beat after it stopped breaks nothing; a step does.
      steal()
      expect((await heard.next()).event).toBe(THEFT_EVENT.started)
      visit.send(FARM_MSG.move, { ...cell.stand, facing: 'up', moving: true })
      await new Promise((r) => setTimeout(r, 100))
      expect(heard.count).toBe(0)
      visit.send(FARM_MSG.move, { x: cell.stand.x + 0.2, y: cell.stand.y, facing: 'right', moving: true })
      expect((await heard.next()).event).toBe(THEFT_EVENT.stopped)
      expect(doc.tiles[key]!.crop!.stolen ?? 0).toBe(0)

      // Standing still for the whole bar: the plot is empty, and the full harvest is reserved.
      visit.send(FARM_MSG.move, { x: cell.stand.x + 0.2, y: cell.stand.y, facing: 'right', moving: false })
      const startedAt = Date.now()
      steal()
      expect((await heard.next()).event).toBe(THEFT_EVENT.started)
      // Full care and the dice's 0: the stars the owner would have harvested.
      expect(await heard.next()).toMatchObject({
        event: THEFT_EVENT.done,
        itemId: 'rabanete',
        quality: 3,
        qty: sheet.units,
      })
      expect(Date.now() - startedAt).toBeGreaterThanOrEqual(3_000 - 50)
      expect(countOf(store.getPlayer(thief.id)!.inventory, 'rabanete', 3)).toBe(0)
      expect(store.getPlayer(thief.id)!.steal.visit?.last).toMatchObject({
        itemId: 'rabanete',
        quality: 3,
        qty: sheet.units,
      })
      expect((await thiefDocs.next()).doc.steal.takenToday.count).toBe(1)
      expect(doc.tiles[key]!.crop).toBeNull()
      // The owner was here: Danilo has nothing to tell.
      expect(doc.steal.robbed).toEqual([])
      await until(() => stateOf(visit).plots.get(key)?.spare === false)
      steal()
      // The thief heard every step of it too; then, alone, why not now.
      let told = await thiefHears.next()
      while (told.event !== THEFT_EVENT.refused) told = await thiefHears.next()
      expect(told.refusal).toBe(THEFT_REFUSAL.notRipe)
      ownerRoom.send(FARM_MSG.catchThief, { sessionId: visit.sessionId })
      expect(await heard.next()).toMatchObject({
        event: THEFT_EVENT.caught,
        recovered: 'bag',
        qty: sheet.units,
        itemId: 'rabanete',
        quality: 3,
      })
      expect(countOf(doc.inventory, 'rabanete', 3)).toBe(sheet.units)
      expect(store.getPlayer(thief.id)!.steal.visit?.last).toBeUndefined()

      // Away from the farm, wherever the owner is hears of the loss as it happens (#651).
      await ownerRoom.leave()
      await until(() => stateOf(visit).farmers.size === 1)
      delete store.getPlayer(thief.id)!.steal.caughtOn
      doc.tiles[key] = { tilled: true, wetUntil: now + DAY_MS, crop: { ...crop } }
      const sky = vi.spyOn(SkyFeed.prototype, 'theftScenes').mockReturnValue([THEFT_SCENE.fog])
      let lostWhenTold = 0
      const stopHearing = notices.connect(
        owner.id,
        () => {},
        () => (lostWhenTold = doc.steal.lostToday.count),
      )
      steal()
      let taken = await thiefHears.next()
      while (taken.event !== THEFT_EVENT.done) taken = await thiefHears.next()
      expect(lostWhenTold).toBe(2)
      expect(doc.steal.robbed).toMatchObject([{ name: 'Matilde', itemId: 'rabanete' }])
      expect(doc.steal.robbed[0]).toHaveProperty('scenes', expect.arrayContaining([THEFT_SCENE.fog]))
      sky.mockRestore()
      stopHearing()
      await visit.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'lets a visiting friend take the ripe fruit of a tree they stand by, and the tree stays without it',
    async () => {
      const owner = await newFarmer('Jacira', 'Pomar da Jacira')
      const thief = await newFarmer('Belmiro', 'Sítio do Belmiro')
      const cell = fieldCell()
      const doc = store.getPlayer(owner.id)!
      doc.progress.level = store.getPlayer(thief.id)!.progress.level = 30
      const tree = GROWN_WILD_FIRST_ID
      doc.wilds[tree] = {
        stage: 'laranjeira_adulta',
        hits: 0,
        regrowAt: Date.now() + clockShiftMs - HOUR_MS,
        at: { u: cell.u + 0.5, v: cell.v + 0.5 },
      }
      doc.wildGrowth.nextId = Math.max(doc.wildGrowth.nextId, tree + 1)
      const visit = await joinRoom(thief.cookie, 'pomar da jacira')
      const heard = inbox<TheftNotice>(visit, FARM_MSG.theft)
      const shown = () => stateOf(visit).wilds?.get(String(tree))?.stage
      await until(() => shown() === 'laranjeira')
      const seat = (matchMaker.getLocalRoomById(visit.roomId).state as unknown as RoomState).farmers.get(
        visit.sessionId,
      )!
      Object.assign(seat, { x: cell.stand.x + 6, y: cell.stand.y })
      visit.send(FARM_MSG.steal, { tree })
      expect((await heard.next()).refusal).toBe(PLACE_REFUSAL.tooFar)
      Object.assign(seat, cell.stand)
      visit.send(FARM_MSG.steal, { tree })
      expect(await heard.next()).toMatchObject({ event: THEFT_EVENT.started, u: cell.u, v: cell.v })
      expect(await heard.next()).toMatchObject({ event: THEFT_EVENT.done, itemId: 'fruta-laranja' })
      await until(() => shown() !== 'laranjeira')
      expect(shown()).toBeTruthy()
      expect(doc.steal.lostToday.count).toBe(1)
      expect(store.getPlayer(thief.id)!.steal.visit?.last).toMatchObject({ itemId: 'fruta-laranja' })
      visit.send(FARM_MSG.steal, { tree })
      expect((await heard.next()).refusal).toBe(THEFT_REFUSAL.notRipe)
      await visit.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'lets a visiting friend throw good luck powder on a growing plant, for everyone there to see (#359)',
    async () => {
      const owner = await newFarmer('Noêmia', 'Sítio da Noêmia')
      const friend = await newFarmer('Tomé', 'Sítio do Tomé')
      const cell = fieldCell()
      const key = tileKey(cell.u, cell.v)
      const doc = store.getPlayer(owner.id)!
      doc.garden = { cols: 5, rows: 4 }
      const now = Date.now() + clockShiftMs
      const crop = { cropId: 'rabanete', plantedAt: now, grownMs: 0, wetMs: 0, checkedAt: now }
      doc.tiles[key] = { tilled: true, wetUntil: now + DAY_MS, crop }

      const home = await joinRoom(owner.cookie)
      const applied = inbox<AppliedCommand>(home, FARM_MSG.applied)
      const seen = inbox<{ action: string }>(home, FARM_MSG.deed)
      const noticed = vi.fn()
      home.onMessage(SOCIAL_MSG.luckThrown, noticed)
      const visit = await joinRoom(friend.cookie, 'sitio da noemia')
      const friendDocs = inbox<DocMessage>(visit, FARM_MSG.doc)
      const refused = inbox<LuckRefused>(visit, FARM_MSG.luckRefused)
      await friendDocs.next()
      await until(() => stateOf(visit).plots?.get(key)?.lucky === false)

      const throwIt = () => visit.send(FARM_MSG.throwLuck, { u: cell.u, v: cell.v })
      throwIt()
      expect((await refused.next()).refusal).toBe(PLACE_REFUSAL.tooFar)
      const seats = matchMaker.getLocalRoomById(visit.roomId).state as unknown as RoomState
      Object.assign(seats.farmers.get(visit.sessionId)!, cell.stand)
      throwIt()
      const thrown = (await friendDocs.next()).doc
      expect(thrown.luck.thrown[owner.id]?.count).toBe(1)
      expect(thrown.reputation).toBe(REPUTATION_POINTS.luck)
      expect((await seen.next()).action).toBe(CELL_DEED.wishLuck)
      let told = await applied.next()
      while (told.command.type !== FARM_COMMAND.blessed) told = await applied.next()
      await until(() => stateOf(visit).plots.get(key)?.lucky === true && stateOf(visit).luckReceived === 1)
      throwIt()
      expect((await refused.next()).refusal).toBe(LUCK_REFUSAL.alreadyLucky)

      // The owner cannot throw it on their own plants.
      delete doc.tiles[key]!.crop!.lucky
      home.send(FARM_MSG.throwLuck, { u: cell.u, v: cell.v })
      throwIt()
      expect((await friendDocs.next()).doc.luck.thrown[owner.id]?.count).toBe(2)
      expect(doc.luck.received.count).toBe(2)
      expect(doc.luck.whileAway).toEqual([])

      // Inside the house there is no notice: Danilo's note keeps it for when they step out.
      const ownerSeat = seats.farmers.get(home.sessionId)!
      Object.assign(ownerSeat, { area: INTERIOR_MAP.house })
      delete doc.tiles[key]!.crop!.lucky
      throwIt()
      await friendDocs.next()
      expect(doc.luck.whileAway).toMatchObject([{ name: 'Tomé', qty: 1 }])
      // Out on the farm it was told by a notice, once for both plants.
      expect(noticed.mock.calls).toEqual([[{ name: 'Tomé' }]])
      Object.assign(ownerSeat, { area: MAP_ID.farm })
      doc.luck.whileAway = []

      // With the owner away, Danilo's note keeps who it was.
      await home.leave()
      await until(() => stateOf(visit).farmers.size === 1)
      const throwAgain = async () => {
        delete doc.tiles[key]!.crop!.lucky
        delete store.getPlayer(friend.id)!.luck.thrown[owner.id]
        throwIt()
        await friendDocs.next()
      }
      tellAway.mockClear()
      // Playing on another map, the phone stays quiet.
      const stopPlaying = notices.connect(owner.id, vi.fn())
      await throwAgain()
      stopPlaying()
      expect(doc.luck.whileAway).toMatchObject([{ name: 'Tomé', qty: 1 }])
      expect(tellAway).not.toHaveBeenCalled()

      // Out of the game it rings once in a visit, however many plants.
      await throwAgain()
      await throwAgain()
      const words = expect.objectContaining({ body: 'Tomé jogou pozinho de boa sorte na sua horta!' })
      expect(tellAway.mock.calls).toEqual([[owner.id, PUSH_EVENT.luck, '', words]])
      await visit.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'grows, harvests, ships and pays only as the server clock passes (no client can move it)',
    async () => {
      const owner = await newFarmer('Colhe', 'Sítio da Colheita')
      const cell = fieldCell()
      const doc = store.getPlayer(owner.id)!
      doc.garden = { cols: 5, rows: 4 }
      doc.location = { mapId: 'farm', ...cell.stand }
      const join = async () => {
        const room = await joinRoom(owner.cookie)
        const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
        const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
        await inbox<DocMessage>(room, FARM_MSG.doc).next()
        await applied.next() // the joining tick
        return { room, applied, refused }
      }
      try {
        let { room, applied, refused } = await join()
        const sends: PlayerCommand[] = [
          { type: 'till', u: cell.u, v: cell.v },
          { type: 'plant', u: cell.u, v: cell.v, seedId: 'semente-rabanete' },
          { type: 'water', u: cell.u, v: cell.v },
        ]
        sends.forEach((command, i) => room.send(FARM_MSG.command, { seq: i + 1, command }))
        for (let i = 0; i < sends.length; i++) await applied.next()

        const harvest = { type: 'harvest', u: cell.u, v: cell.v }
        room.send(FARM_MSG.command, { seq: 4, command: harvest })
        expect((await refused.next()).refusal).toBe('not-ripe')

        // The server's clock moves on (the client has no say): the watered crop ripens.
        const rabanete = cropById('rabanete')!
        const tile = () => doc.tiles[tileKey(cell.u, cell.v)]!
        const ripe = () => plotViewOf(tile(), Date.now() + clockShiftMs, farmGrowth(doc)).stage
        for (let i = 0; i < 20 && ripe() !== rabanete.stages.at(-1); i++) clockShiftMs += rabanete.growMs / 2
        expect(ripe()).toBe(rabanete.stages.at(-1))
        room.send(FARM_MSG.command, { seq: 5, command: harvest })
        await applied.next()
        const crop = doc.inventory.find((stack) => stack.itemId === 'rabanete')!
        expect(crop.qty).toBeGreaterThan(0)

        // Standing by the shipping box, the harvest goes in; the next Brasília midnight pays it.
        await room.leave()
        // The room keeps where the farmer stood when they leave; place them by the box after that.
        await new Promise((r) => setTimeout(r, 200))
        const box = world.map.pieces.find((piece) => piece.piece === FARM_PIECE.shippingBox)!
        doc.location = { mapId: 'farm', x: box.position.x, y: box.position.y }
        ;({ room, applied, refused } = await join())
        room.send(FARM_MSG.command, {
          seq: 1,
          command: { type: 'ship', itemId: 'rabanete', qty: crop.qty, quality: crop.quality },
        })
        await applied.next()
        expect(doc.shipping.items.length).toBeGreaterThan(0)
        const reis = doc.wallet.reis
        await room.leave()

        // Away at midnight: the box is paid on the next entry and Danilo's note waits until it is read.
        clockShiftMs += DAY_MS
        ;({ room, applied } = await join())
        expect(doc.shipping.items).toEqual([])
        expect(doc.wallet.reis).toBeGreaterThan(reis)
        expect(doc.shipping.lastPayout).toMatchObject({ reis: doc.wallet.reis - reis, seen: false })
        room.send(FARM_MSG.command, { seq: 1, command: { type: 'readNote' } })
        await applied.next()
        expect(doc.shipping.lastPayout?.seen).toBe(true)
        await room.leave()
      } finally {
        clockShiftMs = 0
      }
    },
    TIMEOUT_MS,
  )

  it(
    'feeds a hen and a cow for 7 nights in a row and gives a Perfeito egg and Perfeito milk on the 7th (#228, #241)',
    async () => {
      const owner = await newFarmer('Galinheiro', 'Sítio do Galinheiro')
      const doc = store.getPlayer(owner.id)!
      doc.coop = { size: 4, hens: [newHen(0)], silo: { built: false, portions: 0 } }
      doc.barn = { size: 4, animals: [newBarnAnimal(0, 'vaca', 0)] }
      const refusals: string[] = []
      const until = async (done: () => boolean) => {
        while (!done()) await new Promise((r) => setTimeout(r, 25))
      }
      const join = async () => {
        const room = await joinRoom(owner.cookie)
        room.onMessage(FARM_MSG.refused, (message: RefusedMessage) => refusals.push(message.refusal))
        room.onMessage(FARM_MSG.applied, () => undefined)
        await inbox<DocMessage>(room, FARM_MSG.doc).next()
        return room
      }
      try {
        let room = await join()
        // This test advances seven days. Set the seat next to each animal, leaving the actual door walk to the coop test.
        const visitCoop = (inside: boolean) => {
          const state = matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
          Object.assign(state.farmers.get(room.sessionId)!, {
            area: inside ? INTERIOR_MAP.coop : INTERIOR_MAP.barn,
            x: inside ? 1.5 : 2.5,
            y: inside ? 1.5 : 4.5,
          })
        }
        // Command numbers start again at 1 in every seat.
        let seq = 0
        for (let night = 1; night <= 7; night++) {
          addItem(doc.inventory, 'racao', 2)
          visitCoop(true)
          room.send(FARM_MSG.command, { seq: ++seq, command: { type: 'alimentar', target: { coop: 0 } } })
          await until(() => !!doc.coop.hens[0]!.slot || refusals.length > 0)
          visitCoop(false)
          room.send(FARM_MSG.command, { seq: ++seq, command: { type: 'alimentar', target: { barn: 0 } } })
          await until(() => doc.barn.animals[0]!.slot === 1 || refusals.length > 0)
          expect(refusals).toEqual([])
          await room.leave()
          await new Promise((r) => setTimeout(r, 200))
          clockShiftMs += DAY_MS // the night meal runs when the owner next joins
          room = await join()
          seq = 0
          // A full nest or unmilked milk blocks the next, so both are taken every morning.
          expect(doc.coop.hens[0]!.streak).toBe(night)
          expect(doc.barn.animals[0]!.streak).toBe(night)
          if (night < 7) {
            visitCoop(true)
            room.send(FARM_MSG.command, { seq: ++seq, command: { type: 'pegarOvo', hen: 0 } })
            await until(() => doc.coop.hens[0]!.nest === null || refusals.length > 0)
            expect(refusals).toEqual([])
            visitCoop(false)
            room.send(FARM_MSG.command, { seq: ++seq, command: { type: 'ordenhar', animal: 0 } })
            await until(() => doc.coop.hens[0]!.nest === null && doc.barn.animals[0]!.milk === null)
          }
        }
        expect(doc.coop.hens[0]).toMatchObject({ streak: 7, nest: 3 })
        expect(doc.barn.animals[0]).toMatchObject({ streak: 7, milk: 3 })
        visitCoop(false)
        // Visitors see the same barn.
        await until(() => room.state.barnAnimals?.[0]?.milk === 3)
        expect(room.state.barnAnimals[0]).toMatchObject({ kind: 'vaca', stall: 0, fed: false })
        room.send(FARM_MSG.command, { seq: ++seq, command: { type: 'ordenhar', animal: 0 } })
        await until(() => doc.barn.animals[0]!.milk === null)
        expect(countOf(doc.inventory, 'leite-vaca', 3)).toBe(1)
        visitCoop(true)
        room.send(FARM_MSG.command, { seq: ++seq, command: { type: 'pegarOvo', hen: 0 } })
        await until(() => doc.coop.hens[0]!.nest === null)
        expect(countOf(doc.inventory, 'ovo', 3)).toBe(1)
        await room.leave()
      } finally {
        clockShiftMs = 0
      }
    },
    TIMEOUT_MS,
  )

  it(
    'waters an offline garden at 05:00 once and keeps the original fill at 06:00 (#277)',
    async () => {
      const owner = await newFarmer('Orvalho', 'Sitio Bica')
      const doc = store.getPlayer(owner.id)!
      const before = clockShiftMs
      const { u0, v0 } = gardenBounds(world.fieldOrigin!, doc.garden)
      const key = tileKey(u0, v0)
      doc.tiles[key] = { tilled: true, wetUntil: 0, crop: null }
      doc.repairs.bica = 1
      try {
        clockShiftMs = untilBrazilHour(5) + 30_000
        const dawn = bicaMorning(Date.now() + clockShiftMs)
        const room = await joinRoom(owner.cookie)
        const pulses = inbox(room, FARM_MSG.bica)
        const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
        await inbox<DocMessage>(room, FARM_MSG.doc).next()
        expect(doc.tiles[key]?.filledAt).toBe(dawn)
        expect(doc.tiles[key]?.wetUntil).toBe(dawn + WET_FLOOR_MS)
        clockShiftMs += HOUR_MS
        doc.tiles[key]!.wetUntil = 0
        room.send(FARM_MSG.command, { seq: 1, command: { type: 'readNote' } })
        while ((await applied.next()).seq !== 1) {
          /* skip server ticks */
        }
        expect(doc.tiles[key]?.wetUntil).toBe(0)
        expect(doc.bicaWateredAt).toBe(dawn)
        expect(pulses.count).toBe(0)
        clockShiftMs = untilBrazilHour(5)
        room.send(FARM_MSG.command, { seq: 2, command: { type: 'readNote' } })
        await until(() => pulses.count === 1)
        expect(await pulses.next()).toMatchObject({ at: dawn + DAY_MS })
        expect(doc.tiles[key]?.filledAt).toBe(dawn + DAY_MS)
        await room.leave()
      } finally {
        clockShiftMs = before
      }
    },
    TIMEOUT_MS,
  )

  it(
    'shows the ovenbird nest on the gate to everyone there as soon as the bird builds it',
    async () => {
      const owner = await newFarmer('Barreiro', 'Sítio do Barro')
      const doc = store.getPlayer(owner.id)!
      const room = await joinRoom(owner.cookie)
      room.onMessage(FARM_MSG.applied, () => {})
      await inbox<DocMessage>(room, FARM_MSG.doc).next()
      const hour = epochHourOf(Date.now() + clockShiftMs)
      doc.soilHour = hour
      // So many wet dawns that no dice can miss them all.
      const hours = Array(1000).fill({ rain: false, dew: false, stretch: 0, wetDawn: true })
      const weather = vi.spyOn(SoilFeed.prototype, 'weather')
      weather.mockImplementation((asked) =>
        asked === doc && doc.soilHour === hour ? { fromHour: hour, hours } : undefined,
      )
      try {
        room.send(FARM_MSG.command, { seq: 1, command: { type: 'readNote' } })
        await until(() => parseFarmLayout(stateOf(room).layout).placed.some(({ frame }) => frame === RARE_ID.nest))
        expect(doc.layout.placed).toMatchObject([{ frame: RARE_ID.nest, map: MAP_ID.farm }])
      } finally {
        weather.mockRestore()
        await room.leave()
      }
    },
    TIMEOUT_MS,
  )

  it(
    'keeps the midnight pickup for Danilo when the hourly soil tick runs first (#539)',
    async () => {
      const owner = await newFarmer('Garoa', 'Sítio do Orvalho')
      const doc = store.getPlayer(owner.id)!
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(23)
      const room = await joinRoom(owner.cookie)
      const said = inbox<DaniloSaidMessage>(room, FARM_MSG.danilo)
      room.onMessage(FARM_MSG.applied, () => {})
      await inbox<DocMessage>(room, FARM_MSG.doc).next()
      const weather = vi.spyOn(SoilFeed.prototype, 'weather')
      try {
        const now = Date.now() + clockShiftMs
        addItem(doc.inventory, 'rabanete', 3, 0)
        expect(shipItem(doc, 'rabanete', 3, 0, now)).toBeNull()
        queueLetter(doc, 'cedinho', UNLOCK.galinheiro, now)
        const value = shippingValue(doc)
        const balance = doc.wallet.reis
        clockShiftMs += HOUR_MS
        // A normal command settles the newly arrived weather before the minute timer fires.
        const hour = epochHourOf(now)
        doc.soilHour = hour
        // Answers for this farm alone: rooms of earlier tests still hold their seats and settle their soil by timer.
        weather.mockImplementation((asked) =>
          asked === doc && doc.soilHour === hour
            ? { fromHour: hour, hours: [{ rain: false, dew: false, stretch: 0 }] }
            : undefined,
        )
        room.send(FARM_MSG.command, { seq: 1, command: { type: 'readNote' } })
        await until(() => doc.soilHour > hour)
        expect(doc.shipping.items).toHaveLength(1)
        expect(doc.mailbox).toHaveLength(0)
        expect(doc.wallet.reis).toBe(balance)
        expect((await said.next()).line).toBe('greet')
        expect(await said.next()).toMatchObject({ line: 'paid', reis: value })
        expect(doc.shipping.items).toHaveLength(0)
        expect(doc.shipping.lastPayout).toMatchObject({ seen: false, paidInPerson: true, reis: value })
        expect(unreadPayoutReis(doc)).toBe(0)
        expect(doc.mailbox).toHaveLength(0)
        clockShiftMs += MINUTE_MS
        expect((await said.next()).line).toBe('letters')
        expect(doc.mailbox).toHaveLength(1)
        expect(doc.wallet.reis).toBe(balance + value)
        expect(said.count).toBe(0)
        expect(doc.shipping.lastPayout?.seen).toBe(false)
        room.send(FARM_MSG.command, { seq: 2, command: { type: 'readNote' } })
        await until(() => doc.shipping.lastPayout?.seen === true)
        expect(unreadPayoutReis(doc)).toBe(0)
        expect(doc.wallet.reis).toBe(balance + value)
      } finally {
        weather.mockRestore()
        clockShiftMs = before
        await room.leave()
      }
    },
    TIMEOUT_MS,
  )

  it(
    'brings a letter queued at 23:00 to the mailbox on the midnight round, read only standing by it (#289)',
    async () => {
      const owner = await newFarmer('Carteiro', 'Sítio da Carta')
      const doc = store.getPlayer(owner.id)!
      const mailbox = world.map.pieces.find((piece) => piece.piece === FARM_PIECE.mailbox)!
      const join = async () => {
        const room = await joinRoom(owner.cookie)
        const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
        const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
        await inbox<DocMessage>(room, FARM_MSG.doc).next()
        return { room, applied, refused }
      }
      try {
        clockShiftMs = untilBrazilHour(23)
        queueLetter(doc, 'cedinho', UNLOCK.galinheiro, Date.now() + clockShiftMs)
        let { room } = await join()
        expect(doc.mailbox).toEqual([])
        await room.leave()
        await new Promise((r) => setTimeout(r, 200))

        // Away at midnight: the round still came by, so the letter waits in the mailbox on the next entry.
        clockShiftMs += 2 * HOUR_MS
        doc.location = { mapId: 'farm', x: mailbox.position.x + 1, y: mailbox.position.y + 1 }
        const second = await join()
        room = second.room
        const applied = second.applied
        expect(doc.mailbox).toEqual([
          expect.objectContaining({ from: 'cedinho', unlocks: ['galinheiro'], readAt: null }),
        ])
        expect(doc.pendingLetters).toEqual([])
        const id = doc.mailbox[0]!.id
        room.send(FARM_MSG.command, { seq: 1, command: { type: 'readLetter', id } })
        while (doc.mailbox.length) await applied.next()
        await room.leave()
        await new Promise((r) => setTimeout(r, 200))

        // Far from the mailbox, a letter is not opened.
        expect((await store.readMail(doc.id)).entries[0]?.id).toBe(id)
        doc.location = { mapId: 'farm', x: mailbox.position.x + 8, y: mailbox.position.y + 8 }
        const third = await join()
        room = third.room
        room.send(FARM_MSG.command, { seq: 1, command: { type: 'readLetter', id } })
        expect((await third.refused.next()).refusal).toBe('too-far')
        await room.leave()
      } finally {
        clockShiftMs = 0
      }
    },
    TIMEOUT_MS,
  )

  it(
    'sells seeds only by the seed crate, by day and by night, with the seeds of the day drawn at midnight',
    async () => {
      const owner = await newFarmer('Caixote', 'Sítio do Caixote')
      const doc = store.getPlayer(owner.id)!
      doc.progress.level = 7
      doc.wallet.reis = 10_000
      const crate = world.map.pieces.find((piece) => piece.piece === FARM_PIECE.seedCrate)!
      const join = async () => {
        const room = await joinRoom(owner.cookie)
        const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
        const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
        await inbox<DocMessage>(room, FARM_MSG.doc).next()
        await applied.next() // the joining tick draws today's seeds
        return { room, applied, refused }
      }
      const buy = (seq: number, seedId: string, qty: number) => ({ seq, command: { type: 'buySeed', seedId, qty } })
      try {
        let { room, applied, refused } = await join()
        const drawn = Object.entries(doc.seedCrate.stock)
        expect(drawn).toContainEqual(['semente-cenoura', 20])
        expect(drawn.every(([, left]) => left === 20)).toBe(true)
        // Away from the crate (the farmer starts in the yard): nothing is sold.
        room.send(FARM_MSG.command, buy(1, 'semente-rabanete', 1))
        expect((await refused.next()).refusal).toBe('too-far')
        await room.leave()
        await new Promise((r) => setTimeout(r, 200))

        // By the crate, at 02:00 Brasília: the basic seeds and the seed of the day, the latter only while it lasts.
        clockShiftMs = untilBrazilHour(2)
        doc.location = { mapId: 'farm', x: crate.position.x - 1, y: crate.position.y }
        ;({ room, applied, refused } = await join())
        room.send(FARM_MSG.command, buy(1, 'semente-rabanete', 30))
        room.send(FARM_MSG.command, buy(2, 'semente-cenoura', 15))
        await applied.next()
        await applied.next()
        room.send(FARM_MSG.command, buy(3, 'semente-cenoura', 10))
        expect((await refused.next()).refusal).toBe('sold-out')
        expect(doc.seedCrate.stock['semente-cenoura']).toBe(5)
        await room.leave()

        // The next day, a full crate.
        clockShiftMs += DAY_MS
        ;({ room } = await join())
        expect(doc.seedCrate.stock['semente-cenoura']).toBe(20)
        await room.leave()
      } finally {
        clockShiftMs = 0
      }
    },
    TIMEOUT_MS,
  )

  it(
    'keeps a dropped seat: the owner reconnects on it, gets the doc again and sends only what the server missed',
    async () => {
      const owner = await newFarmer('Volta', 'Sítio da Volta')
      const cell = fieldCell()
      const doc = store.getPlayer(owner.id)!
      doc.garden = { cols: 5, rows: 4 }
      doc.location = { mapId: 'farm', ...cell.stand }
      const visitor = await newFarmer('Olha', 'Sítio da Olha')

      const room = await joinRoom(owner.cookie)
      // As the game client does (net/joinFarmRoom): nothing is queued while away, and any uptime may reconnect.
      room.reconnection.maxEnqueuedMessages = 0
      room.reconnection.minUptime = 0
      const docs = inbox<DocMessage>(room, FARM_MSG.doc)
      const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
      const first = await docs.next()
      expect(first.answeredSeq).toBe(0)
      await applied.next() // the joining tick
      const watcher = await joinRoom(visitor.cookie, 'sitio da volta')
      await until(() => stateOf(watcher).farmers?.has(room.sessionId) === true)

      const predicted = new PredictedFarm(first.doc, world.newGround(), Date.now(), undefined, world.fieldOrigin)
      const send = (command: PlayerCommand) => {
        const { seq } = predicted.run(command, Date.now())
        room.send(FARM_MSG.command, { seq, command })
      }
      send({ type: 'till', u: cell.u, v: cell.v })
      predicted.confirm(await applied.next())

      // The connection drops; a command sent meanwhile never reaches the server.
      const reconnected = new Promise<void>((resolve) => room.onReconnect.once(resolve))
      void room.leave(false)
      await until(() => room.reconnection.isReconnecting)
      send({ type: 'water', u: cell.u, v: cell.v })
      expect(stateOf(watcher).farmers.has(room.sessionId)).toBe(true) // the seat waits
      await reconnected

      // Same seat; the doc comes again with what the server took, and the rest goes again (a repeat is ignored).
      const again = await docs.next()
      expect(again.answeredSeq).toBe(1)
      predicted.reset(again.doc, world.newGround(), Date.now(), again.answeredSeq)
      expect(predicted.unanswered.map((p) => p.command.type)).toEqual(['water'])
      room.send(FARM_MSG.command, { seq: 1, command: { type: 'till', u: cell.u, v: cell.v } })
      for (const { seq, command } of predicted.unanswered) room.send(FARM_MSG.command, { seq, command })
      let answer = await applied.next()
      while (answer.seq === undefined) answer = await applied.next() // ticks
      predicted.confirm(answer)
      expect(answer.seq).toBe(2)
      expect(predicted.pendingCount).toBe(0)
      expect(predicted.state.doc).toEqual(store.getPlayer(owner.id))
      expect(doc.tiles[tileKey(cell.u, cell.v)]!.wetUntil).toBeGreaterThan(Date.now())
      expect(stateOf(watcher).farmers.size).toBe(2)

      await watcher.leave()
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it.each(['campo', 'serra', 'mata', 'rio'] as const)(
    'selects the host farm for owners and visitors in %s',
    async (biome) => {
      const owner = await newFarmer('Dona' + biome, 'Sitio ' + biome)
      const guest = await newFarmer('Amigo' + biome, 'Quintal ' + biome)
      store.getPlayer(owner.id)!.farm.biome = biome
      store.getPlayer(guest.id)!.farm.biome = biome === 'campo' ? 'rio' : 'campo'
      const host = await post(FARM_ROOM_JOIN_PATH, owner.cookie, {})
      const visit = await post(FARM_ROOM_JOIN_PATH, guest.cookie, { visit: 'Sitio ' + biome })
      expect(((await host.json()) as FarmSeatReply).farmMap).toBe(worlds.of(biome).file)
      expect(((await visit.json()) as FarmSeatReply).farmMap).toBe(worlds.of(biome).file)
    },
  )

  it(
    'fishes at the farm water: the server rolls the bite and replays the fight from the taps',
    async () => {
      const owner = await newFarmer('Pescador', 'Sítio do Pescador')
      const doc = store.getPlayer(owner.id)!
      doc.farm.biome = 'rio'
      const bank = bankOf(worlds.of('rio').map)
      doc.location = { mapId: 'farm', x: bank.x, y: bank.y }
      const seat = (await (await post(FARM_ROOM_JOIN_PATH, owner.cookie, {})).json()) as FarmSeatReply
      expect(seat.farmMap).toBe(FARM_MAP_FILE.river)
      const room = await joinRoom(owner.cookie)
      const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
      const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
      await inbox<DocMessage>(room, FARM_MSG.doc).next()
      await applied.next() // the joining tick
      try {
        // The rain over the water is the server's to say (#305): a player's word for it is dropped.
        room.send(FARM_MSG.command, { seq: 1, command: { type: 'cast', rain: true } })
        const cast = await applied.next()
        expect(cast.command).toEqual({ type: 'cast', rain: false })
        expect(cast.rolls).toHaveLength(6)
        expect(doc.fishing.cast?.qualityRoll).toBe(cast.rolls[4])
        const line = doc.fishing.cast!
        const fish = fishOf(line.fishId)!
        const taps = perfectTaps(fish, line.seed, rodOfDoc(doc))
        const reel = { type: 'reel', hookMs: 200, taps }

        // Reported before the fight could have ended on the server clock: refused, the line stays.
        room.send(FARM_MSG.command, { seq: 2, command: reel })
        expect((await refused.next()).refusal).toBe('too-soon')
        expect(doc.fishing.cast).toEqual(line)

        clockShiftMs += line.biteAt - Date.now() + 200 + replayFight(fish, line.seed, taps, rodOfDoc(doc)).endMs
        room.send(FARM_MSG.command, { seq: 3, command: reel })
        await applied.next()
        expect(doc.fishing.cast).toBeNull()
        expect(doc.inventory.some((stack) => stack.itemId === `peixe-${fish.id}`)).toBe(true)
        expect(doc.fishing.album[fish.id]?.caught).toBe(1)
      } finally {
        clockShiftMs = 0
        await room.leave()
      }
    },
    TIMEOUT_MS,
  )

  it(
    "lets a visitor fish a friend's water on their own doc, and nothing else (#405)",
    async () => {
      const owner = await newFarmer('Ribeirinha', 'Sítio da Ribeirinha')
      const visitor = await newFarmer('Anzol', 'Sítio do Anzol')
      const ownerDoc = store.getPlayer(owner.id)!
      ownerDoc.farm.biome = 'rio'
      const visitorDoc = store.getPlayer(visitor.id)!
      // No water at home: the fish can only come from the friend's river.
      visitorDoc.farm.biome = 'campo'
      const river = worlds.of('rio')
      const ownerRoom = await joinRoom(owner.cookie)
      const visit = await joinRoom(visitor.cookie, 'sitio da ribeirinha')
      const applied = inbox<AppliedCommand>(visit, FARM_MSG.applied)
      const refused = inbox<RefusedMessage>(visit, FARM_MSG.refused)
      const times = inbox<TimeReply>(visit, FARM_MSG.time)
      await inbox<DocMessage>(visit, FARM_MSG.doc).next()
      const seats = matchMaker.getLocalRoomById(visit.roomId).state as unknown as RoomState
      await until(() => seats.farmers.size === 2)
      const before = JSON.stringify(ownerDoc)
      try {
        // Clearing the friend's farm is not a visitor's: refused, nothing changes.
        for (const frame of [WILD_FRAME.weeds, forageFrame(FORAGE.rio)]) {
          const find = [...river.wilds.all()].find((spot) => spot.frame === frame)!
          Object.assign(seats.farmers.get(visit.sessionId)!, standBeside(river.map, find.position))
          visit.send(FARM_MSG.command, { seq: 1, command: { type: 'cut', pieceId: find.id } })
          expect((await refused.next()).refusal).toBe(MALFORMED_COMMAND_REFUSAL)
        }

        Object.assign(seats.farmers.get(visit.sessionId)!, bankOf(river.map))
        const energy = visitorDoc.energy.current
        visit.send(FARM_MSG.command, { seq: 1, command: { type: 'cast' } })
        await applied.next()
        const line = visitorDoc.fishing.cast!
        // The owner sees the line, and the fish on the hook once it bites, never before.
        const castSeen = () => readCastView(stateOf(ownerRoom).farmers.get(visit.sessionId)?.cast ?? '')
        await until(() => castSeen() !== undefined)
        clockShiftMs += line.biteAt - (Date.now() + clockShiftMs) - REEL_EARLY_SLACK_MS - 1000
        visit.send(FARM_MSG.hooked)
        visit.send(FARM_MSG.time, { clientTime: 0 })
        await times.next()
        clockShiftMs += line.biteAt - (Date.now() + clockShiftMs) + 200
        expect(readCastView(seats.farmers.get(visit.sessionId)!.cast)!.hooked).toBe(false)
        visit.send(FARM_MSG.hooked)
        await until(() => castSeen()?.hooked === true)
        expect(line.spot).toBe('rio')
        expect(visitorDoc.energy.current).toBeLessThan(energy)
        const fish = fishOf(line.fishId)!
        const taps = perfectTaps(fish, line.seed, rodOfDoc(visitorDoc))
        clockShiftMs += replayFight(fish, line.seed, taps, rodOfDoc(visitorDoc)).endMs
        visit.send(FARM_MSG.command, { seq: 2, command: { type: 'reel', hookMs: 200, taps } })
        await applied.next()
        expect(visitorDoc.fishing.album[fish.id]?.caught).toBe(1)
        expect(visitorDoc.inventory.some((stack) => stack.itemId === `peixe-${fish.id}`)).toBe(true)
        // Another cast, and a step takes that line out of the water.
        visit.send(FARM_MSG.command, { seq: 3, command: { type: 'cast' } })
        await applied.next()
        await until(() => castSeen() !== undefined)
        const { x, y } = seats.farmers.get(visit.sessionId)!
        visit.send(FARM_MSG.move, { x, y, facing: 'down', moving: true })
        await until(() => castSeen() === undefined)
        // The friend gets nothing and loses nothing.
        expect(JSON.stringify(ownerDoc)).toBe(before)
      } finally {
        clockShiftMs = 0
        await visit.leave()
        await ownerRoom.leave()
      }
    },
    TIMEOUT_MS,
  )

  it(
    'ends the older owner seat when the farm opens elsewhere, without reconnecting it',
    async () => {
      const owner = await newFarmer('Duas', 'Sítio das Duas')
      const older = await joinRoom(owner.cookie)
      older.reconnection.minUptime = 0
      const closed = new Promise<number>((resolve) => older.onLeave.once(resolve))
      const newer = await joinRoom(owner.cookie)
      expect(await closed).toBe(FARM_CLOSE.replaced)
      await until(() => stateOf(newer).farmers?.size === 1)
      expect([...stateOf(newer).farmers.keys()]).toEqual([newer.sessionId])
      await newer.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'answers only the seat that sent a command, and nothing to a replaced seat',
    async () => {
      const owner = await newFarmer('Aparelho', 'Sítio do Aparelho')
      const doc = store.getPlayer(owner.id)!
      const farm = worlds.of(doc.farm.biome)
      const weeds = [...farm.wilds.all()].find((spot) => spot.frame === WILD_FRAME.weeds)!
      doc.location = { mapId: 'farm', ...standBeside(farm.map, weeds.position) }

      const older = await joinRoom(owner.cookie)
      older.reconnection.minUptime = 0
      const closed = new Promise<number>((resolve) => older.onLeave.once(resolve))
      const newer = await joinRoom(owner.cookie)
      expect(await closed).toBe(FARM_CLOSE.replaced)
      await until(() => stateOf(newer).farmers?.has(newer.sessionId) === true)
      const toOlder = inbox<AppliedCommand>(older, FARM_MSG.applied)
      const toNewer = inbox<AppliedCommand>(newer, FARM_MSG.applied)

      newer.send(FARM_MSG.command, { seq: 1, command: { type: 'cut', pieceId: weeds.id } })
      const answer = await toNewer.next()
      expect(answer.seq).toBe(1)
      // A seat that was replaced is not run and not answered, even if it still sends.
      older.send(FARM_MSG.command, { seq: 1, command: { type: 'cut', pieceId: weeds.id } })
      await newer.leave()
      expect(toOlder.count).toBe(0)
    },
    TIMEOUT_MS,
  )

  it('answers 426 to a client built for another protocol version, on both rooms, and seats the right one', async () => {
    const farmer = await newFarmer('Antiga', 'Sítio Antigo')
    const withVersion = (path: string, version: string) =>
      fetch(`${url}${path}`, {
        method: 'POST',
        headers: {
          origin: CLIENT_ORIGIN,
          'content-type': 'application/json',
          cookie: farmer.cookie,
          [PROTOCOL_HEADER]: version,
        },
        body: '{}',
      })
    for (const path of [FARM_ROOM_JOIN_PATH, VILLAGE_ROOM_JOIN_PATH]) {
      const old = await withVersion(path, String(PROTOCOL_VERSION - 1))
      expect(old.status).toBe(426)
      expect(await old.json()).toEqual({ error: 'versao-antiga' })
    }
    const current = await withVersion(FARM_ROOM_JOIN_PATH, String(PROTOCOL_VERSION))
    expect(current.status).toBe(200)
    expect(await current.json()).toHaveProperty('seat')
  })

  it(
    'takes only a gapless seq: after a gap it sends the doc again and runs nothing, then resumes in order',
    async () => {
      const owner = await newFarmer('Buraco', 'Sítio do Buraco')
      const doc = store.getPlayer(owner.id)!
      const farm = worlds.of(doc.farm.biome)
      const weeds = [...farm.wilds.all()].find((spot) => spot.frame === WILD_FRAME.weeds)!
      doc.location = { mapId: 'farm', ...standBeside(farm.map, weeds.position) }

      const room = await joinRoom(owner.cookie)
      const docs = inbox<DocMessage>(room, FARM_MSG.doc)
      const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
      await docs.next() // the joining doc
      await applied.next() // the joining tick

      room.send(FARM_MSG.command, { seq: 2, command: { type: 'cut', pieceId: weeds.id } })
      const again = await docs.next()
      expect(again.answeredSeq).toBe(0)
      expect((await applied.next()).seq).toBeUndefined() // the tick that settles the resent doc, not the cut

      room.send(FARM_MSG.command, { seq: 1, command: { type: 'cut', pieceId: weeds.id } })
      expect((await applied.next()).seq).toBe(1)
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'answers a command it cannot read with a refusal and keeps the seq free',
    async () => {
      const owner = await newFarmer('Torto', 'Sítio do Torto')
      const doc = store.getPlayer(owner.id)!
      const farm = worlds.of(doc.farm.biome)
      const weeds = [...farm.wilds.all()].find((spot) => spot.frame === WILD_FRAME.weeds)!
      doc.location = { mapId: 'farm', ...standBeside(farm.map, weeds.position) }

      const room = await joinRoom(owner.cookie)
      const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
      const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
      await applied.next() // the joining tick

      room.send(FARM_MSG.command, { seq: 1, command: { type: 'not-a-command' } })
      expect((await refused.next()).refusal).toBe(MALFORMED_COMMAND_REFUSAL)

      room.send(FARM_MSG.command, { seq: 1, command: { type: 'cut', pieceId: weeds.id } })
      expect((await applied.next()).seq).toBe(1)
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'shows a visitor each blow on a tree, and leaves it off the forest sign: it ranks the Morro alone (#321)',
    async () => {
      const owner = await newFarmer('Lenhador', 'Sítio do Lenhador')
      const visitor = await newFarmer('Plateia', 'Sítio da Plateia')
      const doc = store.getPlayer(owner.id)!
      const farm = worlds.of(doc.farm.biome)
      const tree = [...farm.wilds.all()].find((spot) => isTreeFrame(spot.frame))!
      doc.location = { mapId: 'farm', ...standBeside(farm.map, tree.position) }
      doc.tools.tiers.machado = 3

      const room = await joinRoom(owner.cookie)
      const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
      await applied.next() // the joining tick
      const watcher = await joinRoom(visitor.cookie, 'Sítio do Lenhador')
      await until(() => stateOf(watcher).farmers?.get(room.sessionId)?.tools === JSON.stringify(doc.tools.tiers))
      const seen = inbox<DeedNotice>(watcher, FARM_MSG.deed)
      const sheet = wildSheetOf(tree.frame)!
      const { after } = sheet
      const hits = blowsToCut(sheet, doc.tools.tiers.machado)
      for (let seq = 1; seq <= hits; seq++) {
        room.send(FARM_MSG.command, { seq, command: { type: 'cut', pieceId: tree.id } })
        expect((await applied.next()).seq).toBe(seq)
        const isLast = seq === hits
        const standing = isLast ? after.stage : tree.frame
        const deed = { action: DEED.chop, at: tree.position, pieceId: tree.id, isLast, stage: tree.frame, standing }
        expect(await seen.next()).toEqual({ sessionId: room.sessionId, ...deed })
      }
      expect(forestRankingOf(store).players[owner.id]).toBeUndefined()
      await watcher.leave()
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'cuts weeds only from beside them: the server rolls what falls, and visitors see them gone',
    async () => {
      const owner = await newFarmer('Roça', 'Sítio da Roça')
      const visitor = await newFarmer('Espia', 'Sítio da Espia')
      const doc = store.getPlayer(owner.id)!
      // The farm's own map: a rio farm has the stream map, whose pieces have other ids.
      const farm = worlds.of(doc.farm.biome)
      const weeds = [...farm.wilds.all()].find((spot) => spot.frame === WILD_FRAME.weeds)!
      doc.location = { mapId: 'farm', ...standBeside(farm.map, weeds.position) }

      const room = await joinRoom(owner.cookie)
      const docs = inbox<DocMessage>(room, FARM_MSG.doc)
      const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
      const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
      const first = await docs.next()
      await applied.next() // the joining tick
      const watcher = await joinRoom(visitor.cookie, 'sitio da roca')
      await until(() => stateOf(watcher).farmers?.has(room.sessionId) === true)

      const predicted = new PredictedFarm(first.doc, farm.newGround(), Date.now(), farm.wilds)
      room.send(FARM_MSG.command, { seq: 1, command: { type: 'cut', pieceId: weeds.id } })
      const answer = await applied.next()
      expect(predicted.confirm(answer).outcome.cut).toMatchObject({ felled: true, standing: null })
      expect(predicted.state.doc).toEqual(store.getPlayer(owner.id))
      expect(totalOf(doc.inventory, 'capim')).toBe(1)
      await until(() => stateOf(watcher).wilds?.get(String(weeds.id))?.stage === '')

      // Another wild piece far away: refused where the farmer stands.
      const far = [...farm.wilds.all()].find(
        (spot) => Math.hypot(spot.position.x - weeds.position.x, spot.position.y - weeds.position.y) > 4,
      )!
      room.send(FARM_MSG.command, { seq: 2, command: { type: 'cut', pieceId: far.id } })
      expect((await refused.next()).refusal).toBe('too-far')

      await watcher.leave()
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'refuses an edit when a visitor is already inside (#261)',
    async () => {
      const owner = await newFarmer('Bento', 'Vale do Bento')
      const guest = await newFarmer('Nena', 'Vale da Nena')
      const room = await joinRoom(owner.cookie)
      const visitor = await joinRoom(guest.cookie, 'Vale do Bento')
      await until(() => stateOf(room).farmers.size === 2)
      const denied = inbox(room, FARM_MSG.editDenied)
      const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
      room.send(FARM_MSG.beginEdit)
      await denied.next()
      expect(stateOf(room).arrumando).toBe(false)
      const well = world.map.pieces.find((p) => p.piece === FARM_PIECE.well)!
      room.send(FARM_MSG.command, {
        seq: 1,
        command: { type: 'mover', piece: { map: well.id }, position: { x: 23, y: 32.5 } },
      })
      expect((await refused.next()).refusal).toBe('visita')
      const visitorRefused = inbox<RefusedMessage>(visitor, FARM_MSG.refused)
      const before = stateOf(room).layout
      let seq = 1
      for (const command of [
        { type: 'colocar', decoration: 'canteiro-de-margaridas', position: { x: 23, y: 32.5 } },
        { type: 'guardar', placed: PLACED_PIECE_FIRST_ID },
      ]) {
        room.send(FARM_MSG.command, { seq: ++seq, command })
        expect((await refused.next()).refusal).toBe('visita')
        visitor.send(FARM_MSG.command, { seq: 1, command })
        expect((await visitorRefused.next()).refusal).toBe(MALFORMED_COMMAND_REFUSAL)
      }
      expect(stateOf(room).layout).toBe(before)
      await visitor.leave()
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'lays the fence with a friend about, shows it to them and moves whoever stood on it aside',
    async () => {
      const owner = await newFarmer('Arameiro', 'Vale do Cercado')
      const guest = await newFarmer('Cerquinha', 'Vale da Cerquinha')
      const doc = store.getPlayer(owner.id)!
      addItem(doc.inventory, FENCE_ITEM.run, 1)
      // They stand on the very edge, on grass that is free on every farm.
      const [edge]: FenceRun[] = [{ u: 11, v: 21, dir: 'u' }]
      Object.assign(doc.location, fenceFoot(edge!))
      const room = await joinRoom(owner.cookie)
      const visitor = await joinRoom(guest.cookie, 'Vale do Cercado')
      await until(() => stateOf(room).farmers.size === 2)
      const applied = inbox(room, FARM_MSG.applied)
      room.send(FARM_MSG.command, { seq: 1, command: { type: 'cercar', item: FENCE_ITEM.run, runs: [edge] } })
      await applied.next()
      await until(() => parseFarmLayout(stateOf(visitor).layout).fence?.length === 1)
      const { x, y } = stateOf(visitor).farmers.get(room.sessionId)!
      expect(isPointInPolygon(x, y, fenceFootprint(edge!))).toBe(false)
      // The fence is the owner's alone to take down.
      const refused = inbox<RefusedMessage>(visitor, FARM_MSG.refused)
      visitor.send(FARM_MSG.command, { seq: 1, command: { type: 'guardarCerca', runs: [edge] } })
      expect((await refused.next()).refusal).toBe(MALFORMED_COMMAND_REFUSAL)
      await visitor.leave()
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it.each(['cancel', 'drop', 'confirm'])(
    'keeps a new visitor at the gate until %s (#261)',
    async (end) => {
      const owner = await newFarmer('Rui' + end, 'Casa ' + end)
      const guest = await newFarmer('Eva' + end, 'Vila ' + end)
      const room = await joinRoom(owner.cookie)
      const visits = inbox<VisitorNotice>(room, FARM_MSG.visitor)
      room.send(FARM_MSG.beginEdit)
      await until(() => stateOf(room).arrumando)
      const visitor = await joinRoom(guest.cookie, 'Casa ' + end)
      expect(await visits.next()).toEqual({ event: VISITOR_EVENT.waiting, name: 'Eva' + end })
      await until(() => stateOf(visitor).arrumando)
      const corrections = inbox<{ x: number; y: number }>(visitor, FARM_MSG.correct)
      const gate = stateOf(visitor).farmers.get(visitor.sessionId)!
      const step = { x: gate.x, y: gate.y - 2.1, facing: 'up', moving: true }
      visitor.send(FARM_MSG.cancelEdit)
      visitor.send(FARM_MSG.move, step)
      expect((await corrections.next()).y).toBeCloseTo(gate.y)
      expect(stateOf(visitor).arrumando).toBe(true)
      if (end === 'cancel') room.send(FARM_MSG.cancelEdit)
      if (end === 'drop') {
        room.reconnection.minUptime = 0
        void room.leave(false)
      }
      if (end === 'confirm') {
        const well = world.map.pieces.find((p) => p.piece === FARM_PIECE.well)!
        room.send(FARM_MSG.command, {
          seq: 1,
          command: { type: 'mover', piece: { map: well.id }, position: { x: 23, y: 32.5 } },
        })
        await until(() => parseFarmLayout(stateOf(visitor).layout).moved[well.id] !== undefined)
      }
      await until(() => !stateOf(visitor).arrumando)
      visitor.send(FARM_MSG.move, step)
      await until(() => Math.abs(stateOf(visitor).farmers.get(visitor.sessionId)!.y - step.y) < 0.001)
      await visitor.leave()
      if (end === 'drop') await until(() => !room.reconnection.isReconnecting)
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'finds the second plaque only under the lifted doghouse and shows it to a later visitor',
    async () => {
      const owner = await newFarmer('ZecaPet', 'Sítio da Plaquinha')
      const visitor = await newFarmer('LiaPet', 'Sítio da Paçoca')
      const doc = store.getPlayer(owner.id)!
      const house = worlds.of(doc.farm.biome).map.pieces.find((piece) => piece.piece === FARM_PIECE.doghouse)!
      doc.repairs.casinha = 1
      doc.dogName = 'Paçoca'
      doc.story.seen.push(DOG_STORY.clue)
      doc.location = { mapId: 'farm', x: house.position.x + 1.6, y: house.position.y + 1.3 }
      const room = await joinRoom(owner.cookie)
      const docs = inbox<DocMessage>(room, FARM_MSG.doc)
      await docs.next()
      room.send(FARM_MSG.petDog)
      await docs.next()
      expect(doc.story.seen).toContain(DOG_STORY.dug)
      room.send(FARM_MSG.uncoverPlaque, house.id)
      room.send(FARM_MSG.beginEdit, house.id + 1)
      room.send(FARM_MSG.uncoverPlaque, house.id)
      await until(() => stateOf(room).arrumando)
      room.send(FARM_MSG.cancelEdit)
      await until(() => !stateOf(room).arrumando)
      expect(doc.story.dogPlaque).toBeUndefined()
      const layout = structuredClone(doc.layout)
      room.send(FARM_MSG.beginEdit, house.id)
      room.send(FARM_MSG.uncoverPlaque, house.id)
      room.send(FARM_MSG.cancelEdit)
      await docs.next()
      expect(doc.story.dogPlaque).toBe('ZecaPet')
      expect(doc.layout).toEqual(layout)
      expect(doc.story.unreadCausos).toContain('cao')
      const guest = await joinRoom(visitor.cookie, 'sitio da plaquinha')
      await until(() => parseRepairsView(stateOf(guest).repairs).dogPlaque === 'ZecaPet')
      await guest.leave()
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'shows the owner’s dog name to visitors without giving them permission to change it',
    async () => {
      const owner = await newFarmer('DoraPet', 'Sítio do Caramelo')
      const visitor = await newFarmer('VizinhaPet', 'Sítio do Biscoito')
      const doc = store.getPlayer(owner.id)!
      const house = worlds.of(doc.farm.biome).map.pieces.find((piece) => piece.piece === FARM_PIECE.doghouse)!
      doc.repairs.casinha = 1
      doc.location = { mapId: 'farm', x: house.position.x + 1.6, y: house.position.y + 1.3 }
      const room = await joinRoom(owner.cookie)
      room.onMessage(FARM_MSG.applied, () => undefined)
      await inbox<DocMessage>(room, FARM_MSG.doc).next()
      const guest = await joinRoom(visitor.cookie, 'sitio do caramelo')
      const denied = inbox<RefusedMessage>(guest, FARM_MSG.refused)
      room.send(FARM_MSG.command, { seq: 1, command: { type: 'nameDog', name: 'Paçoca' } })
      await until(() => parseRepairsView(stateOf(guest).repairs).dogName === 'Paçoca')
      guest.send(FARM_MSG.command, { seq: 1, command: { type: 'nameDog', name: 'Pipoca' } })
      expect((await denied.next()).refusal).toBe(MALFORMED_COMMAND_REFUSAL)
      expect(doc.dogName).toBe('Paçoca')
      await guest.leave()
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'moves the well where the owner says: the ground follows, a farmer on it steps off, visitors and a reload see it (#257)',
    async () => {
      const owner = await newFarmer('Mudanca', 'Sítio da Mudança')
      const visitor = await newFarmer('Vizinha', 'Sítio da Vizinha')
      const doc = store.getPlayer(owner.id)!
      const { map } = worlds.of(doc.farm.biome)
      const well = map.pieces.find((piece) => piece.piece === FARM_PIECE.well)!
      const spot = snappedPosition(well, { x: 23, y: 33 }, map)
      doc.location = { mapId: 'farm', ...spot }
      const refusals: string[] = []
      let room = await joinRoom(owner.cookie)
      room.onMessage(FARM_MSG.refused, (message: RefusedMessage) => refusals.push(message.refusal))
      room.onMessage(FARM_MSG.applied, () => undefined)
      await inbox<DocMessage>(room, FARM_MSG.doc).next()
      const gate = map.spawns.get('da-vila')!
      room.send(FARM_MSG.command, {
        seq: 1,
        command: { type: 'mover', piece: { map: well.id }, position: { x: gate.x - 3, y: gate.y + 0.5 } },
      })
      await until(() => refusals.length === 1)
      expect(refusals).toEqual(['portao'])
      room.send(FARM_MSG.command, { seq: 2, command: { type: 'mover', piece: { map: well.id }, position: spot } })
      await until(() => doc.layout.moved[well.id] !== undefined)
      expect(doc.layout.moved[well.id]).toEqual(spot)
      // The owner stood where the well now stands: they step off it.
      const farmer = [...stateOf(room).farmers.values()].find((each) => each.owner)!
      await until(() => farmer.x !== spot.x || farmer.y !== spot.y)

      const watcher = await joinRoom(visitor.cookie, 'sitio da mudanca')
      await until(() => parseFarmLayout(stateOf(watcher).layout).moved[well.id] !== undefined)
      await watcher.leave()
      await room.leave()
      await new Promise((r) => setTimeout(r, 200))

      room = await joinRoom(owner.cookie)
      const again = await inbox<DocMessage>(room, FARM_MSG.doc).next()
      expect(again.doc.layout.moved[well.id]).toEqual(spot)
      await until(() => parseFarmLayout(stateOf(room).layout).moved[well.id] !== undefined)
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'shows a visitor a wild piece where the owner has it standing',
    async () => {
      const owner = await newFarmer('Lugar', 'Sítio do Lugar')
      const visitor = await newFarmer('Curiosa', 'Sítio da Curiosa')
      const doc = store.getPlayer(owner.id)!
      const farm = worlds.of(doc.farm.biome)
      const weeds = [...farm.wilds.all()].find((spot) => spot.frame === WILD_FRAME.weeds)!
      const place = { u: weeds.position.x + 0.5, v: weeds.position.y + 0.5 }
      doc.wilds[weeds.id] = { stage: weeds.frame, hits: 0, regrowAt: null, at: place }

      const room = await joinRoom(owner.cookie)
      const watcher = await joinRoom(visitor.cookie, 'sitio do lugar')
      await until(() => stateOf(watcher).wilds?.get(String(weeds.id))?.moved === true)
      const seen = stateOf(watcher).wilds.get(String(weeds.id))!
      expect({ stage: seen.stage, u: seen.u, v: seen.v }).toEqual({ stage: weeds.frame, u: place.u, v: place.v })

      await watcher.leave()
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'grows rocks on free grass for the hours the owner was away: visitors see them, the owner breaks them',
    async () => {
      const owner = await newFarmer('Pedreira', 'Sítio da Pedreira')
      const visitor = await newFarmer('Mirante', 'Sítio do Mirante')
      const doc = store.getPlayer(owner.id)!
      const farm = worlds.of(doc.farm.biome)
      doc.wildGrowth.drawnHour = epochHourOf(Date.now()) - 14 * 24
      diceRoll = 0.999
      try {
        const room = await joinRoom(owner.cookie)
        const first = await inbox<DocMessage>(room, FARM_MSG.doc).next()
        const grown = grownSpots(first.doc, Date.now())
        expect(grown.length).toBeGreaterThan(0)
        expect(grown.every((spot) => spot.id >= GROWN_WILD_FIRST_ID)).toBe(true)
        const watcher = await joinRoom(visitor.cookie, 'sitio da pedreira')
        const rock = grown.find((spot) => spot.frame === WILD_FRAME.smallRock)!
        await until(() => stateOf(watcher).wilds?.get(String(rock.id))?.stage === WILD_FRAME.smallRock)
        expect(stateOf(watcher).wilds.get(String(rock.id))).toMatchObject({ moved: true, u: rock.position.x })
        await room.leave()

        // Back beside the grown rock: two blows break it, and it is gone for good.
        diceRoll = 0
        doc.location = { mapId: 'farm', ...standBeside(farm.map, rock.position) }
        const again = await joinRoom(owner.cookie)
        const applied = inbox<AppliedCommand>(again, FARM_MSG.applied)
        await applied.next() // the joining tick
        again.send(FARM_MSG.command, { seq: 1, command: { type: 'cut', pieceId: rock.id } })
        again.send(FARM_MSG.command, { seq: 2, command: { type: 'cut', pieceId: rock.id } })
        expect((await applied.next()).seq).toBe(1)
        expect((await applied.next()).seq).toBe(2)
        expect(doc.wilds[rock.id]).toBeUndefined()
        await until(() => stateOf(watcher).wilds?.has(String(rock.id)) === false)
        // The ground still shows where it broke, to visitors too.
        await until(() => parseRockMarks(stateOf(watcher).rockMarks).some((mark) => mark.id === rock.id))
        await watcher.leave()
        await again.leave()
      } finally {
        diceRoll = 0
      }
    },
    TIMEOUT_MS,
  )

  it('sends a visitor their own doc, for their HUD, and never the owner doc', async () => {
    const owner = await newFarmer('Dono', 'Sítio do Dono')
    const visitor = await newFarmer('Vem', 'Sítio do Vem')
    const room = await joinRoom(visitor.cookie, 'sitio do dono')
    const { doc } = await inbox<DocMessage>(room, FARM_MSG.doc).next()
    expect(doc.id).toBe(visitor.id)
    expect(doc.id).not.toBe(owner.id)
    expect(stateOf(room).biome).toBe(store.getPlayer(owner.id)!.farm.biome)
    expect(stateOf(room).farmName).toBe('Sítio do Dono')
    await room.leave()
  })

  it('cannot visit a farm that does not exist', async () => {
    const someone = await newFarmer('Tia', 'Sítio da Tia')
    const response = await post(FARM_ROOM_JOIN_PATH, someone.cookie, { visit: 'Nenhum Lugar' })
    expect(response.status).toBe(404)
  })

  it.each(['player', 'chest'])(
    'refuses a garden when just the tier-three pipe overlaps the %s',
    async (conflict) => {
      const owner = await newFarmer(
        conflict === 'player' ? 'Hortela' : 'Coentro',
        conflict === 'player' ? 'Horta da Bica' : 'Horta do Bau',
      )
      const doc = store.getPlayer(owner.id)!
      for (const spot of world.wilds.all()) doc.wilds[spot.id] = { stage: null, hits: 0, regrowAt: null, at: null }
      doc.repairs.bica = 3
      const end = { x: 26.25, y: 16.5 }
      if (conflict === 'player') doc.location = { mapId: 'farm', ...end }
      else doc.layout.placed.push({ id: doc.layout.nextPlacedId++, frame: 'bau', map: 'farm', position: end })
      const room = await joinRoom(owner.cookie)
      try {
        const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
        await inbox<DocMessage>(room, FARM_MSG.doc).next()
        room.send(FARM_MSG.command, {
          seq: 1,
          command: { type: 'mover', piece: { garden: true }, position: { x: 23, y: 18 } },
        })
        expect(await refused.next()).toMatchObject({ seq: 1, refusal: FARM_REFUSAL.spotTaken })
        expect(doc.layout.moved).toEqual({})
      } finally {
        await room.leave()
      }
    },
    TIMEOUT_MS,
  )

  it(
    'moves the soil in the room state and takes payment at the new garden sign',
    async () => {
      const owner = await newFarmer('Horteira', 'Horta Nova')
      const doc = store.getPlayer(owner.id)!
      doc.progress.level = 12
      doc.wallet.reis = 20000
      for (const spot of world.wilds.all()) doc.wilds[spot.id] = { stage: null, hits: 0, regrowAt: null, at: null }
      doc.location = { mapId: 'farm', x: 23.5, y: 23.9 }
      doc.tiles['18,17'] = { tilled: true, wetUntil: 0, crop: null }
      const room = await joinRoom(owner.cookie)
      try {
        const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
        await inbox<DocMessage>(room, FARM_MSG.doc).next()
        await applied.next()
        await until(() => stateOf(room).plots.has('18,17'))
        room.send(FARM_MSG.command, {
          seq: 1,
          command: { type: 'mover', piece: { garden: true }, position: { x: 23, y: 18 } },
        })
        await until(() => stateOf(room).plots.has('23,18'))
        expect(stateOf(room).plots.has('18,17')).toBe(false)
        expect(parseFarmLayout(stateOf(room).layout).moved[GARDEN_SIGN_ID]).toEqual({ x: 23.5, y: 23.5 })
        room.send(FARM_MSG.command, { seq: 2, command: { type: 'growGarden' } })
        await until(() => stateOf(room).gardenCols === 5)
        expect(doc.wallet.reis).toBe(20000 - GARDEN_STEPS[0]!.price)
        expect(parseFarmLayout(stateOf(room).layout)).toEqual(doc.layout)
      } finally {
        await room.leave()
      }
    },
    TIMEOUT_MS,
  )

  it(
    'validates the second sign, broadcasts its growth, and refuses repeated payment',
    async () => {
      const owner = await newFarmer('Hortense', 'Recanto das Hortas')
      const doc = store.getPlayer(owner.id)!
      const extra = { u: 25, v: 21, bica: 2 }
      doc.layout.secondGarden = extra
      doc.wallet.reis = 100_000
      doc.progress.level = 42
      const map = worlds.of(doc.farm.biome)
      for (const spot of map.wilds.all()) doc.wilds[spot.id] = { stage: null, hits: 0, regrowAt: null, at: null }
      const sign = gardenSign(extra, doc.garden)
      doc.location = { mapId: 'farm', x: sign.u, y: sign.v + 0.55 }
      const room = await joinRoom(owner.cookie)
      try {
        const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
        const denied = inbox<RefusedMessage>(room, FARM_MSG.refused)
        await inbox<DocMessage>(room, FARM_MSG.doc).next()
        await applied.next()
        const command = { type: 'growGarden', garden: 'second', plots: 20 }
        room.send(FARM_MSG.command, { seq: 1, command: { ...command, garden: 'first' } })
        expect((await denied.next()).refusal).toBe(PLACE_REFUSAL.tooFar)
        room.send(FARM_MSG.command, { seq: 2, command })
        expect((await applied.next()).command).toEqual(command)
        await until(() => parseFarmLayout(stateOf(room).layout).secondGarden?.size?.cols === 5)
        room.send(FARM_MSG.command, { seq: 3, command })
        expect((await denied.next()).refusal).toBe(FARM_REFUSAL.gardenLocked)
        expect(doc.wallet.reis).toBe(96_800)
        expect(stateOf(room).gardenCols).toBe(4)
        const before = [...stateOf(room).farmers.values()][0]!.y
        room.send(FARM_MSG.command, { seq: 4, command: { ...command, plots: 25 } })
        expect((await applied.next()).command).toMatchObject({ garden: 'second', plots: 25 })
        await until(() => parseFarmLayout(stateOf(room).layout).secondGarden?.size?.rows === 5)
        expect([...stateOf(room).farmers.values()][0]!.y).toBeGreaterThan(before)
        expect(doc.wallet.reis).toBe(83_800)
      } finally {
        await room.leave()
      }
    },
    TIMEOUT_MS,
  )

  it(
    'grows the garden fence when its sign is paid, only standing by it, and hops the owner out with the front side',
    async () => {
      const owner = await newFarmer('Cercado', 'Sítio do Cercado')
      const doc = store.getPlayer(owner.id)!
      const origin = world.fieldOrigin!
      doc.progress.level = 12
      doc.wallet.reis = 20_000
      doc.garden = { cols: 5, rows: 4 }
      const join = async () => {
        const room = await joinRoom(owner.cookie)
        const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
        const refused = inbox<RefusedMessage>(room, FARM_MSG.refused)
        await inbox<DocMessage>(room, FARM_MSG.doc).next()
        await applied.next() // the joining tick
        return { room, applied, refused }
      }
      const grow = (seq: number) => ({ seq, command: { type: 'growGarden' } })
      // From the yard, far from the sign: nothing is paid.
      const far = await join()
      expect(stateOf(far.room).gardenCols).toBe(5)
      far.room.send(FARM_MSG.command, grow(1))
      expect((await far.refused.next()).refusal).toBe('too-far')
      expect(doc.wallet.reis).toBe(20_000)
      await far.room.leave()
      await new Promise((r) => setTimeout(r, 200))

      // In front of the sign: the front side moves out a row and the farmer hops out with it.
      const sign = gardenSign(origin, doc.garden)
      const standing = { x: sign.u, y: sign.v + 0.55 }
      const landing = fenceHop(origin, doc.garden, { cols: 5, rows: 5 }, standing)!
      expect(landing.y).toBeGreaterThan(standing.y + 1)
      doc.location = { mapId: 'farm', ...standing }
      const { room, applied, refused } = await join()
      room.send(FARM_MSG.command, grow(1))
      await applied.next()
      expect(doc.garden).toEqual({ cols: 5, rows: 5 })
      expect(doc.wallet.reis).toBe(20_000 - 13_000)
      await until(() => stateOf(room).gardenRows === 5)
      const [farmer] = [...stateOf(room).farmers.values()]
      expect(farmer!.y).toBeCloseTo(landing.y, 3)
      // The next step needs Nível 22: a farmer at Nível 15 with a 5x5 garden can't expand (#411).
      doc.progress.level = 15
      room.send(FARM_MSG.command, grow(2))
      expect((await refused.next()).refusal).toBe('garden-locked')
      await room.leave()
      await new Promise((r) => setTimeout(r, 200))
      // A reload finds the farmer where they landed.
      expect(doc.location.y).toBeCloseTo(landing.y, 3)
    },
    TIMEOUT_MS,
  )

  it(
    'grows a garden laid against the front edge and lands the paying owner beside the sign, on the map',
    async () => {
      const owner = await newFarmer('Beirada', 'Sítio da Beirada')
      const doc = store.getPlayer(owner.id)!
      doc.farm.biome = 'campo'
      doc.progress.level = 12
      doc.wallet.reis = 20_000
      doc.garden = { cols: 5, rows: 4 }
      for (const spot of world.wilds.all()) doc.wilds[spot.id] = { stage: null, hits: 0, regrowAt: null, at: null }
      // One free row is left in front: the 5x5 fence fits, the usual hop would end off the map.
      const origin = { u: 0, v: 28 }
      recordFence(doc.layout, world.fieldOrigin!, origin, doc.garden)
      const sign = gardenSign(origin, doc.garden)
      doc.location = { mapId: 'farm', x: sign.u, y: sign.v + 0.7 }
      const room = await joinRoom(owner.cookie)
      try {
        const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
        await inbox<DocMessage>(room, FARM_MSG.doc).next()
        await applied.next()
        room.send(FARM_MSG.command, { seq: 1, command: { type: 'growGarden' } })
        await until(() => stateOf(room).gardenRows === 5)
        const [farmer] = [...stateOf(room).farmers.values()]
        expect(farmer!.y).toBeGreaterThan(gardenSign(origin, doc.garden).v - 0.5)
        expect(farmer!.y).toBeLessThan(world.map.heightTiles)
      } finally {
        await room.leave()
      }
    },
    TIMEOUT_MS,
  )

  it('keeps every wild thing of the farm maps off the garden fence at every step (#314)', () => {
    for (const farmWorld of [worlds.plain, worlds.byFile(FARM_MAP_FILE.river)]) {
      const origin = farmWorld.fieldOrigin!
      const wild = new Set([...wildSpotsOf(farmWorld.map).all()].map((spot) => spot.id))
      for (const piece of farmWorld.map.pieces.filter((p) => wild.has(p.id))) {
        for (const size of gardenSizes()) {
          const onFence =
            (piece.footprint.length > 0 && overlapsFence(origin, size, piece.footprint)) ||
            isNearFence(origin, size, piece.position, WILD_FENCE_CLEARANCE_TILES)
          expect(onFence, `${piece.piece} at ${piece.position.x},${piece.position.y}, ${size.cols}x${size.rows}`).toBe(
            false,
          )
        }
      }
      expect(gardenFencePieces(origin).length).toBeGreaterThan(0)
    }
  })

  it('starts the owner where a dev check asks, on free ground only', async () => {
    const owner = await newFarmer('Rui', 'Sítio do Rui')
    const farmMap = worlds.of(store.getPlayer(owner.id)!.farm.biome).map
    // A spot under a piece or a collision blocker, inside the map.
    const cells = Array.from({ length: farmMap.widthTiles * farmMap.heightTiles }, (_, i) => ({
      x: (i % farmMap.widthTiles) + 0.5,
      y: Math.floor(i / farmMap.widthTiles) + 0.5,
    }))
    const blocked = cells.find((at) => farmMap.collision.isBlockedAt(at.x, at.y))!
    const refused = await post(FARM_ROOM_JOIN_PATH, owner.cookie, { startAt: blocked })
    expect(refused.status).toBe(400)

    const free = fieldCell().stand
    const response = await post(FARM_ROOM_JOIN_PATH, owner.cookie, { startAt: free })
    expect(response.status).toBe(200)
    const reply = (await response.json()) as FarmSeatReply
    const room = await new Client(`${url}${ROOMS_WS_PATH}`).consumeSeatReservation(reply.seat as SeatReservation)
    await until(() => stateOf(room).farmers?.size === 1)
    const [farmer] = [...stateOf(room).farmers.values()]
    expect({ x: farmer!.x, y: farmer!.y }).toEqual(free)
    await room.leave()
  })

  it('starts the owner at a Nível, with réis, tool tiers and Bolsa items when a dev check asks, whole numbers only', async () => {
    const owner = await newFarmer('Ana', 'Sítio da Ana')
    for (const startAs of [
      { level: 0 },
      { level: 2.5 },
      { reis: -1 },
      { reis: 1.5 },
      { tiers: { enxada: 5 } },
      { tiers: { foice: 1 } },
      { tiers: { vara: 4 } },
      { items: { 'ferramenta-vara': 2 } },
      { items: { 'ferramenta-vara-bronze': 2 } },
      { items: { lenha: 20 * 99 } },
      { items: { 'nao-existe': 1 } },
      { items: { lenha: 0 } },
      { jarHours: 1.5 },
      { jarHours: JAR_MAX_HOURS + 1 },
      { horse: 'burro' },
    ]) {
      expect((await post(FARM_ROOM_JOIN_PATH, owner.cookie, { startAs })).status).toBe(400)
    }
    const startAs = {
      level: 5,
      reis: 500,
      tiers: { enxada: 1, regador: 3, machado: 2, vara: 3 },
      items: { lenha: 30, 'ferramenta-vara': 1 },
      jarHours: 9,
      horse: HORSE_ID.pony,
    }
    const response = await post(FARM_ROOM_JOIN_PATH, owner.cookie, { startAs })
    expect(response.status).toBe(200)
    const doc = store.getPlayer(owner.id)!
    expect([doc.progress.level, doc.progress.xp, doc.wallet.reis, doc.progress.jar.hours]).toEqual([5, 0, 500, 9])
    expect([doc.tools.tiers.enxada, doc.tools.tiers.regador, doc.tools.tiers.machado, doc.tools.tiers.vara]).toEqual([
      1, 3, 2, 3,
    ])
    expect(countOf(doc.inventory, 'lenha')).toBe(30)
    expect(doc.horses).toEqual({ owned: [HORSE_ID.pony], out: { horse: HORSE_ID.pony, at: null } })
    expect(countOf(doc.inventory, 'ferramenta-vara')).toBe(1)
    expect(countOf(doc.inventory, 'ferramenta-vara-ouro')).toBe(1)
    const reply = (await response.json()) as FarmSeatReply
    const room = await new Client(`${url}${ROOMS_WS_PATH}`).consumeSeatReservation(reply.seat as SeatReservation)
    await room.leave()
  })
})

describe('proximity voice (#660)', () => {
  it(
    'introduces two near players in the village and on a farm visit, passes a full-size offer, and parts them when one leaves',
    async () => {
      const ivo = await newFarmer('IvoVoz', 'Sítio do IvoVoz')
      const lia = await newFarmer('LiaVoz', 'Sítio da LiaVoz')
      const talk = async (ivoRoom: Room, liaRoom: Room) => {
        const paired = [ivoRoom, liaRoom].map((room) => inbox<VoicePairedMessage>(room, VOICE_MSG.paired))
        const parted = inbox<VoicePartedMessage>(ivoRoom, VOICE_MSG.parted)
        const heard = inbox<VoiceSignal>(liaRoom, VOICE_MSG.signal)
        ivoRoom.send(VOICE_MSG.set, { on: true, area: true })
        liaRoom.send(VOICE_MSG.set, { on: true, area: true })
        const [forIvo, forLia] = await Promise.all(paired.map((box) => box.next()))
        expect(forIvo).toEqual({
          pair: forLia!.pair,
          generation: forLia!.generation,
          sessionId: liaRoom.sessionId,
          offers: !forLia!.offers,
        })
        expect(forLia!.sessionId).toBe(ivoRoom.sessionId)
        const offer = { pair: forIvo!.pair, description: { type: 'offer', sdp: 'v'.repeat(6_000) } }
        ivoRoom.send(VOICE_MSG.signal, offer)
        expect(await heard.next()).toEqual(offer)
        const mutes = inbox<VoiceMutesMessage>(ivoRoom, VOICE_MSG.mutes)
        for (const muted of [true, false]) {
          ivoRoom.send(VOICE_MSG.mute, { sessionId: liaRoom.sessionId, muted })
          expect(await mutes.next()).toEqual({ players: muted ? [lia.id] : [] })
          expect(store.getPlayer(ivo.id)!.voiceMutes).toEqual(muted ? [lia.id] : [])
        }
        clockShiftMs += VOICE_PAIRING.retryMs
        try {
          liaRoom.send(VOICE_MSG.retry, { pair: forLia!.pair })
          expect(await parted.next()).toEqual({ pair: forIvo!.pair, retrying: true })
          const [newIvo, newLia] = await Promise.all(paired.map((box) => box.next()))
          expect(newIvo!.pair).not.toBe(forIvo!.pair)
          expect(newIvo!.generation).toBeGreaterThan(forIvo!.generation)
          expect(newLia!.pair).toBe(newIvo!.pair)
          await liaRoom.leave()
          expect(await parted.next()).toEqual({ pair: newIvo!.pair })
        } finally {
          clockShiftMs -= VOICE_PAIRING.retryMs
        }
        await ivoRoom.leave()
      }

      await talk(await joinRoom(ivo.cookie), await joinRoom(lia.cookie, 'Sítio do IvoVoz'))
      const arrival = maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
      for (const { id } of [ivo, lia]) store.getPlayer(id)!.location = { mapId: MAP_ID.village, ...arrival }
      const inVillage = (cookie: string) => joinRoom(cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      await talk(await inVillage(ivo.cookie), await inVillage(lia.cookie))
    },
    TIMEOUT_MS,
  )
})

describe('village rooms', () => {
  const gateOf = (map: typeof world.map) => doorCentre(map.doors.find((door) => door.name === 'porteira')!)

  it(
    'lets a farmer out through the farm gate onto the trail, into one shared village and back out, the server deciding each step',
    async () => {
      const lu = await newFarmer('Lu', 'Sítio da Lu')
      const bia = await newFarmer('Bia', 'Sítio da Bia')
      // On the farm: the village does not hand out a seat.
      const refused = await post(VILLAGE_ROOM_JOIN_PATH, lu.cookie, {})
      expect(refused.status).toBe(200)
      expect(await refused.json()).toEqual({ onMap: MAP_ID.farm })

      // Far from the gate: refused. At the gate: the doc moves to the trail, at the spawn its room resolves (#337).
      const farm = await joinRoom(lu.cookie)
      const trips = inbox<TravelReply>(farm, TRAVEL_MSG.traveled)
      farm.send(TRAVEL_MSG.travel, { door: 'porteira' })
      expect(await trips.next()).toEqual({ door: 'porteira', mapId: null })
      await farm.leave()
      store.getPlayer(lu.id)!.location = { mapId: MAP_ID.farm, ...gateOf(world.map) }
      const atGate = await joinRoom(lu.cookie)
      const trip = inbox<TravelReply>(atGate, TRAVEL_MSG.traveled)
      atGate.send(TRAVEL_MSG.travel, { door: 'porteira' })
      expect(await trip.next()).toEqual({ door: 'porteira', mapId: MAP_ID.trail })
      await atGate.leave()
      expect(store.getPlayer(lu.id)!.location).toEqual({
        mapId: MAP_ID.trail,
        x: 0,
        y: 0,
        spawn: TRAIL_MAP.fromFarmSpawn,
      })
      // Leaving through the gate kept the arrival, not where the farmer stood on the farm.
      const home = await post(FARM_ROOM_JOIN_PATH, lu.cookie, {})
      expect(await home.json()).toEqual({ onMap: MAP_ID.trail })
      // The trail's village road leads on (trail rooms (#337) walks it); here Lu is already there.
      const arrival = maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
      store.getPlayer(lu.id)!.location = { mapId: MAP_ID.village, ...arrival }

      // Two players in the village share one copy and see each other.
      store.getPlayer(bia.id)!.location = { mapId: MAP_ID.village, ...arrival }
      const luVillage = await joinRoom(lu.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const luDoc = await inbox<DocMessage>(luVillage, FARM_MSG.doc).next()
      expect(luDoc.doc.id).toBe(lu.id)
      const biaVillage = await joinRoom(bia.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      expect(biaVillage.roomId).toBe(luVillage.roomId)
      await until(() => stateOf(biaVillage).farmers?.size === 2 && stateOf(luVillage).farmers?.size === 2)
      const me = stateOf(luVillage).farmers.get(luVillage.sessionId)!
      expect({ x: me.x, y: me.y }).toEqual({ x: arrival.x, y: arrival.y })

      // Steps are checked against the village map.
      const corrections = inbox<{ x: number; y: number }>(luVillage, FARM_MSG.correct)
      luVillage.send(FARM_MSG.move, { x: arrival.x - 15, y: arrival.y, facing: 'left', moving: true })
      expect((await corrections.next()).x).toBeCloseTo(arrival.x, 3)

      // Back through the village gate: out on the trail again, at the end of the village road.
      await luVillage.leave()
      await until(() => stateOf(biaVillage).farmers.size === 1)
      store.getPlayer(lu.id)!.location = { mapId: MAP_ID.village, ...gateOf(maps.village) }
      // A connection left behind by a reload is still open while the player goes home.
      const luStale = await joinRoom(lu.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const luAtGate = await joinRoom(lu.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const back = inbox<TravelReply>(luAtGate, TRAVEL_MSG.traveled)
      luAtGate.send(TRAVEL_MSG.travel, { door: 'porteira' })
      expect(await back.next()).toEqual({ door: 'porteira', mapId: MAP_ID.trail })
      await luAtGate.leave()
      await luStale.leave()
      // The stale connection closing afterwards does not pull the player back to the village.
      expect(store.getPlayer(lu.id)!.location).toEqual({
        mapId: MAP_ID.trail,
        x: 0,
        y: 0,
        spawn: TRAIL_MAP.fromVillageSpawn,
      })
      expect(await (await post(TRAIL_ROOM_JOIN_PATH, lu.cookie, {})).json()).not.toHaveProperty('onMap')

      // Leaving the village without the gate keeps where the player stood there.
      await biaVillage.leave()
      expect(store.getPlayer(bia.id)!.location.mapId).toBe(MAP_ID.village)
    },
    TIMEOUT_MS,
  )

  it(
    "takes réis at the chapel's donation box at night, only by the box, for the player and the whole village (#174)",
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(23)
      const ana = await newFarmer('AnaDoa', 'Sítio da Ana Doa')
      const rui = await newFarmer('RuiDoa', 'Sítio do Rui Doa')
      const box = maps.village.pieces.find((piece) => piece.piece === VILLAGE_PIECE.donationBox)!
      const arrival = maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
      store.getPlayer(ana.id)!.location = { mapId: MAP_ID.village, ...arrival }
      store.getPlayer(ana.id)!.wallet.reis = 1_150
      store.getPlayer(rui.id)!.location = { mapId: MAP_ID.village, ...arrival }
      const villageBefore = store.getWorldDoc<VillageDoc>(VILLAGE_DOC_KEY)?.donated ?? 0

      const anaVillage = await joinRoom(ana.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const ruiVillage = await joinRoom(rui.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const answers = inbox<DonatedReply>(anaVillage, VILLAGE_MSG.donated)
      // At the gate, far from the chapel: refused, nothing taken.
      anaVillage.send(VILLAGE_MSG.donate, { amount: 100 })
      expect((await answers.next()).refusal).toBe('too-far')
      expect(store.getPlayer(ana.id)!.wallet.reis).toBe(1_150)
      await anaVillage.leave()

      // By the box, at 23:00: it takes 1,000 then 100; a third gift is more than the purse holds.
      store.getPlayer(ana.id)!.location = { mapId: MAP_ID.village, x: box.position.x, y: box.position.y + 1 }
      const atBox = await joinRoom(ana.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const gifts = inbox<DonatedReply>(atBox, VILLAGE_MSG.donated)
      const ruiSees = inbox<DeedNotice>(ruiVillage, FARM_MSG.deed)
      atBox.send(VILLAGE_MSG.donate, { amount: 1_000 })
      const deed = { action: DEED.donate, at: box.position, pieceId: box.id }
      expect(await ruiSees.next()).toEqual({ sessionId: atBox.sessionId, ...deed })
      const first = await gifts.next()
      expect(first.refusal).toBeUndefined()
      expect(first.villageDonated).toBe(villageBefore + 1_000)
      atBox.send(VILLAGE_MSG.donate, { amount: 100 })
      expect((await gifts.next()).doc.donated).toBe(1_100)
      atBox.send(VILLAGE_MSG.donate, { amount: 100 })
      expect((await gifts.next()).refusal).toBe('not-enough-money')
      // An amount the box does not take gets no answer and changes nothing.
      atBox.send(VILLAGE_MSG.donate, { amount: 5 })
      expect(store.getPlayer(ana.id)!).toMatchObject({ donated: 1_100, wallet: { reis: 50 } })
      expect(store.getWorldDoc<VillageDoc>(VILLAGE_DOC_KEY)!.donated).toBe(villageBefore + 1_100)
      // Everyone in the village sees the village's total.
      await until(() => stateOf(ruiVillage).donated === villageBefore + 1_100)
      // Golden Book (#175): the first gift that takes her own total past a tier writes her name, which every reader sees.
      expect(first.goldenTier).toBeUndefined()
      store.getPlayer(ana.id)!.wallet.reis = 10_000
      atBox.send(VILLAGE_MSG.donate, { amount: 10_000 })
      expect((await gifts.next()).goldenTier).toBe(goldenTierOf(11_100))
      const pages = inbox<GoldenBookReply>(ruiVillage, VILLAGE_MSG.goldenBook)
      ruiVillage.send(VILLAGE_MSG.readGoldenBook)
      const page = await pages.next()
      expect(page.lines).toContainEqual({ name: 'AnaDoa', tier: goldenTierOf(11_100) })
      expect(page.own).toBeNull()
      await atBox.leave()
      await ruiVillage.leave()
      clockShiftMs = before
    },
    TIMEOUT_MS,
  )

  it(
    "posts the day's orders on the mural and takes a delivery at night, only by the board (#194)",
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(2)
      const eva = await newFarmer('EvaMural', 'Sítio da Eva')
      const board = orderBoardOf(maps.village)!
      const arrival = maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
      store.getPlayer(eva.id)!.location = { mapId: MAP_ID.village, ...arrival }

      const atGate = await joinRoom(eva.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const replies = inbox<OrdersReply>(atGate, VILLAGE_MSG.orders)
      atGate.send(VILLAGE_MSG.readOrders)
      const { list } = (await replies.next()).doc.orders
      expect(list).toHaveLength(ORDERS.perDay)
      // Read again: the same orders until 05:00.
      atGate.send(VILLAGE_MSG.readOrders)
      expect((await replies.next()).doc.orders.list).toEqual(list)
      const order = list[0]!
      store.getPlayer(eva.id)!.inventory.push({ itemId: order.itemId, quality: 0, qty: order.qty })
      atGate.send(VILLAGE_MSG.deliverOrder, { index: 0 })
      expect((await replies.next()).refusal).toBe('too-far')
      await atGate.leave()

      store.getPlayer(eva.id)!.location = { mapId: MAP_ID.village, x: board.position.x, y: board.position.y + 1 }
      const atBoard = await joinRoom(eva.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const answers = inbox<OrdersReply>(atBoard, VILLAGE_MSG.orders)
      const reis = store.getPlayer(eva.id)!.wallet.reis
      atBoard.send(VILLAGE_MSG.deliverOrder, { index: 0 })
      const delivered = await answers.next()
      // At 02:00 the NPC sleeps: the line is a note left on the mural.
      expect(delivered.delivered).toMatchObject({
        index: 0,
        reis: order.pay,
        xpGain: { xp: orderXp(store.getPlayer(eva.id)!.progress.level) },
        note: true,
      })
      expect(delivered.doc.orders.list[0]!.done).toBe(true)
      expect(store.getPlayer(eva.id)!.wallet.reis).toBe(reis + order.pay)
      atBoard.send(VILLAGE_MSG.deliverOrder, { index: 0 })
      expect((await answers.next()).refusal).toBe(ORDER_REFUSAL.delivered)
      await atBoard.leave()
      clockShiftMs = before
    },
    TIMEOUT_MS,
  )

  it(
    'buys a permanent recipe only beside Cida and collects a finished machine once after reconnect (#244)',
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(11)
      const owner = await newFarmer('ClaraTorno', 'Sítio do Torno')
      const doc = store.getPlayer(owner.id)!
      doc.progress.level = 22
      doc.wallet.reis = 16000
      doc.location = { mapId: MAP_ID.village, ...maps.village.spawns.get(MAP_SPAWN.villageFromFarm)! }
      let room = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      try {
        const far = inbox<RecipeResultReply>(room, VILLAGE_MSG.recipeResult)
        room.send(VILLAGE_MSG.comprarReceita, { machine: 'moedor' })
        expect((await far.next()).refusal).toBe('forja-fechada')
        await room.leave()
        const post = maps.village.spawns.get(npcSpawn('cida', 'posto'))!
        doc.location = { mapId: MAP_ID.village, x: post.x, y: post.y + 1 }
        room = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
        const answers = inbox<RecipeResultReply>(room, VILLAGE_MSG.recipeResult)
        for (const machine of ['constructor', 'moedor', 'moedor']) room.send(VILLAGE_MSG.comprarReceita, { machine })
        expect((await answers.next()).refusal).toBeUndefined()
        expect((await answers.next()).refusal).toBe('no-maximo')
        expect(doc.wallet.reis).toBe(8000)
        expect(doc.recipes).toEqual(['moedor'])
        await room.leave()
        doc.layout.placed.push({
          id: doc.layout.nextPlacedId++,
          frame: WORKBENCH_FRAME,
          position: { x: 14.5, y: 26.5 },
          map: MAP_ID.farm,
        })
        doc.location = { mapId: MAP_ID.farm, x: 14.5, y: 28.5 }
        for (const [id, n] of Object.entries({ lenha: 20, pedra: 10, 'barra-cobre': 2 })) addItem(doc.inventory, id, n)
        room = await joinRoom(owner.cookie)
        const denied = inbox<RefusedMessage>(room, FARM_MSG.refused)
        room.send(FARM_MSG.command, { seq: 1, command: { type: 'construirMaquina', machine: 'moedor' } })
        room.send(FARM_MSG.command, { seq: 2, command: { type: 'pegarMaquina' } })
        expect(await denied.next()).toMatchObject({ seq: 2, refusal: 'too-soon' })
        expect(doc.bench?.machine).toBe('moedor')
        await room.leave()
        clockShiftMs += 2 * HOUR_MS + 1000
        room = await joinRoom(owner.cookie)
        const duplicate = inbox<RefusedMessage>(room, FARM_MSG.refused)
        for (const seq of [1, 2]) room.send(FARM_MSG.command, { seq, command: { type: 'pegarMaquina' } })
        expect(await duplicate.next()).toMatchObject({ seq: 2, refusal: 'locked' })
        expect(countOf(doc.inventory, 'moedor')).toBe(1)
        expect(doc.bench).toBeNull()
      } finally {
        clockShiftMs = before
        await room.leave()
      }
    },
    TIMEOUT_MS,
  )

  it(
    "takes a tool up a tier at Dona Cida's forge by day, only beside her, for réis and bars (#170)",
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(11)
      const smith = await newFarmer('Ferreira', 'Sítio do Ferreira')
      const doc = store.getPlayer(smith.id)!
      doc.progress.level = 6
      doc.wallet.reis = 1_000
      doc.inventory.push({ itemId: 'barra-cobre', quality: 0, qty: 3 })
      const post = maps.village.spawns.get(npcSpawn('cida', 'posto'))!
      const arrival = maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
      doc.location = { mapId: MAP_ID.village, ...arrival }

      // Far from her: refused, nothing taken.
      const far = await joinRoom(smith.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const farAnswers = inbox<ForgeResultReply>(far, VILLAGE_MSG.forgeResult)
      far.send(VILLAGE_MSG.forgeUpgrade, { tool: 'regador' })
      expect((await farAnswers.next()).refusal).toBe('forja-fechada')
      await far.leave()

      // Beside her: the can goes bronze; a tool she does not forge gets no answer.
      doc.location = { mapId: MAP_ID.village, x: post.x, y: post.y + 1 }
      const near = await joinRoom(smith.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const answers = inbox<ForgeResultReply>(near, VILLAGE_MSG.forgeResult)
      near.send(VILLAGE_MSG.forgeUpgrade, { tool: 'vara' })
      near.send(VILLAGE_MSG.forgeUpgrade, { tool: 'regador' })
      const done = await answers.next()
      expect(done).toMatchObject({ tool: 'regador', tier: 1 })
      expect(done.refusal).toBeUndefined()
      expect(store.getPlayer(smith.id)!).toMatchObject({ wallet: { reis: 0 }, tools: { canCharges: 20 } })
      // The next tier waits for Nível 13.
      near.send(VILLAGE_MSG.forgeUpgrade, { tool: 'regador' })
      expect((await answers.next()).refusal).toBe('nivel')
      await near.leave()
      clockShiftMs = before
    },
    TIMEOUT_MS,
  )

  it(
    'orders a tool and leaves ore at night on the board at the forge door, and finds both at home in the morning (#171, #173)',
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(22)
      const smith = await newFarmer('Noturna', 'Sítio da Noturna')
      const doc = store.getPlayer(smith.id)!
      doc.progress.level = 8
      doc.wallet.reis = 1_500
      doc.inventory.push({ itemId: 'barra-cobre', quality: 0, qty: 3 }, { itemId: 'minerio-prata', quality: 0, qty: 5 })
      const board = forgeBoardOf(maps.village)!
      doc.location = { mapId: MAP_ID.village, x: board.position.x, y: board.position.y + 1 }

      // The village is closed, the board takes the order: paid now, the hoe still iron.
      const room = await joinRoom(smith.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const answers = inbox<ForgeResultReply>(room, VILLAGE_MSG.forgeResult)
      room.send(VILLAGE_MSG.forgeUpgrade, { tool: 'enxada' })
      expect((await answers.next()).refusal).toBe('forja-fechada')
      room.send(VILLAGE_MSG.forgeOrder, { tool: 'enxada' })
      const ordered = await answers.next()
      expect(ordered).toMatchObject({ tool: 'enxada', kind: 'order', tier: 0 })
      expect(ordered.refusal).toBeUndefined()
      expect(doc.wallet.reis).toBe(0)
      expect(countOf(doc.inventory, 'barra-cobre')).toBe(0)
      room.send(VILLAGE_MSG.forgeOrder, { tool: 'enxada' })
      expect((await answers.next()).refusal).toBe('encomendada')
      // Ore to smelt: her anvil is closed at night, the board takes it and the ore leaves the Bolsa now (one stays).
      const smelts = inbox<SmeltResultReply>(room, VILLAGE_MSG.smeltResult)
      room.send(VILLAGE_MSG.forgeSmelt, { ore: 'minerio-prata', bars: 2, at: 'anvil' })
      expect((await smelts.next()).refusal).toBe('forja-fechada')
      room.send(VILLAGE_MSG.forgeSmelt, { ore: 'minerio-prata', bars: 3, at: 'board' })
      expect((await smelts.next()).refusal).toBe('falta-minerio')
      room.send(VILLAGE_MSG.forgeSmelt, { ore: 'minerio-prata', bars: 2, at: 'board' })
      expect((await smelts.next()).refusal).toBe('faltam-reis')
      doc.wallet.reis = smeltPrice('minerio-prata', 2)
      room.send(VILLAGE_MSG.forgeSmelt, { ore: 'minerio-prata', bars: 2, at: 'board' })
      expect((await smelts.next()).refusal).toBeUndefined()
      expect(countOf(doc.inventory, 'minerio-prata')).toBe(1)
      expect(doc.wallet.reis).toBe(0)
      // What she makes besides tools goes the same way: only from where the player stands, and what is no craft of hers is
      // not even answered.
      const crafts = inbox<CraftResultReply>(room, VILLAGE_MSG.craftResult)
      const { itemId, level, reis, materials } = forgeCraftOf(RARE_ID.lantern)!
      doc.progress.level = level
      doc.wallet.reis = reis
      for (const material of materials) addItem(doc.inventory, material.itemId, material.qty)
      room.send(VILLAGE_MSG.forgeCraft, { itemId: RARE_ID.nest, at: 'board' })
      room.send(VILLAGE_MSG.forgeCraft, { itemId, at: 'anvil' })
      expect((await crafts.next()).refusal).toBe('forja-fechada')
      room.send(VILLAGE_MSG.forgeCraft, { itemId, at: 'board' })
      expect(await crafts.next()).toMatchObject({ itemId, at: 'board', doc: { wallet: { reis: 0 } } })
      expect(doc.forge.crafts).toHaveLength(1)
      await room.leave()

      // After 05:00, home on the farm: the joining tick puts the hoe and the bars in the mailbox.
      clockShiftMs = untilBrazilHour(6)
      doc.location = { mapId: 'farm', ...world.map.spawns.get(MAP_SPAWN.farmFromVillage)! }
      const farm = await joinRoom(smith.cookie)
      const applied = inbox<AppliedCommand>(farm, FARM_MSG.applied)
      await applied.next() // the joining tick
      expect(doc.forge).toEqual({ orders: [], smelts: [], crafts: [] })
      expect(doc.tools.tiers.enxada).toBe(0)
      expect(countOf(doc.inventory, 'barra-prata')).toBe(0)
      expect(doc.mailbox).toContainEqual(
        expect.objectContaining({
          from: 'cida',
          readAt: null,
          attachments: [
            expect.objectContaining({ itemId: 'enxada', tier: 1 }),
            expect.objectContaining({ itemId: 'barra-prata', qty: 2 }),
            expect.objectContaining({ itemId: RARE_ID.lantern, qty: 1 }),
          ],
        }),
      )
      await farm.leave()
      clockShiftMs = before
    },
    TIMEOUT_MS,
  )

  it(
    'takes a prepaid order only at Ana’s own board, including overnight with the village closed',
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(22)
      try {
        const fisher = await newFarmer('Embarque', 'Sitio da Boia')
        const doc = store.getPlayer(fisher.id)!
        doc.progress.level = 18
        doc.wallet.reis = 500
        const request = { itemId: 'isca-boa', qty: 2, price: 1, atBoard: true }
        for (const board of [forgeBoardOf(maps.village)!, orderBoardOf(maps.village)!]) {
          doc.location = { mapId: MAP_ID.village, x: board.position.x, y: board.position.y + 1 }
          const far = await joinRoom(fisher.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
          const results = inbox<FishingGearReply>(far, FARM_MSG.fishingGearResult)
          far.send(VILLAGE_MSG.orderFishingGear, request)
          expect((await results.next()).refusal).toBe('away')
          await far.leave()
        }
        const board = fishingBoardOf(maps.village)!
        doc.location = { mapId: MAP_ID.village, x: board.position.x, y: board.position.y + 1 }
        const room = await joinRoom(fisher.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
        const answers = inbox<FishingGearReply>(room, FARM_MSG.fishingGearResult)
        room.send(VILLAGE_MSG.buyFishingGear, request)
        expect((await answers.next()).refusal).toBe('away')
        room.send(VILLAGE_MSG.orderFishingGear, request)
        expect((await answers.next()).refusal).toBeUndefined()
        room.send(VILLAGE_MSG.orderFishingGear, request)
        expect((await answers.next()).refusal).toBe('ordered')
        expect(doc.wallet.reis).toBe(450)
        expect(countOf(doc.inventory, 'isca-boa')).toBe(0)
        await room.leave()
        clockShiftMs = untilBrazilHour(5)
        doc.location = { mapId: MAP_ID.farm, ...world.map.spawns.get(MAP_SPAWN.farmFromVillage)! }
        const home = await joinRoom(fisher.cookie)
        const applied = inbox<AppliedCommand>(home, FARM_MSG.applied)
        await applied.next()
        expect(doc.wallet.reis).toBe(450)
        expect(countOf(doc.inventory, 'isca-boa')).toBe(0)
        expect(doc.fishing.orders).toEqual([])
        expect(doc.mailbox).toContainEqual(
          expect.objectContaining({
            from: 'ana',
            readAt: null,
            attachments: [expect.objectContaining({ itemId: 'isca-boa', qty: 2 })],
          }),
        )
        await home.leave()
      } finally {
        clockShiftMs = before
      }
    },
    TIMEOUT_MS,
  )

  it(
    'keeps Pandora’s sighting personal and outside the catch table, even on a replayed reply',
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(10)
      try {
        const owner = await newFarmer('Ponte', 'Sítio da Ponte')
        const doc = store.getPlayer(owner.id)!
        const post = maps.village.spawns.get(npcSpawn('ana', 'posto'))!
        const beside = { mapId: MAP_ID.village, x: post.x, y: post.y + 1 }
        doc.location = beside
        doc.repairs.ponte = 1
        doc.fishing.album.pintado = { caught: 0, bestCm: 0, bestQuality: 0 }
        doc.story.seen.push('ana:primeira-lata', 'ana:pintado:tres')
        const village = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
        const reply = inbox<NpcSaidReply>(village, VILLAGE_MSG.said)
        village.send(VILLAGE_MSG.talk, { npc: 'ana', tip: true })
        await reply.next()
        expect(doc.story.seen).not.toContain(PANDORA.clue)
        // A sighting does not qualify. Chat moves past the locked clue.
        village.send(VILLAGE_MSG.talk, { npc: 'ana' })
        expect((await reply.next()).line).toBe(8)
        expect(doc.story.seen).not.toContain(PANDORA.clue)
        expect(doc.story.seen).toContain('ana:pintado:quatro')
        doc.fishing.album.pintado = { caught: 1, bestCm: 102, bestQuality: 1 }
        village.send(VILLAGE_MSG.talk, { npc: 'ana' })
        expect((await reply.next()).line).toBe(7)
        expect(doc.story.seen).toContain(PANDORA.clue)
        await village.leave()
        const fishing = structuredClone(doc.fishing)
        doc.location = { mapId: MAP_ID.river, ...bankOf(maps.river) }
        const bank = await joinRoom(owner.cookie, undefined, RIVER_ROOM_JOIN_PATH)
        bank.send(RIVER_WITNESS)
        await bank.leave()
        expect(doc.story.seen).not.toContain(PANDORA.witnessed)
        doc.location = { mapId: MAP_ID.river, ...maps.river.spawns.get(RIVER_SPAWN.fromFarm)! }
        const river = await joinRoom(owner.cookie, undefined, RIVER_ROOM_JOIN_PATH)
        river.send(RIVER_WITNESS)
        river.send(RIVER_WITNESS)
        await until(() => doc.story.seen.includes(PANDORA.witnessed))
        await river.leave()
        expect(doc.story.seen.filter((key) => key === PANDORA.witnessed)).toHaveLength(1)
        expect(doc.fishing).toEqual(fishing)
        doc.location = beside
        const back = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
        const end = inbox<NpcSaidReply>(back, VILLAGE_MSG.said)
        back.send(VILLAGE_MSG.talk, { npc: 'ana' })
        expect((await end.next()).pandoraEnding).toBe(true)
        back.send(VILLAGE_MSG.talk, { npc: 'ana' })
        expect((await end.next()).line).toBe(9)
        await back.leave()
      } finally {
        clockShiftMs = before
      }
    },
    TIMEOUT_MS,
  )

  it(
    'sells gear beside Ana by day, equips owned rods and gives one can across visits (#328)',
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(10)
      try {
        const owner = await newFarmer('Caniço', 'Sítio do Caniço')
        const doc = store.getPlayer(owner.id)!
        doc.progress.level = 12
        doc.wallet.reis = 9000
        const itemId = 'ferramenta-vara-bronze'
        const arrival = maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
        doc.location = { mapId: MAP_ID.village, ...arrival }
        const far = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
        const distant = inbox<FishingGearReply>(far, FARM_MSG.fishingGearResult)
        far.send(VILLAGE_MSG.buyFishingGear, { itemId, qty: 1, atPost: true })
        expect((await distant.next()).refusal).toBe('away')
        await far.leave()
        const post = maps.village.spawns.get(npcSpawn('ana', 'posto'))!
        doc.location = { mapId: MAP_ID.village, x: post.x, y: post.y + 1 }
        const room = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
        const answers = inbox<FishingGearReply>(room, FARM_MSG.fishingGearResult)
        const speech = inbox<NpcSaidReply>(room, VILLAGE_MSG.said)
        room.send(VILLAGE_MSG.talk, { npc: 'ana', tip: true })
        expect((await speech.next()).primeiraLata).toBeUndefined()
        room.send(VILLAGE_MSG.talk, { npc: 'ana' })
        expect((await speech.next()).primeiraLata).toBe(true)
        expect(countOf(doc.inventory, 'isca-minhoca')).toBe(10)
        room.send(VILLAGE_MSG.buyFishingGear, { itemId, qty: 1, price: 0 })
        expect((await answers.next()).doc.wallet.reis).toBe(5000)
        room.send(VILLAGE_MSG.buyFishingGear, { itemId, qty: 1 })
        expect((await answers.next()).refusal).toBe('owned')
        room.send(FARM_MSG.equipFishingGear, { itemId })
        expect((await answers.next()).doc.tools.tiers.vara).toBe(1)
        room.send(VILLAGE_MSG.buyFishingGear, { itemId: 'isca-viva', qty: 5 })
        expect((await answers.next()).doc.wallet.reis).toBe(4985)
        await room.leave()
        const again = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
        const second = inbox<NpcSaidReply>(again, VILLAGE_MSG.said)
        again.send(VILLAGE_MSG.talk, { npc: 'ana' })
        const line = await second.next()
        expect(line.primeiraLata).toBeUndefined()
        expect(line.line).toBe(0)
        expect(countOf(doc.inventory, 'isca-minhoca')).toBe(10)
        expect(countOf(doc.inventory, itemId)).toBe(1)
        expect(doc.tools.tiers.vara).toBe(1)
        await again.leave()
        clockShiftMs = untilBrazilHour(21)
        const night = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
        const late = inbox<FishingGearReply>(night, FARM_MSG.fishingGearResult)
        night.send(VILLAGE_MSG.buyFishingGear, { itemId: 'isca-viva', qty: 1, atPost: true })
        expect((await late.next()).refusal).toBe('away')
        await night.leave()
      } finally {
        clockShiftMs = before
      }
    },
    TIMEOUT_MS,
  )

  it(
    'buys decorations at the server price only beside Tio Cedinho at his post (#280)',
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(10)
      const owner = await newFarmer('Florista', 'Sítio das Flores')
      const doc = store.getPlayer(owner.id)!
      doc.progress.level = 2
      doc.wallet.reis = 40
      const id = 'canteiro-de-margaridas'
      const arrival = maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
      doc.location = { mapId: MAP_ID.village, ...arrival }
      const far = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const farAnswers = inbox<DecorationResultReply>(far, VILLAGE_MSG.decorationResult)
      far.send(VILLAGE_MSG.buyDecoration, { id, atCarpentry: true })
      expect((await farAnswers.next()).refusal).toBe(DECORATION_REFUSAL.away)
      expect(doc.wallet.reis).toBe(40)
      await far.leave()

      const post = maps.village.spawns.get(npcSpawn('cedinho', 'posto'))!
      doc.location = { mapId: MAP_ID.village, x: post.x, y: post.y + 1 }
      const near = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      // His tale goes on from line to line; asking about the weather leaves it where it was.
      const speech = inbox<NpcSaidReply>(near, VILLAGE_MSG.said)
      near.send(VILLAGE_MSG.talk, { npc: 'cedinho' })
      expect((await speech.next()).line).toBe(0)
      near.send(VILLAGE_MSG.talk, { npc: 'cedinho', forecast: true })
      expect((await speech.next()).prediction).toBeDefined()
      near.send(VILLAGE_MSG.talk, { npc: 'cedinho' })
      expect((await speech.next()).line).toBe(1)
      const answers = inbox<DecorationResultReply>(near, VILLAGE_MSG.decorationResult)
      near.send(VILLAGE_MSG.buyDecoration, { id: 'milho' })
      for (const qty of [0, -2, 1.5, '2', null]) near.send(VILLAGE_MSG.buyDecoration, { id, qty })
      near.send(VILLAGE_MSG.buyDecoration, { id, reis: 0, qty: 99 })
      expect((await answers.next()).refusal).toBe(DECORATION_REFUSAL.coins)
      expect(doc.wallet.reis).toBe(40)
      near.send(VILLAGE_MSG.buyDecoration, { id, reis: 0, qty: 2 })
      const result = await answers.next()
      expect(result.id).toBe(id)
      expect(result.qty).toBe(2)
      expect(result.refusal).toBeUndefined()
      expect(result.doc.wallet.reis).toBe(0)
      expect(countOf(result.doc.inventory, id)).toBe(2)
      expect(doc.wallet.reis).toBe(0)
      expect(countOf(doc.inventory, id)).toBe(2)
      await near.leave()

      clockShiftMs = untilBrazilHour(21)
      const night = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const nightAnswers = inbox<DecorationResultReply>(night, VILLAGE_MSG.decorationResult)
      night.send(VILLAGE_MSG.buyDecoration, { id, now: result.serverTime })
      expect((await nightAnswers.next()).refusal).toBe(DECORATION_REFUSAL.away)
      expect(doc.wallet.reis).toBe(0)
      expect(countOf(doc.inventory, id)).toBe(2)
      await night.leave()
      clockShiftMs = before
    },
    TIMEOUT_MS,
  )

  it(
    'rejects generic bica orders, then checks the selected pipe extension before charging on the farm',
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(10)
      const owner = await newFarmer('Bicas', 'Bicas da Serra')
      const doc = store.getPlayer(owner.id)!
      const level = REPAIRS.bica[2]!
      doc.progress.level = level.nivel
      doc.wallet.reis = level.reis
      doc.repairs.bica = 2
      doc.garden = { cols: 5, rows: 5 }
      for (const [id, qty] of [
        ['lenha', level.wood],
        ['pedra', level.stone],
      ] as const)
        for (let n = qty; n > 0; n -= 99) addItem(doc.inventory, id, Math.min(n, 99))
      doc.layout.placed.push({
        id: doc.layout.nextPlacedId++,
        frame: 'bau',
        map: 'farm',
        position: { x: 21.5, y: 15.5 },
      })
      const post = maps.village.spawns.get(npcSpawn('cedinho', 'posto'))!
      doc.location = { mapId: MAP_ID.village, x: post.x, y: post.y + 1 }
      const near = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      try {
        const answers = inbox<RepairResultReply>(near, VILLAGE_MSG.repairResult)
        near.send(VILLAGE_MSG.orderRepair, { repair: 'bica' })
        expect((await answers.next()).refusal).toBe(REPAIR_REFUSAL.away)
        expect(doc.builds).toHaveLength(0)
        expect(doc.wallet.reis).toBe(level.reis)
        expect(countOf(doc.inventory, 'lenha')).toBe(level.wood)
        expect(countOf(doc.inventory, 'pedra')).toBe(level.stone)
      } finally {
        await near.leave()
      }
      doc.location = { mapId: MAP_ID.farm, x: 17.5, y: 16.5 }
      const room = await joinRoom(owner.cookie)
      try {
        const denied = inbox<RefusedMessage>(room, FARM_MSG.refused)
        const applied = inbox<AppliedCommand>(room, FARM_MSG.applied)
        const command = { type: 'bica', garden: 'first', level: 3 }
        room.send(FARM_MSG.command, { seq: 1, command })
        expect(await denied.next()).toMatchObject({ seq: 1, refusal: FARM_REFUSAL.spotTaken })
        expect(doc.wallet.reis).toBe(level.reis)
        doc.layout.placed = []
        room.send(FARM_MSG.command, { seq: 2, command })
        let response = await applied.next()
        while (response.seq === undefined) response = await applied.next()
        expect(response.seq).toBe(2)
        expect(doc.wallet.reis).toBe(0)
        expect(doc.builds[0]?.what).toEqual({ repair: 'bica', garden: 'first', level: 3 })
      } finally {
        clockShiftMs = before
        await room.leave()
      }
    },
    TIMEOUT_MS,
  )

  it(
    'takes a work and its place beside Tio in the village, and an open farm shows the site at once, friends stepping off it',
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(10)
      const owner = await newFarmer('Nico', 'Casa do Nico')
      const guest = await newFarmer('Marisa', 'Casa da Marisa')
      const doc = store.getPlayer(owner.id)!
      const { nivel, reis } = PLACED_BUILDS[BUILD_ID.coop4]
      const [station] = REPAIRS.estacao
      doc.progress.level = Math.max(nivel, station!.nivel)
      doc.wallet.reis = reis + station!.reis
      addItem(doc.inventory, 'lenha', 60)
      addItem(doc.inventory, 'pedra', 40)
      const post = maps.village.spawns.get(npcSpawn('cedinho', 'posto'))!
      doc.location = { mapId: MAP_ID.village, ...maps.village.spawns.get(MAP_SPAWN.villageFromFarm)! }
      const position = { x: 22.5, y: 33.5 }
      const order = { what: BUILD_ID.coop4, position }
      const far = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const farAnswers = inbox<BuildResultReply>(far, VILLAGE_MSG.buildResult)
      far.send(VILLAGE_MSG.orderBuild, order)
      expect((await farAnswers.next()).refusal).toBe(REPAIR_REFUSAL.away)
      await far.leave()

      doc.location = { mapId: MAP_ID.village, x: post.x, y: post.y + 1 }
      const room = await joinRoom(owner.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const visitor = await joinRoom(guest.cookie, 'Casa do Nico')
      const friend = () => stateOf(visitor).farmers.get(visitor.sessionId)!
      try {
        await until(() => stateOf(visitor).farmers?.size === 1)
        for (const x of [12, 15.5, 18.5, 20.5, 22.5]) {
          clockShiftMs += 1200
          visitor.send(FARM_MSG.move, { x, y: position.y, facing: 'right', moving: true })
          await until(() => Math.hypot(friend().x - x, friend().y - position.y) < 0.02)
        }
        const answers = inbox<BuildResultReply>(room, VILLAGE_MSG.buildResult)
        const taken = world.map.pieces.find((p) => p.piece === FARM_PIECE.house)!.position
        room.send(VILLAGE_MSG.orderBuild, { what: BUILD_ID.coop4, position: taken })
        expect((await answers.next()).refusal).toBe(FARM_REFUSAL.spotTaken)
        expect(doc).toMatchObject({ builds: [], wallet: { reis: reis + station!.reis } })
        // The station's place is shown too: it is never ordered as a repair.
        const repairs = inbox<RepairResultReply>(room, VILLAGE_MSG.repairResult)
        room.send(VILLAGE_MSG.orderRepair, { repair: REPAIR_ID.estacao })
        expect((await repairs.next()).refusal).toBe(REPAIR_REFUSAL.away)

        room.send(VILLAGE_MSG.orderBuild, order)
        expect(await answers.next()).toMatchObject({ what: BUILD_ID.coop4, line: expect.any(Number) })
        expect(doc.wallet.reis).toBe(station!.reis)
        expect(totalOf(doc.inventory, 'lenha')).toBe(0)
        await until(() => stateOf(visitor).layout.includes('galinheiro_4') && stateOf(visitor).job.includes('coop-4'))
        const coop = pieceOf(world.map, doc.layout, { placed: doc.layout.placed[0]!.id })!
        await until(() => !isPointInPolygon(friend().x, friend().y, coop.footprint))
      } finally {
        clockShiftMs = before
        await visitor.leave()
        await room.leave()
      }
    },
    TIMEOUT_MS,
  )

  it(
    'takes a repair order only beside Tio Cedinho at the carpentry by day, one job at a time, and the next as soon as he is back (#446, #273)',
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(10)
      const nephew = await newFarmer('Sobrinha', 'Sítio da Sobrinha')
      const doc = store.getPlayer(nephew.id)!
      const casinha = REPAIRS.casinha[0]!
      doc.progress.level = casinha.nivel
      doc.wallet.reis = casinha.reis + 100
      addItem(doc.inventory, 'lenha', casinha.wood + 5, 0)
      const post = maps.village.spawns.get(npcSpawn('cedinho', 'posto'))!
      const arrival = maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
      doc.location = { mapId: MAP_ID.village, ...arrival }

      // Far from him: refused and nothing taken, even when the client says it stands at the carpentry.
      const far = await joinRoom(nephew.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const farAnswers = inbox<RepairResultReply>(far, VILLAGE_MSG.repairResult)
      far.send(VILLAGE_MSG.orderRepair, { repair: 'casinha', atCarpentry: true })
      expect((await farAnswers.next()).refusal).toBe(REPAIR_REFUSAL.away)
      expect(doc.wallet.reis).toBe(casinha.reis + 100)
      await far.leave()

      // Beside him: the table's réis and wood go at once, one job starts, and he says a line.
      doc.location = { mapId: MAP_ID.village, x: post.x, y: post.y + 1 }
      const near = await joinRoom(nephew.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const answers = inbox<RepairResultReply>(near, VILLAGE_MSG.repairResult)
      near.send(VILLAGE_MSG.orderRepair, { repair: 'not-a-repair' })
      near.send(VILLAGE_MSG.orderRepair, { repair: 'casinha' })
      const taken = await answers.next()
      expect(taken.refusal).toBeUndefined()
      expect(taken.line).toEqual(expect.any(Number))
      expect(doc.wallet.reis).toBe(100)
      expect(countOf(doc.inventory, 'lenha')).toBe(5)
      expect(doc.builds).toEqual([expect.objectContaining({ what: { repair: 'casinha', level: 1 } })])
      // His job takes him off to the farm: for this player he is not in the village until it is done.
      doc.progress.level = REPAIRS.ponte[0]!.nivel
      near.send(VILLAGE_MSG.orderRepair, { repair: 'ponte' })
      expect((await answers.next()).refusal).toBe(REPAIR_REFUSAL.away)
      const lines = inbox<NpcSaidReply>(near, VILLAGE_MSG.said)
      near.send(VILLAGE_MSG.talk, { npc: 'cedinho', forecast: true })
      const sales = inbox<DecorationResultReply>(near, VILLAGE_MSG.decorationResult)
      near.send(VILLAGE_MSG.buyDecoration, { id: 'canteiro-de-margaridas' })
      expect((await sales.next()).refusal).toBe(REPAIR_REFUSAL.away)
      // The job over, he is back with no trip home: his first answer is a line, as nobody answered while he was away.
      clockShiftMs = untilBrazilHour(13)
      near.send(VILLAGE_MSG.talk, { npc: 'cedinho' })
      expect((await lines.next()).line).toEqual(expect.any(Number))
      // And he takes the next job right there: only the réis are missing. The farm still has its celebration to play.
      await until(() => doc.builds.length === 0)
      near.send(VILLAGE_MSG.orderRepair, { repair: 'ponte' })
      expect((await answers.next()).refusal).toBe(REPAIR_REFUSAL.coins)
      expect(doc.repairs.casinha).toBe(1)
      expect(doc.buildDeliveries).toEqual([expect.objectContaining({ what: { repair: 'casinha', level: 1 } })])
      await near.leave()

      // At night he is home: refused beside his post too.
      clockShiftMs = untilBrazilHour(21)
      const night = await joinRoom(nephew.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      const nightAnswers = inbox<RepairResultReply>(night, VILLAGE_MSG.repairResult)
      night.send(VILLAGE_MSG.orderRepair, { repair: 'ponte' })
      expect((await nightAnswers.next()).refusal).toBe(REPAIR_REFUSAL.away)
      await night.leave()

      // Back on the farm, the doghouse is there and done only once.
      doc.location = { mapId: 'farm', ...world.map.spawns.get(MAP_SPAWN.farmFromVillage)! }
      const farm = await joinRoom(nephew.cookie)
      const applied = inbox<AppliedCommand>(farm, FARM_MSG.applied)
      await applied.next() // the joining tick
      expect(doc.repairs.casinha).toBe(1)
      expect(doc.builds).toEqual([])
      await farm.leave()
      clockShiftMs = before
    },
    TIMEOUT_MS,
  )

  it(
    'keeps a visitor who closes the game on the farm for a while, still catchable, and gives them the same farmer back',
    async () => {
      const owner = await newFarmer('NoraSome', 'Sítio da Fuga')
      const guest = await newFarmer('GuiSome', 'Sítio do Gui volta')
      const doc = store.getPlayer(owner.id)!
      const thief = store.getPlayer(guest.id)!
      const room = await joinRoom(owner.cookie)
      const visitors = inbox<VisitorNotice>(room, FARM_MSG.visitor)
      const heard = inbox<TheftNotice>(room, FARM_MSG.theft)
      const state = matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
      const guests = () => [...state.farmers.values()].filter((farmer) => farmer.playerId === guest.id)
      let visit = await joinRoom(guest.cookie, 'Sítio da Fuga')
      expect((await visitors.next()).event).toBe('arrived')

      // A few steps in from the gate, with a harvest in hand, the browser closes.
      const gate = guests()[0]!
      const spot = { x: gate.x, y: gate.y - 0.5 }
      visit.send(FARM_MSG.move, { ...spot, facing: 'up', moving: true })
      await until(() => guests()[0]!.y === spot.y)
      thief.steal.visit!.last = { itemId: 'rabanete', qty: 1, quality: 3, u: 1, v: 1, reported: false }
      await closeBrowser(visit)
      expect(guests()).toEqual([expect.objectContaining({ ...spot, moving: false })])

      // Back at once, with no farm named (the game reopened): the same place, one farmer, and no news for the owner.
      visit = await joinRoom(guest.cookie)
      expect(guests()).toEqual([expect.objectContaining({ ...spot, facing: 'up' })])
      expect(state.farmers.has(visit.sessionId)).toBe(true)
      expect(visitors.count).toBe(0)

      // Closing is no way out: the owner still reaches them and takes the harvest back.
      await closeBrowser(visit)
      const [sessionId] = [...state.farmers.entries()].find(([, farmer]) => farmer.playerId === guest.id)!
      Object.assign(state.farmers.get(room.sessionId)!, spot)
      room.send(FARM_MSG.catchThief, { sessionId })
      expect(await heard.next()).toMatchObject({ event: THEFT_EVENT.caught, recovered: 'bag', qty: 1 })
      expect(countOf(doc.inventory, 'rabanete', 3)).toBe(1)
      expect(thief.steal.visit).toMatchObject({ caught: true, ...spot })

      // The seat runs out: they leave the farm, and much later the game still opens where they stood.
      notices.endSeats(guest.id)
      expect((await visitors.next()).event).toBe('left')
      expect(guests()).toEqual([])
      visit = await joinRoom(guest.cookie)
      expect(guests()).toEqual([expect.objectContaining(spot)])
      await visit.leave()
      await room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'resumes all reserved loot after a disconnect without cashing it out',
    async () => {
      const owner = await newFarmer('Celia', 'Sitio Celia')
      const guest = await newFarmer('Teo', 'Sitio Teo')
      const doc = store.getPlayer(guest.id)!
      const entrance = world.map.spawns.get(MAP_SPAWN.farmFromVillage)!
      doc.steal.visit = {
        ownerId: owner.id,
        farm: 'Sitio Celia',
        x: entrance.x,
        y: entrance.y,
        caught: false,
        thefts: 1,
        earlier: [{ itemId: 'rabanete', qty: 1, quality: 2 }],
        last: { itemId: 'cenoura', qty: 1, quality: 3, u: 1, v: 1, reported: false },
      }
      for (let connection = 0; connection < 2; connection++) {
        const room = await joinRoom(guest.cookie)
        await until(() => stateOf(room).thieves?.get(room.sessionId) === true)
        expect(doc.steal.visit?.earlier).toHaveLength(1)
        expect(doc.steal.visit?.last?.itemId).toBe('cenoura')
        expect(countOf(doc.inventory, 'rabanete', 2)).toBe(0)
        expect(countOf(doc.inventory, 'cenoura', 3)).toBe(0)
        await room.leave()
      }
    },
    TIMEOUT_MS,
  )

  it(
    "takes a visitor out through a friend's gate back to the trail in front of it, only when they stand at it",
    async () => {
      const host = await newFarmer('Iara', 'Sítio da Iara')
      const guest = await newFarmer('Otto', 'Sítio do Otto')
      // The guest left the game in the village; the visit and the way home do not pass through it.
      store.getPlayer(guest.id)!.location = { mapId: MAP_ID.village, ...gateOf(maps.village) }
      const hostRoom = await joinRoom(host.cookie)
      const visit = await joinRoom(guest.cookie, 'sitio da iara')
      const trips = inbox<TravelReply>(visit, TRAVEL_MSG.traveled)
      const entrance = world.map.spawns.get(MAP_SPAWN.farmFromVillage)!
      await until(() => stateOf(visit).farmers?.get(visit.sessionId) !== undefined)
      const walkTo = async (to: number) => {
        const from = stateOf(visit).farmers.get(visit.sessionId)!.y
        const step = Math.sign(to - from) * 0.3
        for (let y = from + step; Math.abs(to - y) > 0.15; y += step) {
          await new Promise((r) => setTimeout(r, 120))
          visit.send(FARM_MSG.move, { x: entrance.x, y, facing: step > 0 ? 'down' : 'up', moving: true })
        }
        await until(() => Math.abs(stateOf(visit).farmers.get(visit.sessionId)!.y - to) < 0.5)
      }

      // Walked in to the entrance, the gate is out of reach: refused, and the guest stays.
      await walkTo(entrance.y)
      const visitor = store.getPlayer(guest.id)!
      visitor.steal.visit = {
        ownerId: host.id,
        farm: 'Sítio da Iara',
        x: entrance.x,
        y: entrance.y,
        caught: false,
        thefts: 1,
        earlier: [{ itemId: 'rabanete', qty: 1, quality: 3 }],
        last: { itemId: 'rabanete', qty: 1, quality: 3, u: 1, v: 1, reported: false },
      }
      visit.send(TRAVEL_MSG.travel, { door: 'porteira' })
      expect(await trips.next()).toEqual({ door: 'porteira', mapId: null })
      expect(countOf(visitor.inventory, 'rabanete', 3)).toBe(0)
      expect(visitor.steal.visit?.last?.qty).toBe(1)
      expect(visitor.reputation).toBe(0)
      // Walked back to the gate (steps at walking pace), the door takes them back to the trail, in front of this
      // farm's gate (#337), not to the village.
      const gate = gateOf(world.map)
      for (let y = entrance.y + 0.3; y < gate.y - 1; y += 0.3) {
        await new Promise((r) => setTimeout(r, 120))
        visit.send(FARM_MSG.move, { x: entrance.x, y, facing: 'down', moving: true })
      }
      await until(() => stateOf(visit).farmers.get(visit.sessionId)!.y > gate.y - 1.5)
      visit.send(TRAVEL_MSG.travel, { door: 'porteira' })
      expect(await trips.next()).toEqual({ door: 'porteira', mapId: MAP_ID.trail })
      await visit.leave()
      expect(countOf(visitor.inventory, 'rabanete', 3)).toBe(2)
      expect(visitor.steal.visit).toBeUndefined()
      // The theft is charged at the gate (#646).
      expect(visitor.reputation).toBe(REPUTATION_POINTS.theft)
      expect(store.getPlayer(guest.id)!.location).toEqual({
        mapId: MAP_ID.trail,
        x: 0,
        y: 0,
        spawn: gateSpawnOf('Sítio da Iara'),
      })
      // The host's doc and the host's place are untouched.
      expect(store.getPlayer(host.id)!.location.mapId).toBe(MAP_ID.farm)
      expect(await (await post(FARM_ROOM_JOIN_PATH, guest.cookie, {})).json()).toEqual({ onMap: MAP_ID.trail })
      await hostRoom.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'fills the jar from when the owner leaves the farm room until they rejoin, and pays when it opens (#206)',
    async () => {
      const lu = await newFarmer('LuRest', 'Sítio Descanso')
      const first = await joinRoom(lu.cookie)
      await inbox<DocMessage>(first, FARM_MSG.doc).next()
      // Stay in the room 9 minutes without leaving, then leave.
      clockShiftMs += 9 * MINUTE_MS
      await first.leave()
      await until(() => store.getPlayer(lu.id)!.progress.seenAt !== undefined)

      // Rejoin after only 5 minutes away (under 10 min): nothing in the jar.
      clockShiftMs += 5 * MINUTE_MS
      const second = await joinRoom(lu.cookie)
      const docShort = await inbox<DocMessage>(second, FARM_MSG.doc).next()
      expect(docShort.doc.progress).toMatchObject({ restedXp: 0, jar: { hours: 0 } })
      await second.leave()

      // Rejoin after 5 hours away: 5 in the jar, 20 % of the level span as rested XP once it opens. The farm feels the
      // weather of those hours before its owner sits down: settling it is not seeing them.
      const doc = store.getPlayer(lu.id)!
      const fromHour = epochHourOf(Date.now() + clockShiftMs)
      doc.soilHour = fromHour
      const weather = vi.spyOn(SoilFeed.prototype, 'weather')
      // Only for this farm: another test's room still open may ask at any moment.
      const felt = { fromHour, hours: Array(5).fill({ rain: false, dew: false, stretch: 0 }) }
      weather.mockImplementation((asking) => (asking === doc && doc.soilHour === fromHour ? felt : undefined))
      clockShiftMs += 5 * HOUR_MS
      const third = await joinRoom(lu.cookie)
      weather.mockRestore()
      expect(doc.soilHour).toBe(fromHour + 5)
      const { progress } = (await inbox<DocMessage>(third, FARM_MSG.doc).next()).doc
      expect(progress.restedXp).toBe(0)
      expect(jarCreatures(progress.jar)).toBe(5)
      const answers = inbox<AppliedCommand>(third, FARM_MSG.applied)
      third.send(FARM_MSG.command, { seq: 1, command: { type: 'openJar' } })
      await answers.next()
      const opened = store.getPlayer(lu.id)!.progress
      expect(opened.restedXp).toBe(Math.round(0.2 * levelSpan(opened.level)))
      expect(opened.jar).toEqual({ hours: 0, told: true })
      await third.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'does not fill rested XP while the owner plays in the village or on a friend farm, only while offline',
    async () => {
      const lu = await newFarmer('LuVila', 'Sítio Vila')
      await newFarmer('AmigoDaLu', 'Sítio do Amigo')
      const home = await joinRoom(lu.cookie)
      await inbox<DocMessage>(home, FARM_MSG.doc).next()

      // The village: the farm seat is gone but the player still plays. 5 h there add nothing.
      const arrival = maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
      store.getPlayer(lu.id)!.location = { mapId: MAP_ID.village, ...arrival }
      const village = await joinRoom(lu.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
      await home.leave()
      clockShiftMs += 5 * HOUR_MS
      await village.leave()
      expect(store.getPlayer(lu.id)!.progress.jar.hours).toBe(0)

      // A friend farm: 5 h as a visitor add nothing either, and coming home settles to 0.
      store.getPlayer(lu.id)!.location = { mapId: MAP_ID.farm, ...gateOf(world.map) }
      const visit = await joinRoom(lu.cookie, 'sitio do amigo')
      await inbox<DocMessage>(visit, FARM_MSG.doc).next()
      clockShiftMs += 5 * HOUR_MS
      await visit.leave()
      const back = await joinRoom(lu.cookie)
      const { progress } = (await inbox<DocMessage>(back, FARM_MSG.doc).next()).doc
      expect(progress).toMatchObject({ restedXp: 0, jar: { hours: 0 } })

      // Truly offline (no seat anywhere) still fills as before: 5 h in the jar.
      await back.leave()
      clockShiftMs += 5 * HOUR_MS
      const returned = await joinRoom(lu.cookie)
      const doc = await inbox<DocMessage>(returned, FARM_MSG.doc).next()
      expect(jarCreatures(doc.doc.progress.jar)).toBe(5)
      await returned.leave()
    },
    TIMEOUT_MS,
  )
})

describe('friends', () => {
  const visitStatus = async (cookie: string, farm: string) =>
    (await post(FARM_ROOM_JOIN_PATH, cookie, { visit: farm })).status

  const ask = async (cookie: string, path: string, name: unknown) => {
    const response = await post(path, cookie, { name })
    return [response.status, await response.json()] as const
  }
  const listOf = async (cookie: string) =>
    (await (await post(FRIEND_ROUTES.list, cookie, undefined, 'GET')).json()) as FriendList

  it('refuses visits without friendship or away from the right gate, but permits dev visits', async () => {
    const owner = await newFarmer('Anita', 'Sítio da Anita')
    const guest = await newFarmer('Beto', 'Sítio do Beto')
    routeFlags.allowVisits = false
    try {
      expect(await visitStatus(guest.cookie, 'sitio da anita')).toBe(403)
      expect(await post(FARM_ROOM_JOIN_PATH, guest.cookie, { visit: 'sitio da anita' }).then((r) => r.json())).toEqual({
        error: 'nao-e-amigo',
      })
      // A pending request is not a friendship.
      await ask(guest.cookie, FRIEND_ROUTES.request, 'Anita')
      expect(await visitStatus(guest.cookie, 'sitio da anita')).toBe(403)
      await ask(owner.cookie, FRIEND_ROUTES.accept, 'Beto')
      const doc = store.getPlayer(guest.id)!
      expect(await visitStatus(guest.cookie, 'sitio do beto')).toBe(200)
      for (const mapId of [MAP_ID.farm, MAP_ID.village, MAP_ID.mine, MAP_ID.trail]) {
        doc.location = { mapId, x: 0, y: 0 }
        const refused = await post(FARM_ROOM_JOIN_PATH, guest.cookie, { visit: 'sitio da anita' })
        expect(refused.status).toBe(403)
        expect(await refused.json()).toEqual({ error: 'fora-da-porteira' })
      }
      doc.location.spawn = gateSpawnOf('Outra fazenda')
      expect(await visitStatus(guest.cookie, 'sitio da anita')).toBe(403)
      expect(await visitStatus(guest.cookie, 'sitio que nao existe')).toBe(404)
    } finally {
      routeFlags.allowVisits = true
    }
    // Dev builds still visit anyone (?debug&visitar=).
    const stranger = await newFarmer('Caco', 'Sítio do Caco')
    expect(await visitStatus(stranger.cookie, 'sitio da anita')).toBe(200)
  })

  it('makes two players friends by character name only once the other accepts, never twice', async () => {
    const rosa = await newFarmer('Rosa', 'Sítio da Rosa')
    const tiao = await newFarmer('Tião', 'Sítio do Tião')
    const dora = await newFarmer('Dora', 'Sítio da Dora')

    expect((await post(FRIEND_ROUTES.list, undefined, undefined, 'GET')).status).toBe(401)
    expect(await ask(rosa.cookie, FRIEND_ROUTES.request, 'Ninguém Aqui')).toEqual([
      404,
      { error: 'ninguem-com-esse-nome' },
    ])
    expect(await ask(rosa.cookie, FRIEND_ROUTES.request, 'ROSA')).toEqual([400, { error: 'voce-mesmo' }])

    // Case and accents do not count; the answer names the player as they wrote it. Asking again stores nothing new.
    expect(await ask(rosa.cookie, FRIEND_ROUTES.request, ' tiao ')).toEqual([200, { outcome: 'enviado', name: 'Tião' }])
    expect(await ask(rosa.cookie, FRIEND_ROUTES.request, 'Tião')).toEqual([200, { outcome: 'enviado', name: 'Tião' }])
    expect(await listOf(rosa.cookie)).toEqual({ friends: [], received: [], sent: [{ name: 'Tião' }] })
    expect(await listOf(tiao.cookie)).toEqual({ friends: [], received: [{ name: 'Rosa' }], sent: [] })
    // Only the one asked can answer.
    expect(await ask(rosa.cookie, FRIEND_ROUTES.accept, 'Tião')).toEqual([404, { error: 'sem-pedido' }])

    expect(await ask(tiao.cookie, FRIEND_ROUTES.accept, 'rosa')).toEqual([200, { name: 'Rosa' }])
    expect(await listOf(rosa.cookie)).toMatchObject({ friends: [{ name: 'Tião', level: 1 }], received: [], sent: [] })
    expect(await listOf(tiao.cookie)).toMatchObject({ friends: [{ name: 'Rosa', level: 1 }], received: [], sent: [] })
    expect(await ask(tiao.cookie, FRIEND_ROUTES.request, 'Rosa')).toEqual([200, { outcome: 'amigos', name: 'Rosa' }])

    // A refused request is gone, quietly, so they may ask again.
    await ask(dora.cookie, FRIEND_ROUTES.request, 'Rosa')
    expect(await ask(rosa.cookie, FRIEND_ROUTES.refuse, 'Dora')).toEqual([200, { name: 'Dora' }])
    expect(await listOf(dora.cookie)).toEqual({ friends: [], received: [], sent: [] })
    expect(await ask(rosa.cookie, FRIEND_ROUTES.refuse, 'Dora')).toEqual([404, { error: 'sem-pedido' }])

    // Asking someone who already asked you accepts their request.
    await ask(dora.cookie, FRIEND_ROUTES.request, 'Rosa')
    expect(await ask(rosa.cookie, FRIEND_ROUTES.request, 'Dora')).toEqual([200, { outcome: 'aceito', name: 'Dora' }])
    expect((await listOf(rosa.cookie)).friends.map((friend) => friend.name)).toEqual(['Dora', 'Tião'])
  })

  it('shows a friend with their farm, their look, and whether they are playing right now', async () => {
    const lia = await newFarmer('Lia', 'Sítio da Lia')
    const davi = await newFarmer('Davi', 'Sítio do Davi')
    await ask(lia.cookie, FRIEND_ROUTES.request, 'Davi')
    await ask(davi.cookie, FRIEND_ROUTES.accept, 'Lia')
    const daviAsSeen = async () => (await listOf(lia.cookie)).friends[0]!
    expect(await daviAsSeen()).toEqual({
      name: 'Davi',
      level: 1,
      farm: 'Sítio do Davi',
      online: false,
      look: store.getPlayer(davi.id)!.look,
      // Too low a Nível to be robbed: the list says so before anyone travels (#651).
      steal: { left: 0, block: THEFT_REFUSAL.ownerLevel },
    })
    // Online while Davi holds a seat (his farm here; the village or a friend's farm count the same).
    const daviFarm = await joinRoom(davi.cookie)
    expect((await daviAsSeen()).online).toBe(true)
    await daviFarm.leave()
    let online = true
    for (let i = 0; i < 100 && online; i++) {
      online = (await daviAsSeen()).online
      if (online) await new Promise((r) => setTimeout(r, 20))
    }
    expect(online).toBe(false)
  })

  it('tells a player at once, in the room where they play, of a request and of its acceptance', async () => {
    const nina = await newFarmer('Nina', 'Sítio da Nina')
    const caio = await newFarmer('Caio', 'Sítio do Caio')
    const ninaFarm = await joinRoom(nina.cookie)
    const caioFarm = await joinRoom(caio.cookie)
    const requests = inbox<FriendNotice>(ninaFarm, SOCIAL_MSG.friendRequest)
    const accepted = inbox<FriendNotice>(caioFarm, SOCIAL_MSG.friendAccepted)

    await ask(caio.cookie, FRIEND_ROUTES.request, 'Nina')
    expect(await requests.next()).toEqual({ name: 'Caio' })
    await ask(nina.cookie, FRIEND_ROUTES.accept, 'Caio')
    expect(await accepted.next()).toEqual({ name: 'Nina' })

    await ninaFarm.leave()
    await caioFarm.leave()
  })

  it('announces offline gifts once, then only the owner collects at the mailbox', async () => {
    const sender = await newFarmer('Fabi', 'Sitio da Fabi')
    const owner = await newFarmer('Irene', 'Sitio da Irene')
    await ask(sender.cookie, FRIEND_ROUTES.request, 'Irene')
    await ask(owner.cookie, FRIEND_ROUTES.accept, 'Fabi')
    store.getPlayer(sender.id)!.inventory = [{ itemId: 'tomate', quality: 1, qty: 5 }]
    const doc = store.getPlayer(owner.id)!
    doc.inventory = Array.from({ length: 20 }, () => ({ itemId: 'milho', quality: 1, qty: 99 }))
    for (let i = 0; i < 2; i++) {
      expect(
        (await post(FRIEND_ROUTES.gift, sender.cookie, { name: 'Irene', itemId: 'tomate', quality: 1, qty: 2 })).status,
      ).toBe(200)
    }
    // Two gifts to the same friend on one day count once (#646).
    expect(store.getPlayer(sender.id)!.reputation).toBe(REPUTATION_POINTS.gift)
    expect(doc.gifts.waiting.map((g) => g.toldAt)).toEqual([null, null])
    expect(giftLeft.mock.calls).toEqual([[doc.id], [doc.id]])
    const mailbox = world.map.pieces.find((piece) => piece.piece === FARM_PIECE.mailbox)!
    doc.location = { mapId: 'farm', x: mailbox.position.x + 1, y: mailbox.position.y + 1 }
    const box = doc.gifts.waiting[0]!
    const room = await joinRoom(owner.cookie)
    const waiting = inbox<{ count: number }>(room, SOCIAL_MSG.giftsWaiting)
    expect(await waiting.next()).toEqual({ count: 2 })
    expect(doc.gifts.waiting.every((g) => g.toldAt !== null)).toBe(true)
    const told = box.toldAt
    await room.leave()
    const again = await joinRoom(owner.cookie)
    const secondNotice = inbox<{ count: number }>(again, SOCIAL_MSG.giftsWaiting)
    const first = await inbox<DocMessage>(again, FARM_MSG.doc).next()
    expect(first.doc.gifts.waiting[0]!.toldAt).toBe(told)
    const visitor = await joinRoom(sender.cookie, 'Sitio da Irene')
    const visitorRefused = inbox<RefusedMessage>(visitor, FARM_MSG.refused)
    const command = { type: 'openGift', id: box.id }
    visitor.send(FARM_MSG.command, { seq: 1, command })
    expect((await visitorRefused.next()).refusal).toBe(MALFORMED_COMMAND_REFUSAL)
    await visitor.leave()
    const refused = inbox<RefusedMessage>(again, FARM_MSG.refused)
    again.send(FARM_MSG.command, { seq: 1, command })
    expect((await refused.next()).refusal).toBe('bag-full')
    expect(doc.gifts.waiting).toHaveLength(2)
    doc.inventory.pop()
    const applied = inbox<AppliedCommand>(again, FARM_MSG.applied)
    again.send(FARM_MSG.command, { seq: 2, command })
    while (doc.gifts.waiting.length === 2) await applied.next()
    expect(doc.inventory.at(-1)).toEqual({ itemId: 'tomate', qty: 2, quality: 1 })
    expect((await store.readMail(owner.id)).entries[0]).toMatchObject({
      id: box.id,
      fromName: 'Fabi',
      itemId: 'tomate',
      qty: 2,
      quality: 1,
    })
    expect(secondNotice.count).toBe(0)
    await again.leave()
  })

  it('refuses duplicate rod gifts across inventory, chest, shipping and unopened mail (#328)', async () => {
    const sender = await newFarmer('Remo', 'Sítio do Remo')
    const friend = await newFarmer('Pesca', 'Sítio da Pesca')
    await ask(sender.cookie, FRIEND_ROUTES.request, 'Pesca')
    await ask(friend.cookie, FRIEND_ROUTES.accept, 'Remo')
    const from = store.getPlayer(sender.id)!,
      to = store.getPlayer(friend.id)!
    const rod = { itemId: 'ferramenta-vara-bronze', quality: 0, qty: 1 }
    const send = () => post(FRIEND_ROUTES.gift, sender.cookie, { name: 'Pesca', ...rod })
    from.inventory = [{ ...rod }]
    from.tools.tiers.vara = 1
    expect((await send()).status).toBe(409)
    from.tools.tiers.vara = 0
    for (const list of [to.inventory, to.chest, to.shipping.items]) {
      list.push({ ...rod })
      const refused = await send()
      expect([refused.status, await refused.json()]).toEqual([409, { error: 'amigo-ja-tem-a-vara' }])
      expect(from.inventory).toEqual([rod])
      list.pop()
    }
    expect((await send()).status).toBe(200)
    expect(from.inventory).toEqual([])
    from.inventory = [{ ...rod }]
    expect((await send()).status).toBe(409)
    expect(from.inventory).toEqual([rod])
    expect(to.gifts.waiting).toHaveLength(1)
  })

  it('moves a gift from one Bolsa to a mailbox at once, both screens told, five units a day, friends only (#195, #645)', async () => {
    const ana = await newFarmer('Graça', 'Sítio da Graça')
    const bia = await newFarmer('Jurema', 'Sítio da Jurema')
    const outsider = await newFarmer('Odete', 'Sítio da Odete')
    const gift = (cookie: string, name: string, qty: number, itemId = 'tomate', quality = 2) =>
      post(FRIEND_ROUTES.gift, cookie, { name, itemId, quality, qty }).then(async (r) => [r.status, await r.json()])
    store.getPlayer(ana.id)!.inventory = [{ itemId: 'tomate', quality: 2, qty: 9 }]

    // Only to a friend: a stranger or a pending request is not one.
    expect(await gift(ana.cookie, 'Jurema', 1)).toEqual([404, { error: 'nao-e-amigo' }])
    await ask(ana.cookie, FRIEND_ROUTES.request, 'Jurema')
    expect(await gift(ana.cookie, 'Jurema', 1)).toEqual([404, { error: 'nao-e-amigo' }])
    await ask(bia.cookie, FRIEND_ROUTES.accept, 'Graça')
    expect(await gift(outsider.cookie, 'Jurema', 1)).toEqual([404, { error: 'nao-e-amigo' }])

    // Jurema plays on her farm, Graça in the village: Jurema hears only the sender's name.
    const juremaFarm = await joinRoom(bia.cookie)
    const juremaDocs = inbox<DocMessage>(juremaFarm, FARM_MSG.doc)
    await juremaDocs.next()
    const notices = inbox<GiftNotice>(juremaFarm, SOCIAL_MSG.giftReceived)
    store.getPlayer(ana.id)!.location = {
      mapId: MAP_ID.village,
      ...maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!,
    }
    const graçaVillage = await joinRoom(ana.cookie, undefined, VILLAGE_ROOM_JOIN_PATH)
    const graçaDocs = inbox<DocMessage>(graçaVillage, FARM_MSG.doc)
    await graçaDocs.next()

    expect(await gift(ana.cookie, ' jurema ', 3)).toEqual([200, { name: 'Jurema', giftsLeft: 2 }])
    expect(await notices.next()).toEqual({ name: 'Graça' })
    const delivery = (await juremaDocs.next()).doc
    expect(delivery.inventory).not.toContainEqual({ itemId: 'tomate', quality: 2, qty: 9 })
    expect(delivery.gifts.waiting[0]).toMatchObject({
      fromName: 'Graça',
      itemId: 'tomate',
      quality: 2,
      qty: 3,
      toldAt: expect.any(Number),
    })
    expect((await graçaDocs.next()).doc.inventory).toContainEqual({ itemId: 'tomate', quality: 2, qty: 6 })

    // More than the stack holds, another star or nothing at all takes nothing.
    expect(await gift(ana.cookie, 'Jurema', 7)).toEqual([409, { error: 'nao-tem' }])
    expect(await gift(ana.cookie, 'Jurema', 1, 'tomate', 0)).toEqual([409, { error: 'nao-tem' }])
    expect(await gift(ana.cookie, 'Jurema', 0)).toEqual([400, { error: 'quantidade' }])
    // Five units a day: more than the two left is refused whole, and two at once take the rest.
    expect(await gift(ana.cookie, 'Jurema', 3)).toEqual([409, { error: 'limite-do-dia' }])
    expect(await gift(ana.cookie, 'Jurema', 2)).toEqual([200, { name: 'Jurema', giftsLeft: 0 }])
    expect(await gift(ana.cookie, 'Jurema', 1)).toEqual([409, { error: 'limite-do-dia' }])
    expect(store.getPlayer(ana.id)!.inventory).toContainEqual({ itemId: 'tomate', quality: 2, qty: 4 })
    expect(store.getPlayer(bia.id)!.gifts.waiting.map((g) => g.qty)).toEqual([3, 2])

    await juremaFarm.leave()
    await graçaVillage.leave()
  })
})

describe('mine rooms', () => {
  it('has a way out to the Morro, three ledge cells wide, on the first floor only', () => {
    for (let floor = 1; floor <= MINE_FLOORS; floor++) {
      const map = maps.mineFloor(floor)
      if (floor !== MINE_ENTRANCE_FLOOR) {
        expect(map.doors).toEqual([])
        // The front edge is closed from end to end, and the cart that leads back up is there.
        for (let column = 0; column < map.widthTiles; column++) {
          expect(map.collision.isBlockedAt(column + 0.5, map.heightTiles - 0.5)).toBe(true)
        }
        expect(map.pieces.some((piece) => piece.piece === MINE_CART_PIECE)).toBe(true)
        continue
      }
      const arrival = map.spawns.get(MAP_SPAWN.mineFromMouth)!
      expect(doorAt(map, arrival)).toBeUndefined()
      const open = []
      for (let column = 0; column < map.widthTiles; column++) {
        const point = { x: column + 0.5, y: map.heightTiles - 0.5 }
        const blocked = map.collision.isBlockedAt(point.x, point.y)
        expect(doorAt(map, point)?.targetMap).toBe(blocked ? undefined : MAP_ID.morro)
        if (!blocked) open.push(point.x)
      }
      expect(open).toEqual([arrival.x - 1, arrival.x, arrival.x + 1])
    }
  })

  /** The rocks a floor draws for the mine day on the server's clock (#181). */
  const rocksOf = (floor: number) =>
    drawMineRocks(floor, mineDay(Date.now() + clockShiftMs), mineRockCells(maps.mineFloor(floor)))
  /** The first floor's first rock today (iron breaks them all there), and the rock of the floor farthest from it. */
  const firstRock = () => rocksOf(1)[0]!
  const farFrom = (from: { x: number; y: number }) =>
    rocksOf(1).sort((a, b) => Math.hypot(b.x - from.x, b.y - from.y) - Math.hypot(a.x - from.x, a.y - from.y))[0]!
  /** Puts a player in the mine, at the foot of the way in or beside a rock, with the Nível that opens it. */
  const enterMine = (id: string, at: { x: number; y: number } = maps.mine.spawns.get(MAP_SPAWN.mineFromMouth)!) => {
    const doc = store.getPlayer(id)!
    doc.location = { mapId: MAP_ID.mine, ...at }
    doc.progress.level = MINE_OPEN_LEVEL
    return doc
  }
  /** The deepest floor: its rocks hold silver and gold nearly every day. */
  const DEEP_FLOOR = 15
  const hardRockOf = (floor: number) => {
    const hard = rocksOf(floor).find((rock) => pickaxeForOre(rock.ore).tier > 0)
    if (!hard) throw new Error(`floor ${floor} drew no silver or gold today`)
    return hard
  }
  /** A rock's own cell: rocks block nothing and their zone cells are walkable (check:maps). */
  const at = (rock: { x: number; y: number }) => ({ x: rock.x, y: rock.y })

  it(
    'seats miners on one floor, sees them walk, and lets them back up to the village through the way up',
    async () => {
      const lu = await newFarmer('LuMina', 'Sítio da Lu mina')
      const bia = await newFarmer('BiaMina', 'Sítio da Bia mina')
      // On the farm the mine hands out no seat.
      expect(await (await post(MINE_ROOM_JOIN_PATH, lu.cookie, {})).json()).toEqual({ onMap: MAP_ID.farm })
      // Lu starts at a rock, out of reach of the way up; Bia at its foot.
      const besideStone = at(firstRock())
      enterMine(lu.id, besideStone)
      enterMine(bia.id)
      const luMine = await joinRoom(lu.cookie, undefined, MINE_ROOM_JOIN_PATH)
      const biaMine = await joinRoom(bia.cookie, undefined, MINE_ROOM_JOIN_PATH)
      expect(biaMine.roomId).toBe(luMine.roomId)
      await until(() => stateOf(biaMine).farmers?.size === 2 && stateOf(luMine).farmers?.size === 2)
      // Steps are checked against the mine's map.
      const corrections = inbox<{ x: number; y: number }>(luMine, FARM_MSG.correct)
      luMine.send(FARM_MSG.move, { x: besideStone.x - 15, y: besideStone.y, facing: 'left', moving: true })
      expect(await corrections.next()).toEqual(besideStone)
      // The way up: refused from afar, through when at the door.
      const trip = inbox<TravelReply>(luMine, TRAVEL_MSG.traveled)
      luMine.send(TRAVEL_MSG.travel, { door: 'para-morro' })
      expect((await trip.next()).mapId).toBeNull()
      await luMine.leave()
      store.getPlayer(lu.id)!.location = { mapId: MAP_ID.mine, ...doorCentre(maps.mine.doors[0]!) }
      const luAtDoor = await joinRoom(lu.cookie, undefined, MINE_ROOM_JOIN_PATH)
      const up = inbox<TravelReply>(luAtDoor, TRAVEL_MSG.traveled)
      luAtDoor.send(TRAVEL_MSG.travel, { door: 'para-morro' })
      expect(await up.next()).toEqual({ door: 'para-morro', mapId: MAP_ID.morro })
      expect(store.getPlayer(lu.id)!.location).toEqual({
        mapId: MAP_ID.morro,
        ...maps.morro.spawns.get(MAP_SPAWN.morroFromMine)!,
      })
      await luAtDoor.leave()
      await biaMine.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'validates a blow on the server: it spends the hitter energy, the ore is theirs, and a refused one sends the doc back',
    async () => {
      const lu = await newFarmer('LuPica', 'Sítio da Lu pica')
      const bia = await newFarmer('BiaPica', 'Sítio da Bia pica')
      const STONE = firstRock()
      const FAR = farFrom(STONE)
      const luDoc = enterMine(lu.id, at(STONE))
      enterMine(bia.id, at(STONE))
      const energyBefore = energyAt(luDoc.energy, Date.now() + clockShiftMs)
      const luMine = await joinRoom(lu.cookie, undefined, MINE_ROOM_JOIN_PATH)
      const biaMine = await joinRoom(bia.cookie, undefined, MINE_ROOM_JOIN_PATH)
      const applied = inbox<MineHitAppliedReply>(luMine, MINE_MSG.hitApplied)
      const refused = inbox<RefusedMessage>(luMine, FARM_MSG.refused)
      const biaApplied = inbox<MineHitAppliedReply>(biaMine, MINE_MSG.hitApplied)
      const biaSees = inbox<DeedNotice>(biaMine, FARM_MSG.deed)
      await until(() => stateOf(luMine).farmers?.size === 2)

      const blows = hitsToBreak(STONE, 0)
      luMine.send(MINE_MSG.hit, { seq: 1, rockId: STONE.id })
      const first = await applied.next()
      expect(first.result).toMatchObject({ broken: false, hitsLeft: blows - 1 })
      expect(energyBefore - energyAt(first.doc.energy, Date.now() + clockShiftMs)).toBeCloseTo(MINE_ENERGY_PER_HIT, 0)
      let last = first
      for (let seq = 2; seq <= blows; seq++) {
        luMine.send(MINE_MSG.hit, { seq, rockId: STONE.id })
        last = await applied.next()
      }
      const ore = itemOfOre(STONE.ore)
      expect(last.result).toMatchObject({ broken: true, drops: [{ itemId: ore }] })
      const luStone = totalOf(store.getPlayer(lu.id)!.inventory, ore)
      expect(luStone).toBeGreaterThan(0)
      // Bia sees every blow, and nothing of what the rock gave.
      const deed = { sessionId: luMine.sessionId, action: DEED.mine, at: { x: STONE.x, y: STONE.y }, pieceId: STONE.id }
      for (let blow = 1; blow <= blows; blow++)
        expect(await biaSees.next()).toEqual({ ...deed, isLast: blow === blows })

      // The rock is Lu's to break once a day: Bia breaks the same rock for herself, with her own blows and stone.
      for (let seq = 1; seq <= blows; seq++) {
        biaMine.send(MINE_MSG.hit, { seq, rockId: STONE.id })
        expect((await biaApplied.next()).result).toMatchObject({ broken: seq === blows, hitsLeft: blows - seq })
      }
      expect(totalOf(store.getPlayer(bia.id)!.inventory, ore)).toBeGreaterThan(0)
      expect(totalOf(store.getPlayer(lu.id)!.inventory, ore)).toBe(luStone)

      // A rock Lu broke today, a rock that is not on the floor and a rock out of reach are refused with the doc.
      luMine.send(MINE_MSG.hit, { seq: blows + 1, rockId: STONE.id })
      expect(await refused.next()).toMatchObject({ seq: blows + 1, refusal: 'rock-broken' })
      luMine.send(MINE_MSG.hit, { seq: blows + 2, rockId: 999 })
      expect(await refused.next()).toMatchObject({ seq: blows + 2, refusal: 'no-rock' })
      luMine.send(MINE_MSG.hit, { seq: blows + 3, rockId: FAR.id })
      expect(await refused.next()).toMatchObject({ seq: blows + 3, refusal: 'too-far' })
      await luMine.leave()
      await biaMine.leave()

      // The floor's room closes when everyone leaves; coming back gives no fresh rock (the day is in the doc).
      const back = await joinRoom(lu.cookie, undefined, MINE_ROOM_JOIN_PATH)
      const backRefused = inbox<RefusedMessage>(back, FARM_MSG.refused)
      back.send(MINE_MSG.hit, { seq: 1, rockId: STONE.id })
      expect(await backRefused.next()).toMatchObject({ seq: 1, refusal: 'rock-broken' })
      await back.leave()

      // A silver or gold rock deep down asks for a better pickaxe than Lu's iron one.
      const hard = hardRockOf(DEEP_FLOOR)
      store.getPlayer(lu.id)!.location = { mapId: MAP_ID.mine, ...at(hard) }
      const again = await joinRoom(lu.cookie, { floor: DEEP_FLOOR }, MINE_ROOM_JOIN_PATH)
      const againRefused = inbox<RefusedMessage>(again, FARM_MSG.refused)
      again.send(MINE_MSG.hit, { seq: 1, rockId: hard.id })
      expect(await againRefused.next()).toMatchObject({ seq: 1, refusal: 'tool-too-weak' })
      // A blow out of order sends the doc and runs nothing.
      const docs = inbox<DocMessage>(again, FARM_MSG.doc)
      again.send(MINE_MSG.hit, { seq: 5, rockId: hard.id })
      expect((await docs.next()).answeredSeq).toBe(1)
      await again.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'lets everyone else on a deep floor hear a wall crystal rung from afar, and nothing else on the map ring',
    async () => {
      const FLOOR = 16
      const { pieces } = maps.mineFloor(FLOOR)
      const crystal = pieces.find((piece) => crystalOf(piece))!
      const plain = pieces.find((piece) => !crystalOf(piece))!
      const lu = await newFarmer('LuCristal', 'Sítio da Lu cristal')
      const bia = await newFarmer('BiaCristal', 'Sítio da Bia cristal')
      enterMine(lu.id)
      enterMine(bia.id)
      const luMine = await joinRoom(lu.cookie, { floor: FLOOR }, MINE_ROOM_JOIN_PATH)
      const biaMine = await joinRoom(bia.cookie, { floor: FLOOR }, MINE_ROOM_JOIN_PATH)
      const biaHears = inbox<DeedNotice>(biaMine, FARM_MSG.deed)
      await until(() => stateOf(luMine).farmers?.size === 2)
      luMine.send(MINE_MSG.ring, { pieceId: plain.id })
      luMine.send(MINE_MSG.ring, null)
      luMine.send(MINE_MSG.ring, { pieceId: crystal.id })
      const ring = { action: DEED.ringCrystal, at: crystal.position, pieceId: crystal.id }
      expect(await biaHears.next()).toEqual({ sessionId: luMine.sessionId, ...ring })
      // A sticker over one's farmer reaches the others too, on any map: only a known one, and none on top of another.
      luMine.send(FARM_MSG.react, { reaction: 'palavrao' })
      luMine.send(FARM_MSG.react, { reaction: REACTION.festa })
      luMine.send(FARM_MSG.react, { reaction: REACTION.oi })
      luMine.send(MINE_MSG.ring, { pieceId: crystal.id })
      expect(await biaHears.next()).toMatchObject({ action: DEED.react, reaction: REACTION.festa })
      expect(await biaHears.next()).toMatchObject({ action: DEED.ringCrystal })
      await luMine.leave()
      await biaMine.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'answers Cida’s crystal rhythm only for the miner who played all three taps after hearing the clue',
    async () => {
      const floor = 16
      const { pieces } = maps.mineFloor(floor)
      const tall = { pieceId: pieces.find((piece) => crystalOf(piece)?.isTall)!.id }
      const low = { pieceId: pieces.find((piece) => crystalOf(piece)?.isTall === false)!.id }
      const lu = await newFarmer('LuEco', 'Sítio da Lu eco')
      const bia = await newFarmer('BiaEco', 'Sítio da Bia eco')
      const luDoc = enterMine(lu.id)
      const biaDoc = enterMine(bia.id)
      luDoc.story.seen.push(FORGE_ECHO.heard)
      const a = await joinRoom(lu.cookie, { floor }, MINE_ROOM_JOIN_PATH)
      const b = await joinRoom(bia.cookie, { floor }, MINE_ROOM_JOIN_PATH)
      const reply = inbox(a, MINE_MSG.echo)
      const other = inbox(b, MINE_MSG.echo)
      const heard = inbox(a, FARM_MSG.deed)
      const overheard = inbox(b, FARM_MSG.deed)
      await until(() => stateOf(a).farmers?.size === 2)
      a.send(MINE_MSG.ring, tall)
      await overheard.next()
      for (const tap of [tall, tall, low]) b.send(MINE_MSG.ring, tap)
      await until(() => heard.count === 3)
      a.send(MINE_MSG.ring, low)
      await overheard.next()
      expect(luDoc.story.seen).not.toContain(FORGE_ECHO.answered)
      expect(biaDoc.story.seen).not.toContain(FORGE_ECHO.answered)
      for (const tap of [tall, tall, low]) a.send(MINE_MSG.ring, tap)
      expect(await reply.next()).toEqual(low)
      expect(luDoc.story.seen).toContain(FORGE_ECHO.answered)
      expect(other.count).toBe(0)
      await a.leave()
      await b.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'on a dev-login server, puts a player in the mine and seats them on the floor they ask for, on its band map',
    async () => {
      const lu = await newFarmer('LuFundo', 'Sítio da Lu fundo')
      // The dev start answers with the mine: the client opens it.
      expect(await (await post(FARM_ROOM_JOIN_PATH, lu.cookie, { startInMine: true })).json()).toEqual({
        onMap: MAP_ID.mine,
      })
      expect(store.getPlayer(lu.id)!.location).toEqual({
        mapId: MAP_ID.mine,
        ...maps.mine.spawns.get(MAP_SPAWN.mineFromMouth)!,
      })
      const first = await joinRoom(lu.cookie, undefined, MINE_ROOM_JOIN_PATH)
      await until(() => stateOf(first).floor === 1)
      await first.leave()
      const deep = await joinRoom(lu.cookie, { floor: 6 }, MINE_ROOM_JOIN_PATH)
      await until(() => stateOf(deep).floor === 6)
      expect(deep.roomId).not.toBe(first.roomId)
      await deep.leave()
      expect(maps.mineFloor(6)).not.toBe(maps.mineFloor(1))
      expect(maps.mineFloor(10)).toBe(maps.mineFloor(6))
    },
    TIMEOUT_MS,
  )

  it(
    'sums every miner blows on the floor passage rock, opens the stair for everyone and takes them down a floor',
    async () => {
      const FLOOR = 2
      const day = mineDay(Date.now() + clockShiftMs)
      const spot = drawPassageSpot(FLOOR, day, mineZoneCells(maps.mineFloor(FLOOR), MINE_ZONE.stair))!
      const lu = await newFarmer('LuPassa', 'Sítio da Lu passa')
      const bia = await newFarmer('BiaPassa', 'Sítio da Bia passa')
      enterMine(lu.id, spot)
      enterMine(bia.id, spot)
      const luMine = await joinRoom(lu.cookie, { floor: FLOOR }, MINE_ROOM_JOIN_PATH)
      const biaMine = await joinRoom(bia.cookie, { floor: FLOOR }, MINE_ROOM_JOIN_PATH)
      await until(() => stateOf(luMine).passage?.here === true && stateOf(luMine).farmers?.size === 2)
      expect(stateOf(luMine).passage).toMatchObject({ x: spot.x, y: spot.y, hits: 0, open: false })
      const luApplied = inbox<MinePassageHitAppliedReply>(luMine, MINE_MSG.passageHitApplied)
      const biaApplied = inbox<MinePassageHitAppliedReply>(biaMine, MINE_MSG.passageHitApplied)
      const luSees = inbox<DeedNotice>(luMine, FARM_MSG.deed)
      // The stair is shut until the rock breaks.
      const luTrip = inbox<TravelReply>(luMine, TRAVEL_MSG.traveled)
      luMine.send(MINE_MSG.descend, {})
      expect(await luTrip.next()).toEqual({ door: MINE_STAIR_DOOR, mapId: null })
      // Two miners break it in half the blows each.
      const each = PASSAGE_ROCK.hits / 2
      let last: MinePassageHitAppliedReply | undefined
      for (let seq = 1; seq <= each; seq++) {
        luMine.send(MINE_MSG.passageHit, { seq })
        expect((await luApplied.next()).result.opened).toBe(false)
        biaMine.send(MINE_MSG.passageHit, { seq })
        last = await biaApplied.next()
      }
      expect(last!.result).toMatchObject({ hits: PASSAGE_ROCK.hits, opened: true })
      // Lu saw each of Bia's blows, the one that opened it too.
      const blow = { sessionId: biaMine.sessionId, action: DEED.mine, at: { x: spot.x, y: spot.y } }
      for (let seen = 1; seen <= each; seen++)
        expect(await luSees.next()).toEqual({ ...blow, pieceId: PASSAGE_ROCK.deedId, isLast: seen === each })
      await until(() => stateOf(luMine).passage?.open === true && stateOf(biaMine).passage?.open === true)
      // Broken: no more blows; down the stair to the next floor, at the foot of its way in.
      const refused = inbox<RefusedMessage>(luMine, FARM_MSG.refused)
      luMine.send(MINE_MSG.passageHit, { seq: each + 1 })
      expect(await refused.next()).toMatchObject({ refusal: 'passage-open' })
      luMine.send(MINE_MSG.descend, {})
      expect(await luTrip.next()).toEqual({ door: MINE_STAIR_DOOR, mapId: MAP_ID.mine })
      const luDoc = store.getPlayer(lu.id)!
      expect(luDoc.mine.floor).toBe(FLOOR + 1)
      expect(luDoc.location).toEqual({
        mapId: MAP_ID.mine,
        ...maps.mineFloor(FLOOR + 1).spawns.get(MAP_SPAWN.mineFromMouth)!,
      })
      await luMine.leave()
      // The seat is now on the floor below.
      const below = await joinRoom(lu.cookie, undefined, MINE_ROOM_JOIN_PATH)
      await until(() => stateOf(below).floor === FLOOR + 1)
      expect(stateOf(below).passage?.open).toBe(false)
      await below.leave()
      await biaMine.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'keeps the mouth boarded until the mine letter is read, even at the opening Nível, then lets the farmer down (#184)',
    async () => {
      const lu = await newFarmer('LuBoca', 'Sítio da Lu boca')
      const doc = store.getPlayer(lu.id)!
      const door = maps.morro.doors.find((d) => d.name === MINE_DOOR)!
      doc.progress.level = MINE_OPEN_LEVEL
      doc.mailbox.push({
        id: 'carta-mina',
        from: 'cida',
        kind: 'unlock',
        unlocks: [UNLOCK.mina],
        receivedAt: Date.now(),
        readAt: null,
      })
      doc.location = { mapId: MAP_ID.morro, ...doorCentre(door) }
      const forest = await joinRoom(lu.cookie, undefined, FOREST_ROOM_JOIN_PATH)
      const trips = inbox<TravelReply>(forest, TRAVEL_MSG.traveled)
      // At the opening Nível with the letter unread: still boarded.
      forest.send(TRAVEL_MSG.travel, { door: MINE_DOOR })
      expect(await trips.next()).toEqual({ door: MINE_DOOR, mapId: null })
      expect(doc.location.mapId).toBe(MAP_ID.morro)
      // Read: the mouth opens; reading it again changes nothing.
      expect(readLetter(doc, 'carta-mina', Date.now())).toBe(true)
      const openedAt = doc.mineOpenedAt
      expect(openedAt).not.toBeNull()
      readLetter(doc, 'carta-mina', Date.now() + HOUR_MS)
      expect(doc.mineOpenedAt).toBe(openedAt)
      doc.mine.floor = 9
      forest.send(TRAVEL_MSG.travel, { door: MINE_DOOR })
      expect(await trips.next()).toEqual({ door: MINE_DOOR, mapId: MAP_ID.mine })
      // Through the mouth the farmer starts on the first floor, at the foot of its way in.
      expect(doc.mine.floor).toBe(1)
      expect(doc.location).toEqual({ mapId: MAP_ID.mine, ...maps.mine.spawns.get(MAP_SPAWN.mineFromMouth)! })
      await forest.leave()
      // Coming back up, the farmer stands in the yard right in front of the mouth.
      const out = maps.morro.spawns.get(MAP_SPAWN.morroFromMine)!
      const mouth = doorCentre(door)
      expect(Math.hypot(out.x - mouth.x, out.y - mouth.y)).toBeLessThan(2)
      expect(maps.morro.collision.isBlockedAt(out.x, out.y)).toBe(false)
    },
    TIMEOUT_MS,
  )

  it(
    'Brejo: travel at low tide, personal harvest, single rescue and clinic re-entry (#877, #880)',
    async () => {
      const lu = await newFarmer('Lia Brejo', 'Sitio Lia Brejo')
      const doc = store.getPlayer(lu.id)!
      atLowTide(doc)
      doc.location = { mapId: MAP_ID.river, ...riverGate }
      doc.wallet.reis = 350
      doc.progress.xp = levelSpan(1) - 0.01
      const river = await openGame(lu.cookie)
      const trips = inbox<TravelReply>(river, TRAVEL_MSG.traveled)
      doc.repairs.ponte = 0
      river.send(TRAVEL_MSG.travel, { door: 'brejo' })
      expect((await trips.next()).mapId).toBeNull()
      doc.repairs.ponte = 1
      river.send(TRAVEL_MSG.travel, { door: 'brejo' })
      expect((await trips.next()).mapId).toBe(MAP_ID.brejo)
      expect(doc.location).toEqual({ mapId: MAP_ID.brejo, ...marshGate })
      await river.leave()
      doc.location = { mapId: MAP_ID.brejo, x: 15.5, y: 18.5 }
      const brejo = await openGame(lu.cookie)
      const gathered = inbox<BrejoGathered>(brejo, BREJO_MSG.gathered)
      brejo.send(BREJO_MSG.gather, { id: 1 })
      const harvest = await gathered.next()
      expect(harvest.doc.inventory.at(-1)).toMatchObject({ itemId: 'larvas', qty: 4 })
      expect(harvest.xpGain).toMatchObject({ levelsGained: 1, level: 2 })
      expect(harvest.xpGain?.xp).toBeCloseTo(sideWorkXp(1, BREJO_GATHER_ENERGY))
      brejo.send(BREJO_MSG.gather, { id: 1 })
      const duplicate = await gathered.next()
      expect(duplicate.refusal).toBeTruthy()
      expect(duplicate.xpGain).toBeUndefined()
      const rescued = inbox<{ charge: number }>(brejo, BREJO_MSG.rescued)
      const bag = structuredClone(doc.inventory)
      clockShiftMs += 3 * 60 * 60 * 1000
      brejo.send(BREJO_MSG.gather, { id: 2 })
      expect(await rescued.next()).toEqual({ charge: 200, pending: true })
      expect(doc.location).toEqual({ mapId: MAP_ID.clinic, ...bedside })
      expect(doc.inventory).toEqual(bag)
      expect(doc.wallet.reis).toBe(350)
      await brejo.leave()
      const firstVisit = await openGame(lu.cookie)
      const arrival = await inbox<DocMessage>(firstVisit, FARM_MSG.doc).next()
      expect(arrival.doc.rescue).toEqual({ charge: 200, pending: true })
      expect(arrival.doc.wallet.reis).toBe(350)
      const attempt = inbox<TravelReply>(firstVisit, TRAVEL_MSG.traveled)
      const firstState = matchMaker.getLocalRoomById(firstVisit.roomId).state as unknown as RoomState
      Object.assign(firstState.farmers.get(firstVisit.sessionId)!, { x: 2.5, y: 6.5 })
      firstVisit.send(TRAVEL_MSG.travel, { door: 'vila' })
      expect((await attempt.next()).mapId).toBeNull()
      await firstVisit.leave()
      const beforePayment = await openGame(lu.cookie)
      const returned = await inbox<DocMessage>(beforePayment, FARM_MSG.doc).next()
      expect(returned.doc.rescue?.pending).toBe(true)
      expect(returned.doc.wallet.reis).toBe(350)
      const receipts = inbox<PaidRescue>(beforePayment, BREJO_MSG.paidRescue)
      beforePayment.send(BREJO_MSG.readRescue, { charge: 0 })
      expect(await receipts.next()).toMatchObject({ charge: 200, doc: { wallet: { reis: 150 } } })
      beforePayment.send(BREJO_MSG.readRescue, {})
      expect(await receipts.next()).toMatchObject({ charge: 0, doc: { wallet: { reis: 150 } } })
      await beforePayment.leave()
      const clinic = await openGame(lu.cookie)
      const paid = await inbox<DocMessage>(clinic, FARM_MSG.doc).next()
      expect(paid.doc.rescue).toBeUndefined()
      expect(paid.doc.wallet.reis).toBe(150)
      await leaveClinic(clinic)
      const village = await openGame(lu.cookie)
      const returns = inbox<TravelReply>(village, TRAVEL_MSG.traveled)
      village.send(TRAVEL_MSG.travel, { door: 'clinica-wilso' })
      expect((await returns.next()).mapId).toBe(MAP_ID.clinic)
      await village.leave()
      expect(doc.rescue).toBeUndefined()
      expect(doc.wallet.reis).toBe(150)
    },
    TIMEOUT_MS,
  )

  it(
    'Clinic: Wilso talks to who is by him and sells one session a day, which the others in the room see (#880)',
    async () => {
      clockShiftMs = Date.parse('2026-12-29T12:00:00-03:00') - Date.now()
      const lia = await newFarmer('Lia Agulha', 'Sitio Lia Agulha')
      const rui = await newFarmer('Rui Agulha', 'Sitio Rui Agulha')
      const doc = store.getPlayer(lia.id)!
      for (const { id } of [lia, rui]) store.getPlayer(id)!.location = { mapId: MAP_ID.clinic, x: 2.5, y: 5.5 }
      const price = acupuncturePrice(doc.progress.level)
      doc.wallet.reis = price + 1
      Object.assign(doc.energy, { current: 10, updatedAt: Date.now() + clockShiftMs })
      const clinic = await openGame(lia.cookie)
      const watcher = await openGame(rui.cookie)
      try {
        const treated = inbox<Treated>(clinic, BREJO_MSG.treated)
        const said = inbox<WilsoSaid>(clinic, BREJO_MSG.said)
        const seen = inbox<DeedNotice>(watcher, FARM_MSG.deed)
        const farmer = (matchMaker.getLocalRoomById(clinic.roomId).state as unknown as RoomState).farmers.get(
          clinic.sessionId,
        )!
        // From the door neither is answered.
        clinic.send(BREJO_MSG.talk, {})
        clinic.send(BREJO_MSG.acupuncture, {})
        const answered = inbox<TimeReply>(clinic, FARM_MSG.time)
        clinic.send(FARM_MSG.time, { clientTime: 1 })
        await answered.next()
        expect([said.count, treated.count, doc.wallet.reis]).toEqual([0, 0, price + 1])

        Object.assign(farmer, bedside)
        clinic.send(BREJO_MSG.talk, {})
        expect((await said.next()).line).toBe(0)
        clinic.send(BREJO_MSG.acupuncture, {})
        expect(await treated.next()).toMatchObject({ charge: price, doc: { wallet: { reis: 1 } } })
        expect(await seen.next()).toMatchObject({ action: DEED.acupuncture, sessionId: clinic.sessionId })
        const energy = doc.energy.current
        expect(energy).toBeGreaterThanOrEqual(10 + acupunctureEnergy(doc.progress.level))
        clinic.send(BREJO_MSG.acupuncture, {})
        expect(await treated.next()).toMatchObject({ charge: 0, refusal: ACUPUNCTURE_REFUSAL.usedToday })
        expect([doc.wallet.reis, doc.energy.current]).toEqual([1, energy])
      } finally {
        await clinic.leave()
        await watcher.leave()
      }
    },
    TIMEOUT_MS,
  )

  it(
    'Brejo: a rescue at the far dock never stops the wave or the player walking down the last boards',
    async () => {
      const a = await newFarmer('Dora Onda', 'Sitio Dora Onda')
      const b = await newFarmer('Cris Onda', 'Sitio Cris Onda')
      const deep = store.getPlayer(a.id)!
      const exit = store.getPlayer(b.id)!
      atLowTide(deep)
      deep.location = { mapId: MAP_ID.brejo, x: 17.5, y: 17.5 }
      deep.wallet.reis = 500
      exit.brejoEnteredAt = deep.brejoEnteredAt!
      exit.repairs.ponte = 1
      exit.wallet.reis = 120
      exit.location = { mapId: MAP_ID.brejo, ...marshGate, y: marshGate.y - 1 }
      const first = await openGame(a.cookie)
      await inbox<DocMessage>(first, FARM_MSG.doc).next()
      const second = await openGame(b.cookie)
      await inbox<DocMessage>(second, FARM_MSG.doc).next()
      try {
        expect(first.roomId).toBe(second.roomId)
        const far = inbox<{ charge: number }>(first, BREJO_MSG.rescued)
        const last = inbox<{ charge: number }>(second, BREJO_MSG.rescued)
        const other = () => stateOf(second).farmers?.get(first.sessionId)
        const self = () => stateOf(second).farmers?.get(second.sessionId)
        await until(() => other()?.area === MAP_ID.brejo && self()?.area === MAP_ID.brejo)
        const close = deep.brejoEnteredAt! + 3 * HOUR_MS
        clockShiftMs = close - 5 * MINUTE_MS - Date.now()
        // Let the room clock catch the stationary angler without any command or disconnect.
        expect((await far.next()).charge).toBe(200)
        await until(() => other()?.area === MAP_ID.clinic)
        expect(other()?.area).not.toBe(self()?.area)
        expect(exit.rescue).toBeUndefined()
        expect(deep.wallet.reis).toBe(500)
        clockShiftMs = close - 25_000 - Date.now()
        second.send(FARM_MSG.move, { ...marshGate, facing: 'down', moving: true })
        await until(() => self()?.y === marshGate.y && self()?.moving === true)
        expect(exit.location.y).toBe(marshGate.y)
        clockShiftMs = close - 10_000 - Date.now()
        const corrected = inbox<CorrectMessage>(second, FARM_MSG.correct)
        second.send(FARM_MSG.move, { ...marshGate, y: marshGate.y - 1, facing: 'up', moving: true })
        expect(await corrected.next()).toMatchObject(marshGate)
        expect(exit.rescue).toBeUndefined()
        expect(exit.location.mapId).toBe(MAP_ID.brejo)
        // The first player's fade is still pending when the second is finally overtaken.
        clockShiftMs = close - Date.now()
        expect((await last.next()).charge).toBe(0)
        expect(exit.location).toEqual({ mapId: MAP_ID.clinic, ...bedside })
        expect(exit.rescue).toEqual({ charge: 0, pending: true })
        expect(deep.rescue).toEqual({ charge: 200, pending: true })
      } finally {
        await Promise.all([first.leave(), second.leave()])
      }
    },
    TIMEOUT_MS,
  )

  /** Travel through the real last board. Keep the initial deadline while moving between rooms. */
  async function leaveBrejo(name: string, secondsLeft: number) {
    const person = await newFarmer(name, 'Sitio ' + name)
    const doc = store.getPlayer(person.id)!
    atLowTide(doc)
    doc.wallet.reis = 400
    const entered = doc.brejoEnteredAt!
    const close = entered + 3 * HOUR_MS
    clockShiftMs = close - secondsLeft * 1000 - Date.now()
    const marsh = await openGame(person.cookie)
    const escape = inbox<TravelReply>(marsh, TRAVEL_MSG.traveled)
    marsh.send(TRAVEL_MSG.travel, { door: 'rio' })
    expect((await escape.next()).mapId).toBe(MAP_ID.river)
    await marsh.leave()
    expect(doc.location).toEqual({ mapId: MAP_ID.river, ...riverGate })
    expect(doc.brejoEnteredAt).toBe(entered)
    return { cookie: person.cookie, doc, close, entered }
  }

  it(
    'Brejo: exits on the far stone, reconnects, walks to safety and keeps the money after the flood',
    async () => {
      const { cookie, doc, close, entered } = await leaveBrejo('Beto Volta', 23)
      const river = await openGame(cookie)
      const arrival = await inbox<DocMessage>(river, FARM_MSG.doc).next()
      expect(arrival.doc.location).toEqual({ mapId: MAP_ID.river, x: 9.5, y: 1.5 })
      const blocked = inbox<TravelReply>(river, TRAVEL_MSG.traveled)
      river.send(TRAVEL_MSG.travel, { door: 'brejo' })
      expect((await blocked.next()).mapId).toBeNull()
      river.send(FARM_MSG.move, { ...riverGate, y: 2.5, facing: 'down', moving: true })
      await until(() => doc.location.y === 2.5)
      await river.leave()
      const back = await openGame(cookie)
      const returned = await inbox<DocMessage>(back, FARM_MSG.doc).next()
      expect(returned.doc.location).toEqual({ mapId: MAP_ID.river, x: 9.5, y: 2.5 })
      expect(returned.doc.brejoEnteredAt).toBe(entered)
      for (const y of [3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 9.75]) {
        clockShiftMs += 1000
        back.send(FARM_MSG.move, { x: riverGate.x, y, facing: 'down', moving: y < 9.75 })
        await until(() => doc.location.y === y)
      }
      expect(doc.brejoEnteredAt).toBeUndefined()
      await back.leave()
      clockShiftMs = close - Date.now()
      const safe = await openGame(cookie)
      const { doc: bank } = await inbox<DocMessage>(safe, FARM_MSG.doc).next()
      expect(bank.location).toEqual({ mapId: MAP_ID.river, x: 9.5, y: 9.75 })
      expect(bank.wallet.reis).toBe(400)
      expect(bank.rescue).toBeUndefined()
      await safe.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'Brejo: a walker overtaken in the river after changing maps is rescued and pays once',
    async () => {
      const { cookie, doc, close } = await leaveBrejo('Duda Rio', 30)
      const river = await openGame(cookie)
      await inbox<DocMessage>(river, FARM_MSG.doc).next()
      const rescue = inbox<{ charge: number; fromRiver?: boolean }>(river, BREJO_MSG.rescued)
      river.send(FARM_MSG.move, { x: riverGate.x, y: 3.5, facing: 'down', moving: true })
      await until(() => doc.location.y === 3.5)
      clockShiftMs = close - 8_000 - Date.now()
      expect(await rescue.next()).toMatchObject({ charge: 200, fromRiver: true })
      expect(doc.location).toEqual({ mapId: MAP_ID.clinic, ...bedside })
      expect(doc.brejoEnteredAt).toBeUndefined()
      expect(doc.wallet.reis).toBe(400)
      await river.leave()
      const clinic = await openGame(cookie)
      const initial = await inbox<DocMessage>(clinic, FARM_MSG.doc).next()
      expect(initial.doc.rescue).toMatchObject({ fromRiver: true, pending: true })
      const receipts = inbox<PaidRescue>(clinic, BREJO_MSG.paidRescue)
      clinic.send(BREJO_MSG.readRescue, {})
      expect((await receipts.next()).charge).toBe(200)
      clinic.send(BREJO_MSG.readRescue, {})
      expect((await receipts.next()).charge).toBe(0)
      await clinic.leave()
      expect(doc.wallet.reis).toBe(200)
      expect(doc.rescue).toBeUndefined()
    },
    TIMEOUT_MS,
  )

  it(
    'Brejo: the bank beside the sunken stones is dry, also for a farmer saved there before the crossing existed',
    async () => {
      const lu = await newFarmer('Gil Margem', 'Sitio Gil Margem')
      const doc = store.getPlayer(lu.id)!
      atLowTide(doc)
      clockShiftMs = untilBrazilHour(9)
      doc.wallet.reis = 500
      // No free ground counts as the stones, even for somebody whose own tide is long over.
      const drownedOnLand: Vec2[] = []
      for (let x = 8.5; x <= 11; x += 0.02) {
        for (let y = 8.5; y <= 10; y += 0.02) {
          if (!isFreeSpot(maps.river.collision, { x, y })) continue
          const walker = structuredClone(doc)
          walker.location = { mapId: MAP_ID.river, x, y }
          walker.brejoEnteredAt = Date.now() + clockShiftMs - DAY_MS
          if (settleFlood(walker, Date.now() + clockShiftMs)) drownedOnLand.push({ x, y })
        }
      }
      expect(drownedOnLand).toEqual([])
      // Grass on the old river map, water beside the first stone on the new one: they leap out of it to the bank.
      delete doc.brejoEnteredAt
      const inTheWater = { x: 9.71875, y: 9.1875 }
      doc.location = { mapId: MAP_ID.river, ...inTheWater }
      const river = await openGame(lu.cookie)
      const arrival = await inbox<DocMessage>(river, FARM_MSG.doc).next()
      expect(arrival.doc.location).toEqual({ mapId: MAP_ID.river, ...inTheWater })
      const onTheBank = { x: inTheWater.x, y: inTheWater.y + 1 }
      river.send(FARM_MSG.move, { ...onTheBank, facing: 'down', moving: false })
      await until(() => stateOf(river).farmers?.get(river.sessionId)?.y === onTheBank.y)
      expect(isFreeSpot(maps.river.collision, onTheBank)).toBe(true)
      const byTheStones = { x: 10.234375, y: 9.234375 }
      river.send(FARM_MSG.move, { ...byTheStones, facing: 'up', moving: false })
      await until(() => stateOf(river).farmers?.get(river.sessionId)?.x === byTheStones.x)
      await river.leave()
      const again = await openGame(lu.cookie)
      const back = await inbox<DocMessage>(again, FARM_MSG.doc).next()
      expect(back.doc.location).toEqual({ mapId: MAP_ID.river, ...byTheStones })
      expect(back.doc.rescue).toBeUndefined()
      expect(back.doc.wallet.reis).toBe(500)
      await again.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'Brejo: a submerged return stone redirects the river request to the clinic before opening a socket',
    async () => {
      const { cookie, doc } = await leaveBrejo('Lica Rio', 10)
      const answer = await post(RIVER_ROOM_JOIN_PATH, cookie, {})
      expect(await answer.json()).toEqual({ onMap: MAP_ID.clinic })
      expect(doc.rescue).toEqual({ fromRiver: true, pending: true, charge: 200 })
      expect(doc.wallet.reis).toBe(400)
    },
    TIMEOUT_MS,
  )

  it(
    'Brejo: a stone sinks between reservation and loading the socket, so the first doc already points at the clinic',
    async () => {
      const { cookie, close } = await leaveBrejo('Bela Rio', 30)
      const reservation = (await (await post(RIVER_ROOM_JOIN_PATH, cookie, {})).json()) as object
      clockShiftMs = close - 10_000 - Date.now()
      const river = await takeSeat(reservation)
      const initial = await inbox<DocMessage>(river, FARM_MSG.doc).next()
      expect(initial.doc.location).toEqual({ mapId: MAP_ID.clinic, ...bedside })
      expect(initial.doc.rescue).toMatchObject({ fromRiver: true, pending: true })
      await river.leave()
      const clinic = await openGame(cookie)
      expect((await inbox<DocMessage>(clinic, FARM_MSG.doc).next()).doc.location.mapId).toBe(MAP_ID.clinic)
      await clinic.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'Brejo: an offline walker cannot wait for another low tide on the return stone',
    async () => {
      const { cookie, close, doc } = await leaveBrejo('Luca Rio', 30)
      const river = await openGame(cookie)
      await inbox<DocMessage>(river, FARM_MSG.doc).next()
      await river.leave()
      clockShiftMs = close + 4 * HOUR_MS - Date.now()
      const clinic = await openGame(cookie)
      const initial = await inbox<DocMessage>(clinic, FARM_MSG.doc).next()
      expect(initial.doc.location).toEqual({ mapId: MAP_ID.clinic, ...bedside })
      expect(doc.rescue).toMatchObject({ fromRiver: true, pending: true })
      // 19:00. Wilso still treats a rescued player, who can leave but cannot walk straight back in.
      expect(initial.doc.wallet.reis).toBe(400)
      const receipts = inbox<PaidRescue>(clinic, BREJO_MSG.paidRescue)
      clinic.send(BREJO_MSG.readRescue, {})
      expect(await receipts.next()).toMatchObject({ charge: 200, doc: { wallet: { reis: 200 } } })
      await leaveClinic(clinic)
      const village = await openGame(cookie)
      const returns = inbox<TravelReply>(village, TRAVEL_MSG.traveled)
      village.send(TRAVEL_MSG.travel, { door: 'clinica-wilso' })
      expect((await returns.next()).mapId).toBeNull()
      expect(doc.location.mapId).toBe(MAP_ID.village)
      await village.leave()
    },
    TIMEOUT_MS,
  )

  async function leaveClinic(clinic: Awaited<ReturnType<typeof openGame>>) {
    const state = matchMaker.getLocalRoomById(clinic.roomId).state as unknown as RoomState
    Object.assign(state.farmers.get(clinic.sessionId)!, { x: 2.5, y: 6.5 })
    const exits = inbox<TravelReply>(clinic, TRAVEL_MSG.traveled)
    clinic.send(TRAVEL_MSG.travel, { door: 'vila' })
    expect((await exits.next()).mapId).toBe(MAP_ID.village)
    await clinic.leave()
  }

  it(
    'Wilso: the front door opens at 05:00, closes at 19:00 and never locks a visitor inside',
    async () => {
      const player = await newFarmer('Isa Vila', 'Sitio Isa Vila')
      const doc = store.getPlayer(player.id)!
      const before = clockShiftMs
      onTestFinished(() => {
        clockShiftMs = before
      })
      doc.location = { mapId: MAP_ID.village, x: 42.5, y: 42.5 }
      for (const hour of [5, 19]) {
        clockShiftMs = untilBrazilHour(hour) - MINUTE_MS
        const village = await openGame(player.cookie)
        const replies = inbox<TravelReply>(village, TRAVEL_MSG.traveled)
        const enter = async () => {
          village.send(TRAVEL_MSG.travel, { door: 'clinica-wilso' })
          return (await replies.next()).mapId
        }
        if (hour === 5) {
          expect(await enter()).toBeNull()
          clockShiftMs += MINUTE_MS
        }
        expect(await enter()).toBe(MAP_ID.clinic)
        await village.leave()
        const clinic = await openGame(player.cookie)
        await inbox<DocMessage>(clinic, FARM_MSG.doc).next()
        clockShiftMs += MINUTE_MS
        await leaveClinic(clinic)
      }
      const village = await openGame(player.cookie)
      const replies = inbox<TravelReply>(village, TRAVEL_MSG.traveled)
      village.send(TRAVEL_MSG.travel, { door: 'clinica-wilso' })
      expect((await replies.next()).mapId).toBeNull()
      await village.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'Brejo: two anglers can gather the same larvae, and the wave cancels a real cast before the reel',
    async () => {
      const a = await newFarmer('Gil Brejo', 'Sitio Gil Brejo')
      const b = await newFarmer('Luz Brejo', 'Sitio Luz Brejo')
      const doc = store.getPlayer(a.id)!
      const other = store.getPlayer(b.id)!
      atLowTide(doc)
      other.brejoEnteredAt = doc.brejoEnteredAt!
      other.repairs.ponte = 1
      for (const player of [doc, other]) {
        player.location = { mapId: MAP_ID.brejo, x: 15.5, y: 18.5 }
        player.progress.level = 18
      }
      const first = await openGame(a.cookie),
        second = await openGame(b.cookie)
      expect(first.roomId).toBe(second.roomId)
      const seen = inbox<DeedNotice>(second, FARM_MSG.deed)
      for (const room of [first, second]) {
        const result = inbox<BrejoGathered>(room, BREJO_MSG.gathered)
        room.send(BREJO_MSG.gather, { id: 1 })
        expect((await result.next()).doc.inventory.at(-1)).toMatchObject({ itemId: 'larvas', qty: 4 })
      }
      expect(await seen.next()).toMatchObject({ action: 'gather', pieceId: 1 })
      const water = { x: 0, y: 0 }
      closestInZone(maps.brejo, ZONE_KIND.water, doc.location, water)
      const casts = inbox<AppliedCommand>(first, FARM_MSG.applied)
      first.send(FARM_MSG.command, { seq: 1, command: { type: 'cast', float: water } })
      await casts.next()
      expect(doc.fishing.cast?.spot).toBe('brejo')
      const xp = doc.progress.xp
      const caught = inbox<{ charge: number }>(first, BREJO_MSG.rescued)
      const peer = inbox<{ charge: number }>(second, BREJO_MSG.rescued)
      clockShiftMs += 3 * HOUR_MS
      await Promise.all([caught.next(), peer.next()])
      first.send(FARM_MSG.command, { seq: 2, command: { type: 'reel', hookMs: 200, taps: [] } })
      first.send(FARM_MSG.move, { x: 16, y: 18.5, facing: 's', moving: true })
      await first.leave()
      await second.leave()
      expect(doc.fishing.cast).toBeNull()
      expect(doc.progress.xp).toBe(xp)
      expect(doc.location).toEqual({ mapId: MAP_ID.clinic, ...bedside })
      expect(other.location).toEqual(doc.location)
    },
    TIMEOUT_MS,
  )

  it(
    'Brejo: even at low tide a disconnected farmer wakes in the clinic after missing a flood',
    async () => {
      const user = await newFarmer('Sol Brejo', 'Sitio Sol Brejo')
      const doc = store.getPlayer(user.id)!
      atLowTide(doc)
      doc.wallet.reis = 199
      clockShiftMs += DAY_MS
      const clinic = await openGame(user.cookie)
      const { doc: arrival } = await inbox<DocMessage>(clinic, FARM_MSG.doc).next()
      expect(arrival.location.mapId).toBe(MAP_ID.clinic)
      expect(arrival.rescue).toEqual({ charge: 0, pending: true })
      const payments = inbox<PaidRescue>(clinic, BREJO_MSG.paidRescue)
      clinic.send(BREJO_MSG.readRescue, {})
      expect(await payments.next()).toMatchObject({ charge: 0, doc: { wallet: { reis: 199 } } })
      expect(doc.rescue).toBeUndefined()
      expect(arrival.wallet.reis).toBe(199)
      await clinic.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'keeps the Rio da estrada shut until the bridge is repaired, then two anglers fish there and both see a catch (#275)',
    async () => {
      const ana = await newFarmer('AnaRio', 'Sítio da Ana rio')
      const zeca = await newFarmer('ZecaRio', 'Sítio do Zeca rio')
      const anaDoc = store.getPlayer(ana.id)!
      const zecaDoc = store.getPlayer(zeca.id)!
      for (const doc of [anaDoc, zecaDoc]) doc.progress.level = spotOf(RIVER_SPOT).level
      const door = world.map.doors.find((d) => d.name === RIVER_DOOR)!
      const farm = await joinRoom(ana.cookie)
      const { farmers } = matchMaker.getLocalRoomById(farm.roomId).state as unknown as RoomState
      Object.assign(farmers.get(farm.sessionId)!, doorCentre(door))
      const trips = inbox<TravelReply>(farm, TRAVEL_MSG.traveled)
      await inbox<DocMessage>(farm, FARM_MSG.doc).next()
      // The bridge is still a ruin: standing at its end does not take her over.
      farm.send(TRAVEL_MSG.travel, { door: RIVER_DOOR })
      expect(await trips.next()).toEqual({ door: RIVER_DOOR, mapId: null })
      anaDoc.repairs.ponte = 1
      farm.send(TRAVEL_MSG.travel, { door: RIVER_DOOR })
      expect(await trips.next()).toEqual({ door: RIVER_DOOR, mapId: MAP_ID.river })
      expect(anaDoc.location).toEqual({ mapId: MAP_ID.river, ...maps.river.spawns.get(RIVER_SPAWN.fromFarm)! })
      await farm.leave()

      const bank = bankOf(maps.river)
      const water = { x: 0, y: 0 }
      closestInZone(maps.river, ZONE_KIND.water, bank, water)
      anaDoc.location = { mapId: MAP_ID.river, ...bank }
      zecaDoc.location = { mapId: MAP_ID.river, ...bank }
      const anaRiver = await joinRoom(ana.cookie, undefined, RIVER_ROOM_JOIN_PATH)
      const zecaRiver = await joinRoom(zeca.cookie, undefined, RIVER_ROOM_JOIN_PATH)
      // Everyone fishes the same river: both seats land in one copy.
      expect(zecaRiver.roomId).toBe(anaRiver.roomId)
      const applied = inbox<AppliedCommand>(anaRiver, FARM_MSG.applied)
      const refused = inbox<RefusedMessage>(anaRiver, FARM_MSG.refused)
      const seen = inbox<LineEnd>(zecaRiver, FARM_MSG.lineEnd)
      const castSeen = () => readCastView(stateOf(zecaRiver).farmers.get(anaRiver.sessionId)!.cast)
      try {
        // Only fishing is done here.
        anaRiver.send(FARM_MSG.command, { seq: 1, command: { type: 'refill' } })
        expect((await refused.next()).refusal).toBe(MALFORMED_COMMAND_REFUSAL)
        // Rain over the river brings the bite sooner, as on a farm (#305); the player's word for it is dropped.
        vi.spyOn(SkyFeed.prototype, 'isRaining').mockReturnValueOnce(true)
        anaRiver.send(FARM_MSG.command, { seq: 1, command: { type: 'cast', rain: false, float: water } })
        expect((await applied.next()).command).toEqual({ type: 'cast', rain: true, float: water })
        const line = anaDoc.fishing.cast!
        // Zeca sees her line where she threw it. A fish on the hook long before the bite is not believed.
        await until(() => castSeen() !== undefined)
        expect(castSeen()).toEqual({ ...water, castAt: line.castAt, biteAt: line.biteAt, hooked: false })
        expect(line.spot).toBe(RIVER_SPOT)
        const fish = fishOf(line.fishId)!
        expect(fish.spots[RIVER_SPOT]).toBeDefined()
        const taps = perfectTaps(fish, line.seed, rodOfDoc(anaDoc))
        clockShiftMs +=
          line.biteAt - (Date.now() + clockShiftMs) + 200 + replayFight(fish, line.seed, taps, rodOfDoc(anaDoc)).endMs
        anaRiver.send(FARM_MSG.command, { seq: 2, command: { type: 'reel', hookMs: 200, taps } })
        await applied.next()
        await until(() => castSeen() === undefined)
        expect(anaDoc.fishing.album[fish.id]?.caught).toBe(1)
        // Zeca, beside her, sees what she landed.
        expect(await seen.next()).toEqual({
          sessionId: anaRiver.sessionId,
          fishId: fish.id,
          sizeCm: anaDoc.fishing.album[fish.id]!.bestCm,
        })
      } finally {
        clockShiftMs = 0
        await zecaRiver.leave()
      }
      // The river's door leads back over the bridge to her own farm.
      const homeDoor = maps.river.doors.find((d) => d.name === RIVER_HOME_DOOR)!
      const riverState = matchMaker.getLocalRoomById(anaRiver.roomId).state as unknown as RoomState
      Object.assign(riverState.farmers.get(anaRiver.sessionId)!, doorCentre(homeDoor))
      const homeTrips = inbox<TravelReply>(anaRiver, TRAVEL_MSG.traveled)
      anaRiver.send(TRAVEL_MSG.travel, { door: RIVER_HOME_DOOR })
      expect(await homeTrips.next()).toEqual({ door: RIVER_HOME_DOOR, mapId: MAP_ID.farm })
      expect(anaDoc.location).toEqual({ mapId: MAP_ID.farm, ...world.map.spawns.get(RIVER_SPAWN.farmFromRiver)! })
      await anaRiver.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'rides the cart only from beside it and only to the stops the player reached (#184)',
    async () => {
      const lu = await newFarmer('LuCarro', 'Sítio da Lu carro')
      const besideCart = maps.mineFloor(1).spawns.get(MAP_SPAWN.mineFromCart)!
      const doc = enterMine(lu.id, besideCart)
      expect(doc.mine.deepest).toBe(1)
      const mine = await joinRoom(lu.cookie, undefined, MINE_ROOM_JOIN_PATH)
      const rides = inbox<TravelReply>(mine, TRAVEL_MSG.traveled)
      // Floor 6 not reached yet; floor 3 is no stop.
      mine.send(MINE_MSG.cart, { to: 6 })
      expect(await rides.next()).toEqual({ door: MINE_CART_DOOR, mapId: null })
      doc.mine.deepest = 8
      mine.send(MINE_MSG.cart, { to: 3 })
      expect(await rides.next()).toEqual({ door: MINE_CART_DOOR, mapId: null })
      mine.send(MINE_MSG.cart, { to: 6 })
      expect(await rides.next()).toEqual({ door: MINE_CART_DOOR, mapId: MAP_ID.mine })
      expect(doc.mine).toMatchObject({ floor: 6, deepest: 8 })
      expect(doc.location).toEqual({ mapId: MAP_ID.mine, ...maps.mineFloor(6).spawns.get(MAP_SPAWN.mineFromCart)! })
      await mine.leave()
      // On floor 6, away from its cart: refused.
      const cartFoot = maps.mineFloor(6).pieces.find((piece) => piece.piece === MINE_CART_PIECE)!.position
      doc.location = { mapId: MAP_ID.mine, ...maps.mineFloor(6).spawns.get(MAP_SPAWN.mineFromMouth)! }
      expect(Math.hypot(doc.location.x - cartFoot.x, doc.location.y - cartFoot.y)).toBeGreaterThan(3)
      const far = await joinRoom(lu.cookie, undefined, MINE_ROOM_JOIN_PATH)
      const farRides = inbox<TravelReply>(far, TRAVEL_MSG.traveled)
      far.send(MINE_MSG.cart, { to: 1 })
      expect(await farRides.next()).toEqual({ door: MINE_CART_DOOR, mapId: null })
      await far.leave()
    },
    TIMEOUT_MS,
  )

  it('keeps a player below the opening Nível from mining', async () => {
    const lu = await newFarmer('LuCedo', 'Sítio da Lu cedo')
    const rock = firstRock()
    enterMine(lu.id, at(rock)).progress.level = MINE_OPEN_LEVEL - 1
    const mine = await joinRoom(lu.cookie, undefined, MINE_ROOM_JOIN_PATH)
    const refused = inbox<RefusedMessage>(mine, FARM_MSG.refused)
    mine.send(MINE_MSG.hit, { seq: 1, rockId: rock.id })
    expect(await refused.next()).toMatchObject({ seq: 1, refusal: 'mine-locked' })
    await mine.leave()
  })

  it(
    'shows every copy the floor rocks of the day and draws them again at 05:00',
    async () => {
      const lu = await newFarmer('LuSino', 'Sítio da Lu sino')
      enterMine(lu.id).progress.level = 1
      const mine = await joinRoom(lu.cookie, { floor: DEEP_FLOOR }, MINE_ROOM_JOIN_PATH)
      const shown = () =>
        [...(stateOf(mine).rocks?.entries() ?? [])].map(([id, rock]) => ({
          id: Number(id),
          ore: rock.ore,
          size: rock.size,
          x: rock.x,
          y: rock.y,
        }))
      try {
        await until(() => shown().length > 0)
        expect(shown()).toEqual(rocksOf(DEEP_FLOOR))
        const before = shown()
        // The bell at 05:00 (the room looks every minute; a blow looks at once).
        clockShiftMs = untilBrazilHour(5)
        const refused = inbox<RefusedMessage>(mine, FARM_MSG.refused)
        mine.send(MINE_MSG.hit, { seq: 1, rockId: 1 })
        await refused.next()
        await until(() => JSON.stringify(shown()) === JSON.stringify(rocksOf(DEEP_FLOOR)))
        expect(shown()).not.toEqual(before)
      } finally {
        clockShiftMs = 0
        await mine.leave()
      }
    },
    TIMEOUT_MS,
  )
})

/** The clock shift that brings the server's clock to the next `hour`:00 Brasília (UTC-3). */
function untilBrazilHour(hour: number): number {
  // The clock shift that puts the game clock at the next `hour` o'clock in Brasília, counted from the game clock as it
  // stands (the real time plus the shift so far), so a later call always moves forward whatever the real hour is.
  // Whole-day arithmetic: building it with setUTCHours(hour + 3) overflowed into the next UTC day for hours from 21 on.
  const local = Date.now() + clockShiftMs + BRAZIL_UTC_OFFSET_MS
  let target = Math.floor(local / DAY_MS) * DAY_MS + hour * HOUR_MS
  if (target <= local) target += DAY_MS
  return clockShiftMs + target - local
}

describe('trail rooms (#337)', () => {
  it(
    'builds the trail from the gates, checks steps, and opens its doors: home, the village, a friend’s farm, not a stranger’s',
    async () => {
      const lu = await newFarmer('LuTrilha', 'Sítio da Lu trilha')
      const bia = await newFarmer('BiaTrilha', 'Sítio da Bia trilha')
      await newFarmer('CaioTrilha', 'Sítio do Caio trilha') // a stranger
      await post(FRIEND_ROUTES.request, lu.cookie, { name: 'BiaTrilha' })
      await post(FRIEND_ROUTES.accept, bia.cookie, { name: 'LuTrilha' })
      // Off the trail the route hands out no seat.
      expect(await (await post(TRAIL_ROOM_JOIN_PATH, lu.cookie, {})).json()).toEqual({ onMap: MAP_ID.farm })

      const homeDoor = gateDoorOf('Sítio da Lu trilha')
      const buildTrail = await loadTrailMapBuilder()
      /** Seats Lu on her trail standing at `at` (a blocked point puts her at her own gate). */
      const joinTrail = async (at?: { x: number; y: number }) => {
        if (at) store.getPlayer(lu.id)!.location = { mapId: MAP_ID.trail, ...at }
        const reply = (await (await post(TRAIL_ROOM_JOIN_PATH, lu.cookie, {})).json()) as TrailSeatReply
        expect(isTrailSeatReply(reply)).toBe(true)
        const room = await new Client(`${url}${ROOMS_WS_PATH}`).consumeSeatReservation(reply.seat as SeatReservation)
        return { room, map: buildTrail(reply.gates), gates: reply.gates }
      }

      const first = await joinTrail({ x: 0, y: 0 })
      expect(first.gates.map((gate) => [gate.farm, gate.kind])).toEqual(
        expect.arrayContaining([
          ['Sítio da Lu trilha', TRAIL_GATE_KIND.own],
          ['Sítio da Bia trilha', TRAIL_GATE_KIND.friend],
        ]),
      )
      const home = first.map.spawns.get(gateSpawnOf('Sítio da Lu trilha'))!
      await until(() => stateOf(first.room).farmers?.size === 1)
      const [walker] = [...stateOf(first.room).farmers!.values()]
      expect({ x: walker!.x, y: walker!.y }).toEqual(home)
      // Steps are checked against the trail's map: the forest is no road.
      const corrections = inbox<{ x: number; y: number }>(first.room, FARM_MSG.correct)
      first.room.send(FARM_MSG.move, { x: home.x, y: 0.5, facing: 'up', moving: true })
      expect(await corrections.next()).toEqual(home)
      // The village road's door is refused from afar.
      const far = inbox<TravelReply>(first.room, TRAVEL_MSG.traveled)
      first.room.send(TRAVEL_MSG.travel, { door: TRAIL_MAP.villageDoor })
      expect((await far.next()).mapId).toBeNull()
      await first.room.leave()

      /** Inside the trail, a step from a door's middle (a gate's middle is its two posts). */
      const doorOf = (map: GameMap, name: string) => {
        const { x, y } = doorCentre(map.doors.find((door) => door.name === name)!)
        return { x, y: name === TRAIL_MAP.villageDoor ? y - 1 : y + 1 }
      }
      const travelFrom = async (door: string) => {
        const seated = await joinTrail(doorOf(first.map, door))
        const trip = inbox<TravelReply>(seated.room, TRAVEL_MSG.traveled)
        seated.room.send(TRAVEL_MSG.travel, { door })
        const reply = await trip.next()
        await seated.room.leave()
        return reply
      }
      expect(await travelFrom(TRAIL_MAP.villageDoor)).toEqual({ door: TRAIL_MAP.villageDoor, mapId: MAP_ID.village })
      expect(store.getPlayer(lu.id)!.location).toEqual({
        mapId: MAP_ID.village,
        ...maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!,
      })
      expect(await travelFrom(homeDoor)).toEqual({ door: homeDoor, mapId: MAP_ID.farm })
      // A friend's gate: the client asks for the visit next; until then Lu waits in front of the gate.
      const biaDoor = gateDoorOf('Sítio da Bia trilha')
      expect(await travelFrom(biaDoor)).toEqual({ door: biaDoor, mapId: MAP_ID.farm, visit: 'Sítio da Bia trilha' })
      expect(store.getPlayer(lu.id)!.location).toEqual({
        mapId: MAP_ID.trail,
        ...first.map.spawns.get(gateSpawnOf('Sítio da Bia trilha'))!,
        spawn: gateSpawnOf('Sítio da Bia trilha'),
      })
      routeFlags.allowVisits = false
      try {
        const visit = await joinRoom(lu.cookie, 'sitio da bia trilha')
        const exit = inbox<TravelReply>(visit, TRAVEL_MSG.traveled)
        visit.send(TRAVEL_MSG.travel, { door: 'porteira' })
        expect(await exit.next()).toEqual({ door: 'porteira', mapId: MAP_ID.trail })
        await visit.leave()
        const { room: back, map: returnMap } = await joinTrail()
        await until(() => stateOf(back).farmers?.size === 1)
        expect((await post(FARM_ROOM_JOIN_PATH, lu.cookie, { visit: 'Sítio da Bia trilha' })).status).toBe(403)
        // No cooldown: stepping back through the same gate authorizes a new visit immediately.
        const seats = matchMaker.getLocalRoomById(back.roomId).state as unknown as RoomState
        Object.assign(seats.farmers.get(back.sessionId)!, doorOf(returnMap, biaDoor))
        const again = inbox<TravelReply>(back, TRAVEL_MSG.traveled)
        back.send(TRAVEL_MSG.travel, { door: biaDoor })
        expect(await again.next()).toEqual({ door: biaDoor, mapId: MAP_ID.farm, visit: 'Sítio da Bia trilha' })
        await back.leave()
        const secondVisit = await joinRoom(lu.cookie, 'Sítio da Bia trilha')
        await until(() => stateOf(secondVisit).farmers?.has(secondVisit.sessionId))
        expect(stateOf(secondVisit).farmName).toBe('Sítio da Bia trilha')
        await secondVisit.leave()
        // Left without going out the gate: the visit is still open, so the game opens there and not on the trail.
        expect(await (await post(TRAIL_ROOM_JOIN_PATH, lu.cookie, {})).json()).toEqual({ onMap: MAP_ID.farm })
        delete store.getPlayer(lu.id)!.steal.visit
      } finally {
        routeFlags.allowVisits = true
      }
      // A stranger's gate has a door, but only for a friend request: going in is refused (Lucas).
      const stranger = first.gates.find((gate) => gate.farm === 'Sítio do Caio trilha')!
      expect(stranger.kind).toBe(TRAIL_GATE_KIND.neighbour)
      const strangerDoor = gateDoorOf(stranger.farm)
      expect(await travelFrom(strangerDoor)).toEqual({ door: strangerDoor, mapId: null, notFriend: true })
    },
    TIMEOUT_MS,
  )

  it(
    'puts friends and strangers on one trail, the same map for all, each gate as it is to the one looking (#671)',
    async () => {
      const ana = await newFarmer('AnaJunto', 'Sítio da Ana junto')
      const beto = await newFarmer('BetoJunto', 'Sítio do Beto junto')
      const cris = await newFarmer('CrisJunto', 'Sítio da Cris junto') // nobody's friend
      await post(FRIEND_ROUTES.request, ana.cookie, { name: 'BetoJunto' })
      await post(FRIEND_ROUTES.accept, beto.cookie, { name: 'AnaJunto' })
      const seat = async ({ id, cookie }: { id: string; cookie: string }) => {
        const { location } = store.getPlayer(id)!
        if (location.mapId !== MAP_ID.trail) store.getPlayer(id)!.location = { mapId: MAP_ID.trail, x: 0, y: 0 }
        const reply = (await (await post(TRAIL_ROOM_JOIN_PATH, cookie, {})).json()) as TrailSeatReply
        const room = await new Client(`${url}${ROOMS_WS_PATH}`).consumeSeatReservation(reply.seat as SeatReservation)
        return { room, gates: reply.gates }
      }
      // All at once, with no trail open yet: still one room.
      const seated = await Promise.all([seat(ana), seat(beto), seat(cris)])
      expect(new Set(seated.map(({ room }) => room.roomId)).size).toBe(1)
      for (const { room } of seated) {
        await until(() => stateOf(room).farmers?.size === 3)
        const names = [...stateOf(room).farmers!.values()].map((farmer) => farmer.name).sort()
        expect(names).toEqual(['AnaJunto', 'BetoJunto', 'CrisJunto'])
      }
      const farmsOf = (gates: TrailSeatReply['gates']) =>
        gates.map(({ farm, biome, createdAt }) => ({ farm, biome, createdAt }))
      for (const { gates } of seated) expect(farmsOf(gates)).toEqual(farmsOf(seated[0]!.gates))
      const kinds = seated.map(({ gates }) =>
        ['Sítio da Ana junto', 'Sítio do Beto junto', 'Sítio da Cris junto'].map(
          (farm) => gates.find((gate) => gate.farm === farm)!.kind,
        ),
      )
      const { own, friend, neighbour } = TRAIL_GATE_KIND
      expect(kinds).toEqual([
        [own, friend, neighbour],
        [friend, own, neighbour],
        [neighbour, neighbour, own],
      ])
      await Promise.all(seated.map(({ room }) => room.leave()))

      // Gates raised since push the others along: a farmer comes back beside the same gate, not to the same number.
      const { byGate } = store.getPlayer(cris.id)!.location
      expect(byGate).toEqual({ farm: 'Sítio da Cris junto', du: 0 })
      Object.assign(store.getPlayer(cris.id)!.location, { x: 1, byGate: { farm: 'Sítio da Ana junto', du: 1 } })
      const back = await seat(cris)
      const map = (await loadTrailMapBuilder())(back.gates)
      await until(() => stateOf(back.room).farmers?.size === 1)
      const [farmer] = [...stateOf(back.room).farmers!.values()]
      expect(farmer!.x).toBeCloseTo(map.spawns.get(gateSpawnOf('Sítio da Ana junto'))!.x + 1)
      await back.room.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'shows what a farm’s gate wears on its gate on the trail, and changes it there as the owner does at home',
    async () => {
      const ribbons = 'fitas-do-bonfim'
      const farm = 'Sítio das Fitas'
      const owner = await newFarmer('FitaDona', farm)
      const passer = await newFarmer('FitaPassa', 'Sítio de quem passa')
      const [left, right] = world.map.pieces
        .filter(({ piece }) => piece === FARM_PIECE.gate)
        .map(({ position }) => position)
        .sort((one, other) => one.x - other.x)
      const doc = store.getPlayer(owner.id)!
      doc.layout.placed.push({
        id: doc.layout.nextPlacedId++,
        frame: ribbons,
        map: MAP_ID.farm,
        position: { ...right! },
      })
      addItem(doc.inventory, ribbons, 1)

      store.getPlayer(passer.id)!.location = { mapId: MAP_ID.trail, x: 0, y: 0 }
      const reply = (await (await post(TRAIL_ROOM_JOIN_PATH, passer.cookie, {})).json()) as TrailSeatReply
      const trail = await new Client(`${url}${ROOMS_WS_PATH}`).consumeSeatReservation(reply.seat as SeatReservation)
      const worn = () => {
        const told = stateOf(trail).gateDecorations?.get(farm)
        return told && JSON.parse(told)
      }
      await until(() => worn() !== undefined)
      expect(worn()).toEqual([null, ribbons])

      const room = await joinRoom(owner.cookie)
      const applied = inbox(room, FARM_MSG.applied)
      room.send(FARM_MSG.command, { seq: 1, command: { type: 'colocar', decoration: ribbons, position: left } })
      await applied.next()
      await until(() => worn()?.[0] === ribbons)
      const placed = doc.layout.placed.map(({ id }) => id)
      for (const [index, id] of placed.entries()) {
        room.send(FARM_MSG.command, { seq: 2 + index, command: { type: 'guardar', placed: id } })
        await applied.next()
      }
      await until(() => worn() === undefined)
      await room.leave()
      await trail.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'sells at a farm stall while its owner is away, and pays the owner only on collecting (#763)',
    async () => {
      const ana = await newFarmer('AnaBanca', 'Sítio da Ana banca')
      const beto = await newFarmer('BetoBanca', 'Sítio do Beto banca')
      const [seller, buyer] = [store.getPlayer(ana.id)!, store.getPlayer(beto.id)!]
      const farm = seller.farm.name
      const seat = async ({ id, cookie }: { id: string; cookie: string }) => {
        store.getPlayer(id)!.location = { mapId: MAP_ID.trail, x: 0, y: 0 }
        const reply = (await (await post(TRAIL_ROOM_JOIN_PATH, cookie, {})).json()) as TrailSeatReply
        const room = await new Client(`${url}${ROOMS_WS_PATH}`).consumeSeatReservation(reply.seat as SeatReservation)
        await until(() => stateOf(room).farmers?.has(room.sessionId))
        const spot = stallSpotOf((await loadTrailMapBuilder())(reply.gates), farm)!
        const answers = inbox<GateStallReply>(room, STALL_MSG.result)
        const live = matchMaker.getLocalRoomById(room.roomId) as unknown as TrailRoom
        return {
          room,
          docs: inbox<DocMessage>(room, FARM_MSG.doc),
          stand: (dv = 0) => {
            Object.assign(live.state.farmers.get(room.sessionId)!, { x: spot.x, y: spot.y + dv })
          },
          ask: (action: StallAction, message: object) => {
            room.send(STALL_MSG[action], message)
            return answers.next()
          },
        }
      }
      const price = stallPriceBand('tomate', 0).max
      const offer = { itemId: 'tomate', quality: 0, qty: 5, price }
      const order = { farm, slot: 0, ...offer, qty: 2 }
      seller.inventory = [{ itemId: 'tomate', quality: 0, qty: 5 }]
      buyer.inventory = []
      buyer.wallet.reis = 1000 * price
      seller.progress.level = 30 // far from the day's profit cap

      // The owner puts them there, only beside their own stall.
      const owner = await seat(ana)
      owner.stand(10)
      expect((await owner.ask('put', offer)).refusal).toBe(PLACE_REFUSAL.tooFar)
      owner.stand()
      expect((await owner.ask('put', offer)).refusal).toBeUndefined()
      expect((await owner.ask('buy', order)).refusal).toBe(STALL_REFUSAL.ownStall)

      // Whoever walks by sees what is for sale and buys, only standing there; the owner's screen gets the new doc.
      const walker = await seat(beto)
      const shown = () => stateOf(walker.room).stalls.get(farm)
      await until(() => shown() !== undefined)
      expect(JSON.parse(shown()!)).toEqual([{ slot: 0, ...offer }])
      walker.stand(10)
      expect((await walker.ask('buy', order)).refusal).toBe(PLACE_REFUSAL.tooFar)
      walker.stand()
      expect((await walker.ask('collect', {})).refusal).toBe(PLACE_REFUSAL.tooFar)
      while (owner.docs.count > 0) await owner.docs.next()
      const reis = seller.wallet.reis
      expect((await walker.ask('buy', order)).doc.inventory).toEqual([{ itemId: 'tomate', quality: 0, qty: 2 }])
      expect((await owner.docs.next()).doc.stall.slots[0]).toMatchObject({ qty: 3, sold: 2 })
      await until(() => JSON.parse(shown()!)[0].qty === 3)
      expect(JSON.parse(shown()!)).toEqual([{ slot: 0, ...offer, qty: 3 }])

      // The connection drops: nothing sold is lost, and somebody still buys the rest meanwhile.
      await dropConnection(owner.room)
      await until(() => !notices.isConnected(ana.id))
      expect((await walker.ask('buy', { ...order, qty: 3 })).refusal).toBeUndefined()
      expect((await walker.ask('buy', { ...order, qty: 1 })).refusal).toBe(STALL_REFUSAL.gone)
      await until(() => shown() === undefined)
      expect(seller.wallet.reis).toBe(reis)

      // Back again, the owner collects once.
      const back = await seat(ana)
      back.stand()
      expect(await back.ask('collect', {})).toMatchObject({ collected: 5 * price })
      expect((await back.ask('collect', {})).refusal).toBe(STALL_REFUSAL.nothingToCollect)
      expect(seller.wallet.reis).toBe(reis + 5 * price)
      expect(seller.stall.slots[0]).toBeNull()
      await Promise.all([back.room.leave(), walker.room.leave()])
      // The next test opens a trail of its own.
      await until(() => matchMaker.getLocalRoomById(back.room.roomId) === undefined)
    },
    TIMEOUT_MS,
  )

  it(
    'raises the gate of a farm made while the trail is open, and moves no other (#671)',
    async () => {
      const lia = await newFarmer('LiaObra', 'Sítio da Lia obra')
      const seat = async ({ id, cookie }: { id: string; cookie: string }) => {
        store.getPlayer(id)!.location = { mapId: MAP_ID.trail, x: 0, y: 0 }
        const reply = (await (await post(TRAIL_ROOM_JOIN_PATH, cookie, {})).json()) as TrailSeatReply
        const room = await new Client(`${url}${ROOMS_WS_PATH}`).consumeSeatReservation(reply.seat as SeatReservation)
        return { room, gates: reply.gates, raised: inbox<TrailGateMessage>(room, TRAIL_MSG.gate) }
      }
      const first = await seat(lia)
      const buildTrail = await loadTrailMapBuilder()
      const before = buildTrail(first.gates)
      const novo = await newFarmer('NovoObra', 'Sítio do Novo obra')
      const { gate } = await first.raised.next()
      expect(gate).toMatchObject({
        farm: 'Sítio do Novo obra',
        owner: 'NovoObra',
        kind: TRAIL_GATE_KIND.neighbour,
        lot: 0,
      })
      const after = buildTrail([...first.gates, gate])
      for (const [name, at] of before.spawns) expect(after.spawns.get(name)).toEqual(at)

      // The newcomer walks in on the same trail, in front of the gate just raised, and hears of it as anyone would.
      const second = await seat(novo)
      expect(second.room.roomId).toBe(first.room.roomId)
      expect(second.gates.find(({ kind }) => kind === TRAIL_GATE_KIND.own)).toMatchObject({ farm: gate.farm, lot: 0 })
      await until(() => stateOf(first.room).farmers?.size === 2)
      const own = [...stateOf(first.room).farmers!.values()].find(({ name }) => name === 'NovoObra')!
      expect({ x: own.x, y: own.y }).toEqual(after.spawns.get(gateSpawnOf(gate.farm)))

      // Whoever stands where the next mailbox goes steps off it, and their own screen is told.
      const ghost = { farm: 'Sítio do Vulto obra', biome: gate.biome, createdAt: gate.createdAt + 1 }
      const later = buildTrail([...first.gates, gate, { ...ghost, lot: 1 }])
      const door = doorCentre(later.doors.find(({ name }) => name === gateDoorOf(ghost.farm))!)
      const mailbox = later.pieces.find(
        ({ piece, position }) => piece === TRAIL_PIECE.mailbox && Math.abs(position.x - door.x) < 3,
      )!
      const live = matchMaker.getLocalRoomById(first.room.roomId) as unknown as TrailRoom
      const lias = live.state.farmers.get(first.room.sessionId)!
      Object.assign(lias, mailbox.position)
      const corrected = inbox<{ x: number; y: number }>(first.room, FARM_MSG.correct)
      live.raiseGate({ farm: { ...ghost, ownerId: 'vulto' }, gate: { ...gate, ...ghost, owner: 'Vulto' } })
      expect(await corrected.next()).toEqual({ x: lias.x, y: lias.y })
      expect(later.collision.isBlockedAt(mailbox.position.x, mailbox.position.y)).toBe(true)
      expect(later.collision.isBlockedAt(lias.x, lias.y)).toBe(false)
      await Promise.all([first.room.leave(), second.room.leave()])

      // Once everybody left, the next trail has it beside the same neighbour: nobody finds it moved (Lucas).
      await until(() => matchMaker.getLocalRoomById(first.room.roomId) === undefined)
      const next = await seat(lia)
      expect(next.gates.find(({ farm }) => farm === gate.farm)!.lot).toBeUndefined()
      const neighbours = (gates: TrailSeatReply['gates']) => {
        const rowOf = [...planTrail(gates).gates].sort((a, b) => a.u - b.u).map(({ farm }) => farm)
        return rowOf.filter(({ biome }) => biome === gate.biome).map(({ farm }) => farm)
      }
      expect(neighbours(next.gates)).toEqual(neighbours([...first.gates, gate]))
      expect(neighbours(next.gates).at(-1)).toBe(gate.farm)
      await next.room.leave()
    },
    TIMEOUT_MS,
  )
})

/** Where the client asks for a seat on each map. A new map or building must be added here to come back to it. */
const SEAT_PATH: Readonly<Record<MapId, string>> = {
  [MAP_ID.farm]: FARM_ROOM_JOIN_PATH,
  [MAP_ID.village]: VILLAGE_ROOM_JOIN_PATH,
  [MAP_ID.mine]: MINE_ROOM_JOIN_PATH,
  [MAP_ID.morro]: FOREST_ROOM_JOIN_PATH,
  [MAP_ID.trail]: TRAIL_ROOM_JOIN_PATH,
  [MAP_ID.river]: RIVER_ROOM_JOIN_PATH,
  [MAP_ID.brejo]: BREJO_ROOM_JOIN_PATH,
  [MAP_ID.clinic]: CLINIC_ROOM_JOIN_PATH,
  [INTERIOR_MAP.house]: FARM_ROOM_JOIN_PATH,
  [INTERIOR_MAP.coop]: FARM_ROOM_JOIN_PATH,
  [INTERIOR_MAP.barn]: FARM_ROOM_JOIN_PATH,
  [INTERIOR_MAP.estufa]: FARM_ROOM_JOIN_PATH,
}
function atLowTide(doc: PlayerDoc) {
  const before = clockShiftMs
  onTestFinished(() => {
    clockShiftMs = before
  })
  clockShiftMs = untilBrazilHour(12)
  doc.location = { mapId: MAP_ID.brejo, ...marshGate }
  doc.brejoEnteredAt = Date.now() + clockShiftMs
  doc.repairs.ponte = 1
}
const PLACES = Object.keys(SEAT_PATH) as MapId[]
/** Farms and the buildings on them have friends coming in, but for the house, which is private. */
const FRIENDS_PLACES = PLACES.filter(
  (area) => area === MAP_ID.farm || (isInteriorMap(area) && area !== INTERIOR_MAP.house),
)
const COOP_FOOT = { x: 9, y: 20 }

function buildEverything(doc: PlayerDoc): void {
  const place = (frame: string, position: Vec2) =>
    doc.layout.placed.push({ id: doc.layout.nextPlacedId++, map: MAP_ID.farm, frame, position })
  place('galinheiro_8', COOP_FOOT)
  doc.coop.size = 8
  place('celeiro-animais_8', { x: 21, y: 33 })
  doc.barn.size = 8
  doc.repairs.estufa = 1
}

/** Opens the game as the client does: at the farm, or on the map the server says the player is on. */
async function openGame(cookie: string, visit?: string): Promise<Room> {
  const response = await post(FARM_ROOM_JOIN_PATH, cookie, visit ? { visit } : {})
  const reply = (await response.json()) as FarmSeatReply | OnOtherMapReply
  return 'onMap' in reply ? joinRoom(cookie, undefined, SEAT_PATH[reply.onMap]) : takeSeat(reply)
}

/** Every farmer of a player there is, in any room of the server. */
async function farmersOf(playerId: string): Promise<{ seat: string; area?: string; x: number; y: number }[]> {
  return (await matchMaker.query({})).flatMap(({ roomId }) => {
    const { farmers } = matchMaker.getLocalRoomById(roomId).state as unknown as RoomState
    return [...farmers.entries()]
      .filter(([, farmer]) => farmer.playerId === playerId)
      .map(([seat, { area, x, y }]) => ({ seat, area, x, y }))
  })
}

const gridOf = (room: Room, area: string) =>
  (matchMaker.getLocalRoomById(room.roomId) as unknown as { collisionOf: (area: string) => CollisionGrid }).collisionOf(
    area,
  )

/** What blocks a rider there. */
const horseGridOf = (room: Room, area: string) =>
  (matchMaker.getLocalRoomById(room.roomId) as unknown as { horseGround: (area: string) => HorseGround }).horseGround(
    area,
  ).grid

/** Free ground, off the middle of its cell, that no door or spawn leads to. */
function oddSpot(grid: CollisionGrid): Vec2 {
  for (let v = 1; v < grid.mapHeightTiles; v++)
    for (let u = 1; u < grid.mapWidthTiles; u++) {
      const at = { x: u + 0.375, y: v + 0.625 }
      if (!grid.isSquareBlocked(at.x, at.y, FOOTPRINT_HALF_SIZE_TILES)) return at
    }
  throw new Error('nowhere to stand')
}

describe('changing the rod and the bait (Lucas 2026-12-27)', () => {
  const ROD = 'ferramenta-vara-bronze'
  const BAIT = 'isca-minhoca'
  const fisher = async (name: string) => {
    const player = await newFarmer(`Isca ${name}`, `Anzol ${name}`)
    const doc = store.getPlayer(player.id)!
    doc.progress.level = 12
    addItem(doc.inventory, ROD, 1)
    addItem(doc.inventory, BAIT, 2)
    return { player, doc }
  }

  it.each(PLACES)(
    'works wherever the player is: %s',
    async (area) => {
      const { player, doc } = await fisher(area.slice(0, 6).replace('-', ' '))
      buildEverything(doc)
      if (SEAT_PATH[area] !== FARM_ROOM_JOIN_PATH) doc.location = { ...doc.location, mapId: area }
      if (area === MAP_ID.brejo) atLowTide(doc)
      const game = await openGame(player.cookie)
      const answers = inbox<FishingGearReply>(game, FARM_MSG.fishingGearResult)
      game.send(FARM_MSG.equipFishingGear, { itemId: ROD })
      expect((await answers.next()).doc.tools.tiers.vara).toBe(1)
      game.send(FARM_MSG.equipFishingGear, { itemId: BAIT })
      expect((await answers.next()).doc.fishing.bait).toBe(BAIT)
      game.send(FARM_MSG.equipFishingGear, { itemId: BAIT })
      expect((await answers.next()).doc.fishing.bait).toBeUndefined()
      // Not in the Bolsa: the server says no and nothing changes.
      game.send(FARM_MSG.equipFishingGear, { itemId: 'isca-viva' })
      expect((await answers.next()).refusal).toBe('missing')
      expect(doc.fishing.bait).toBeUndefined()
      await game.leave()
    },
    TIMEOUT_MS,
  )

  it(
    "changes a visitor's own gear on a friend's farm and on the river, never the owner's",
    async () => {
      const { player, doc } = await fisher('visita')
      const owner = await newFarmer('Dona da Isca', 'Casa da Isca')
      const visit = await openGame(player.cookie, 'Casa da Isca')
      const applied = inbox<AppliedCommand>(visit, FARM_MSG.applied)
      visit.send(FARM_MSG.command, { seq: 1, command: { type: 'equipFishingGear', itemId: ROD } })
      await applied.next()
      visit.send(FARM_MSG.command, { seq: 2, command: { type: 'equipFishingGear', itemId: BAIT } })
      await applied.next()
      expect(doc.tools.tiers.vara).toBe(1)
      expect(doc.fishing.bait).toBe(BAIT)
      expect(store.getPlayer(owner.id)!.tools.tiers.vara).toBe(0)
      await visit.leave()

      doc.location = { mapId: MAP_ID.river, ...bankOf(maps.river) }
      const river = await joinRoom(player.cookie, undefined, RIVER_ROOM_JOIN_PATH)
      const onBank = inbox<AppliedCommand>(river, FARM_MSG.applied)
      river.send(FARM_MSG.command, { seq: 1, command: { type: 'equipFishingGear', itemId: BAIT } })
      await onBank.next()
      expect(doc.fishing.bait).toBeUndefined()
      await river.leave()
    },
    TIMEOUT_MS,
  )
})

describe('eating anywhere (Lucas 2026-12-29)', () => {
  const DISH = 'pamonha'
  const tire = (doc: PlayerDoc) => Object.assign(doc.energy, { current: 5, updatedAt: Date.now() + clockShiftMs })
  const hungry = async (name: string) => {
    const player = await newFarmer(`Fome ${name}`, `Roça ${name}`)
    const doc = store.getPlayer(player.id)!
    doc.progress.level = 30
    addItem(doc.inventory, DISH, 2)
    tire(doc)
    return { player, doc }
  }
  const dishesOf = (doc: PlayerDoc) =>
    doc.inventory.reduce((sum, { itemId, qty }) => sum + (itemId === DISH ? qty : 0), 0)

  it.each(PLACES)(
    'feeds the player wherever they are: %s',
    async (area) => {
      const { player, doc } = await hungry(area.slice(0, 6).replace('-', ' '))
      buildEverything(doc)
      if (SEAT_PATH[area] !== FARM_ROOM_JOIN_PATH) doc.location = { ...doc.location, mapId: area }
      if (area === MAP_ID.brejo) atLowTide(doc)
      // The tide may have moved the clock on, and rested them.
      tire(doc)
      const game = await openGame(player.cookie)
      const answers = inbox<EatReply>(game, FARM_MSG.eaten)
      game.send(FARM_MSG.eat, { product: DISH, quality: 0 })
      const fed = await answers.next()
      expect(fed.refusal).toBeUndefined()
      expect(fed.doc.energy.current).toBeGreaterThan(5)
      expect(dishesOf(doc)).toBe(1)
      // The belly is the player's, wherever they go.
      doc.satisfiedUntil = Date.now() + clockShiftMs + SATIETY.emptiesInMs
      game.send(FARM_MSG.eat, { product: DISH, quality: 0 })
      expect((await answers.next()).refusal).toBe(FARM_REFUSAL.satisfied)
      expect(dishesOf(doc)).toBe(1)
      await game.leave()
    },
    TIMEOUT_MS,
  )

  it(
    "feeds a visitor from their own Bolsa on a friend's farm, and the owner sees it",
    async () => {
      const { player, doc } = await hungry('visita')
      const { player: owner, doc: ownerDoc } = await hungry('da casa')
      const home = await openGame(owner.cookie)
      const seen = inbox<DeedNotice>(home, FARM_MSG.deed)
      const visit = await openGame(player.cookie, ownerDoc.farm.name)
      const applied = inbox<AppliedCommand>(visit, FARM_MSG.applied)
      visit.send(FARM_MSG.command, { seq: 1, command: { type: 'comerFornada', product: DISH, quality: 0 } })
      await applied.next()
      expect(await seen.next()).toMatchObject({ action: BODY_DEED.eat, itemId: DISH, sessionId: visit.sessionId })
      expect(dishesOf(doc)).toBe(1)
      expect(dishesOf(ownerDoc)).toBe(2)
      await visit.leave()
      await home.leave()
    },
    TIMEOUT_MS,
  )
})

describe('horses (#888)', () => {
  const PONY = HORSE_ID.pony
  /** A rider on their own pony, whose game opens in `area`. */
  const rider = async (name: string, area: MapId = MAP_ID.farm, at?: Vec2) => {
    const player = await newFarmer(name, `Haras ${name}`)
    const doc = store.getPlayer(player.id)!
    doc.horses = { owned: [PONY], out: { horse: PONY, at: null } }
    doc.location = { ...doc.location, ...at, mapId: area }
    return { ...player, name, doc }
  }
  const serverState = (room: Room) => matchMaker.getLocalRoomById(room.roomId).state as unknown as RoomState
  const farmerIn = (room: Room) => serverState(room).farmers.get(room.sessionId)!
  /** The answer to one command, past the farm's own ticks. */
  const appliedTo = async (applied: { next: () => Promise<AppliedCommand> }, seq: number) => {
    for (;;) {
      const answer = await applied.next()
      if (answer.seq === seq) return answer
    }
  }
  const answersOf = (room: Room) => inbox<HorseReply>(room, HORSE_MSG.result)
  const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y)
  const travel = async (room: Room, door: string) => {
    const trips = inbox<TravelReply>(room, TRAVEL_MSG.traveled)
    room.send(TRAVEL_MSG.travel, { door })
    return trips.next()
  }

  it.each(PLACES)(
    'gets off, whistles for it and gets on again wherever a horse may come, and brings none where it may not: %s',
    async (area) => {
      const { cookie, doc, id } = await rider(`Peao ${area.slice(0, 6).replace('-', ' ')}`, area)
      buildEverything(doc)
      addItem(doc.inventory, HORSE_WHISTLE.itemId, 1)
      const game = await openGame(cookie)
      const answers = answersOf(game)
      if (!canHorseEnter(area)) {
        // Back in the stable: nobody is stuck on a horse in the mine or in a room.
        expect(farmerIn(game).riding).toBe('')
        expect(doc.horses).toEqual({ owned: [PONY], out: null })
        doc.horses.out = { horse: PONY, at: { mapId: MAP_ID.farm, x: 23, y: 32.5, facing: 'down', owner: 'Peao' } }
        game.send(HORSE_MSG.mount)
        expect((await answers.next()).refusal).toBeDefined()
        game.send(HORSE_MSG.whistle)
        expect((await answers.next()).refusal).toBe(HORSE_REFUSAL.noHorsesHere)
        expect(doc.horses.out.at).toMatchObject({ mapId: MAP_ID.farm })
        await game.leave()
        return
      }
      expect(farmerIn(game).riding).toBe(PONY)
      Object.assign(farmerIn(game), oddSpot(horseGridOf(game, area)))
      game.send(HORSE_MSG.dismount)
      const off = await answers.next()
      expect(off.refusal).toBeUndefined()
      expect(off.horses.out?.at).toMatchObject({ mapId: area })
      const horse = serverState(game).horses!.get(id)!
      expect(distance(off, horse)).toBeLessThan(PIECE_REACH_TILES)
      expect(farmerIn(game)).toMatchObject({ riding: '', x: off.x, y: off.y })

      // Much later, the game opened again: it still waits there, and takes the farmer to where it stands.
      const spot = { x: horse.x, y: horse.y }
      await game.leave()
      let back = await openGame(cookie)
      let again = answersOf(back)
      back.send(HORSE_MSG.mount)
      expect(await again.next()).toMatchObject({ ...spot, horses: { out: { horse: PONY, at: null } } })
      expect(farmerIn(back).riding).toBe(PONY)
      expect(serverState(back).horses!.has(id)).toBe(false)
      await back.leave()

      // Left on another map, it comes to the whistle: beside them, and for everybody to see come running.
      const other = area === MAP_ID.trail ? MAP_ID.village : MAP_ID.trail
      doc.horses.out = { horse: PONY, at: { mapId: other, x: 30, y: 30, facing: 'down', owner: 'Peao' } }
      parkedHorsesOf(store).changed(id)
      back = await openGame(cookie)
      again = answersOf(back)
      expect(serverState(back).horses!.has(id)).toBe(false)
      back.send(HORSE_MSG.whistle)
      expect((await again.next()).horses.out?.at).toMatchObject({ mapId: area })
      const called = serverState(back).horses!.get(id)!
      expect(distance(called, farmerIn(back))).toBeLessThan(PIECE_REACH_TILES)
      expect(called).toMatchObject({ fromStable: false })
      expect(called.cameAt).toBeGreaterThan(0)
      await back.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'goes at the speed of the horse, and at walking speed once off it',
    async () => {
      const { cookie, doc } = await rider('Peao Veloz')
      const fastest = HORSES.at(-1)!
      doc.horses.out = { horse: fastest.id, at: null }
      const game = await openGame(cookie)
      const corrections = inbox<Vec2>(game, FARM_MSG.correct)
      const answers = answersOf(game)
      const grid = gridOf(game, MAP_ID.farm)
      /** More than a walker's burst, well inside this horse's. */
      const stride = 6
      const start = { x: farmerIn(game).x, y: farmerIn(game).y }
      const ends = [-1, 1].flatMap((way) => [
        { x: start.x + way * stride, y: start.y },
        { x: start.x, y: start.y + way * stride },
      ])
      const end = ends.find(({ x, y }) => !grid.isSquareBlocked(x, y, FOOTPRINT_HALF_SIZE_TILES))!
      clockShiftMs += HOUR_MS // the seat starts with a walker's budget
      game.send(FARM_MSG.move, { ...end, facing: 'up', moving: false })
      await until(() => farmerIn(game).x === end.x && farmerIn(game).y === end.y)
      game.send(HORSE_MSG.dismount)
      const off = await answers.next()
      clockShiftMs += HOUR_MS
      game.send(FARM_MSG.move, { x: start.x, y: start.y, facing: 'up', moving: false })
      expect(await corrections.next()).toEqual({ x: off.x, y: off.y })
      await game.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'keeps riding through the farm gate, and waits outside the mine, the house and a friend’s farm',
    async () => {
      const bento = await rider('Peao Bento')
      const lia = await newFarmer('Dona Lia', 'Casa Lia')
      await post(FRIEND_ROUTES.request, bento.cookie, { name: 'Dona Lia' })
      await post(FRIEND_ROUTES.accept, lia.cookie, { name: bento.name })
      const { doc } = bento

      // Into the house: the horse waits by the door, never inside, and is there on the way out.
      Object.assign(doc.location, doorCentre(world.map.doors.find((door) => door.interior)!))
      const farm = await openGame(bento.cookie)
      const entries = inbox<EnterReply>(farm, TRAVEL_MSG.entered)
      farm.send(TRAVEL_MSG.enter, { door: 'casa' })
      expect(await entries.next()).toMatchObject({ refused: false, area: INTERIOR_MAP.house })
      expect(doc.horses.out?.at).toMatchObject({ mapId: MAP_ID.farm })
      const answers = answersOf(farm)
      farm.send(HORSE_MSG.mount)
      expect((await answers.next()).refusal).toBe(HORSE_REFUSAL.noHorse)
      farm.send(TRAVEL_MSG.enter, { door: 'sair' })
      await entries.next()
      farm.send(HORSE_MSG.mount)
      expect((await answers.next()).refusal).toBeUndefined()

      // Out of the farm's gate, still riding.
      Object.assign(farmerIn(farm), doorCentre(world.map.doors.find((door) => door.name === 'porteira')!))
      expect((await travel(farm, 'porteira')).mapId).toBe(MAP_ID.trail)
      await farm.leave()
      const trail = await openGame(bento.cookie)
      expect(farmerIn(trail).riding).toBe(PONY)

      // A friend's gate: it waits on the trail, kept by that gate, and is there after the visit.
      const map = (matchMaker.getLocalRoomById(trail.roomId) as unknown as { map: GameMap }).map
      const gate = doorCentre(map.doors.find((door) => door.name === gateDoorOf('Casa Lia'))!)
      Object.assign(farmerIn(trail), { x: gate.x, y: gate.y + 1 })
      expect((await travel(trail, gateDoorOf('Casa Lia'))).visit).toBe('Casa Lia')
      const waiting = doc.horses.out!.at!
      expect(waiting).toMatchObject({ mapId: MAP_ID.trail, byGate: { farm: 'Casa Lia' } })
      expect(distance(waiting, gate)).toBeLessThan(PIECE_REACH_TILES)
      expect(serverState(trail).horses!.has(bento.id)).toBe(true)
      await trail.leave()
      const visit = await openGame(bento.cookie, 'Casa Lia')
      expect(farmerIn(visit).riding).toBe('')
      expect(serverState(visit).horses!.size).toBe(0)
      await visit.leave()

      // The mine's mouth.
      delete doc.steal.visit
      doc.mineOpenedAt = 1
      doc.horses.out = { horse: PONY, at: null }
      doc.location = { mapId: MAP_ID.morro, ...doorCentre(maps.morro.doors.find((door) => door.name === MINE_DOOR)!) }
      const morro = await openGame(bento.cookie)
      expect((await travel(morro, MINE_DOOR)).mapId).toBe(MAP_ID.mine)
      expect(doc.horses.out).toMatchObject({ horse: PONY, at: { mapId: MAP_ID.morro } })
      await morro.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'stays on the bank of the river: no riding over the stones, and it comes no further for a whistle nor from an old save',
    async () => {
      const before = clockShiftMs
      const { cookie, doc, id } = await rider('Peao Pedra')
      atLowTide(doc)
      addItem(doc.inventory, HORSE_WHISTLE.itemId, 1)
      const bank = { x: riverGate.x, y: 10.5 }
      const midStones = { x: riverGate.x, y: 5.5 }
      const onTheBank = ({ x, y }: Vec2) => {
        expect(canHorseWait({ grid: maps.river.collision }, { x, y })).toBe(true)
        expect(distance({ x, y }, bank)).toBeLessThan(PIECE_REACH_TILES)
      }

      // Kept in the saddle on the stones, from before: on foot there, with the horse on the bank.
      doc.location = { mapId: MAP_ID.river, ...midStones }
      const river = await openGame(cookie)
      expect(farmerIn(river)).toMatchObject({ ...midStones, riding: '' })
      onTheBank(serverState(river).horses!.get(id)!)

      // One left waiting on the stones is on the bank too, and a whistle from the far stone brings it only there.
      doc.horses.out = { horse: PONY, at: { mapId: MAP_ID.river, ...midStones, facing: 'up', owner: 'Peao' } }
      parkedHorsesOf(store).changed(id)
      onTheBank(serverState(river).horses!.get(id)!)
      Object.assign(farmerIn(river), riverGate)
      const answers = answersOf(river)
      river.send(HORSE_MSG.whistle)
      expect((await answers.next()).refusal).toBeUndefined()
      const horse = serverState(river).horses!.get(id)!
      onTheBank(horse)

      // Ridden up to the stones it goes no further; on foot the same step is fine.
      Object.assign(farmerIn(river), { x: horse.x, y: horse.y })
      river.send(HORSE_MSG.mount)
      expect((await answers.next()).refusal).toBeUndefined()
      Object.assign(farmerIn(river), bank)
      const corrected = inbox<CorrectMessage>(river, FARM_MSG.correct)
      const step = { x: riverGate.x, y: 9, facing: 'up', moving: false }
      clockShiftMs += MINUTE_MS
      river.send(FARM_MSG.move, step)
      expect(await corrected.next()).toEqual(bank)
      river.send(HORSE_MSG.dismount)
      await answers.next()
      Object.assign(farmerIn(river), bank)
      river.send(FARM_MSG.move, step)
      await until(() => farmerIn(river).y === step.y)
      await river.leave()
      clockShiftMs = before
    },
    TIMEOUT_MS,
  )

  it(
    'works the ground only on foot, with the horse out of the garden, and runs the rest from the saddle',
    async () => {
      const { cookie, doc } = await rider('Peao Roca')
      const { u, v, stand } = fieldCell()
      doc.garden = { cols: 5, rows: 4 }
      Object.assign(doc.location, stand)
      const farm = await openGame(cookie)
      const refused = inbox<RefusedMessage>(farm, FARM_MSG.refused)
      const applied = inbox<AppliedCommand>(farm, FARM_MSG.applied)
      const till = { type: 'till', u, v }
      farm.send(FARM_MSG.command, { seq: 1, command: till })
      expect(await refused.next()).toMatchObject({ seq: 1, refusal: HORSE_REFUSAL.onHorse })
      farm.send(FARM_MSG.command, { seq: 2, command: { type: 'readNote' } })
      await appliedTo(applied, 2)

      // Got off in the garden: the horse goes to wait outside it, and the work starts where the farmer is.
      const answers = answersOf(farm)
      farm.send(HORSE_MSG.dismount)
      expect(await answers.next()).toMatchObject(stand)
      const [garden] = gardenFences(doc, world.fieldOrigin)
      const { x, y } = doc.horses.out!.at!
      expect(x > garden!.u0 && x < garden!.u1 && y > garden!.v0 && y < garden!.v1).toBe(false)
      farm.send(FARM_MSG.command, { seq: 3, command: till })
      await appliedTo(applied, 3)
      await farm.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'shows a waiting horse to everyone while its owner is away, until it is called away',
    async () => {
      const ana = await rider('Peao Ana', MAP_ID.village, maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!)
      const beto = await newFarmer('Peao Beto', 'Haras Beto')
      store.getPlayer(beto.id)!.location = { ...ana.doc.location }
      const anas = await openGame(ana.cookie)
      const betos = await openGame(beto.cookie)
      await until(() => stateOf(betos).farmers?.get(anas.sessionId)?.riding === PONY)
      const answers = answersOf(anas)
      anas.send(HORSE_MSG.dismount)
      await answers.next()
      await until(() => stateOf(betos).horses!.get(ana.id)?.horse === PONY)
      expect(stateOf(betos).farmers.get(anas.sessionId)!.riding).toBe('')
      await anas.leave()
      notices.endSeats(ana.id)
      expect(stateOf(betos).horses!.get(ana.id)!.owner).toBe(ana.name)

      const denied = answersOf(betos)
      betos.send(HORSE_MSG.mount)
      expect((await denied.next()).refusal).toBe(HORSE_REFUSAL.noHorse)
      expect(stateOf(betos).horses!.has(ana.id)).toBe(true)

      // Home on the farm, she has it brought to her: it leaves every copy of the village at once.
      ana.doc.horses.out = { horse: PONY, at: { mapId: MAP_ID.farm, x: 23, y: 32.5, facing: 'down', owner: 'Peao' } }
      parkedHorsesOf(store).changed(ana.id)
      await until(() => !stateOf(betos).horses!.has(ana.id))

      // Left in the village again, and then not seen for a week: it goes to the stable with nobody asking.
      ana.doc.horses.out = { horse: PONY, at: { mapId: MAP_ID.village, x: 20, y: 20, facing: 'down', owner: 'Peao' } }
      parkedHorsesOf(store).changed(ana.id)
      await until(() => stateOf(betos).horses!.has(ana.id))
      parkedHorsesOf(store).sendHome(ana.doc.progress.seenAt! + HORSE_GOES_HOME_DAYS * DAY_MS)
      expect(ana.doc.horses).toEqual({ owned: [PONY], out: null })
      await until(() => !stateOf(betos).horses!.has(ana.id))
      await betos.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'comes out of the stable before Guilherme, bought from beside him by day and by nobody far away or at night',
    async () => {
      const before = clockShiftMs
      clockShiftMs = untilBrazilHour(11)
      const { cookie, doc, id } = await rider(
        'Peao Novo',
        MAP_ID.village,
        maps.village.spawns.get(MAP_SPAWN.villageFromFarm),
      )
      doc.horses = { owned: [], out: null }
      doc.progress.level = HORSES[1]!.nivel
      doc.wallet.reis = HORSES[0]!.reis + HORSES[1]!.reis
      const room = await openGame(cookie)
      const answers = inbox<StableReply>(room, STABLE_MSG.result)
      const ask = (request: StableRequest) => {
        room.send(STABLE_MSG.ask, request)
        return answers.next()
      }
      const buyPony = { action: 'buy', horse: PONY } as const
      expect((await ask(buyPony)).refusal).toBe(HORSE_REFUSAL.stallClosed)

      const post = maps.village.spawns.get(npcSpawn('guilherme', 'posto'))!
      const yard = maps.village.spawns.get(npcSpawn('guilherme', 'patio'))!
      Object.assign(farmerIn(room), { x: post.x - 1, y: post.y + 1 })
      expect((await ask(buyPony)).refusal).toBeUndefined()
      const waits = () => serverState(room).horses!.get(id)!
      expect(waits()).toMatchObject({ horse: PONY, fromStable: true })
      expect(distance(waits(), yard)).toBeLessThan(PIECE_REACH_TILES)

      // The next one takes its place in the yard, and the first is home without being led there.
      const colt = HORSES[1]!.id
      const { doc: after } = await ask({ action: 'buy', horse: colt })
      expect(after).toMatchObject({ wallet: { reis: 0 }, horses: { owned: [PONY, colt], out: { horse: colt } } })
      expect(waits().horse).toBe(colt)
      await ask({ action: 'leave' })
      expect(serverState(room).horses!.has(id)).toBe(false)

      clockShiftMs = untilBrazilHour(22)
      expect((await ask({ action: 'take', horse: PONY })).refusal).toBe(HORSE_REFUSAL.stallClosed)
      await room.leave()
      clockShiftMs = before
    },
    TIMEOUT_MS,
  )

  it('is only got on from beside it', async () => {
    const { cookie, doc } = await rider('Peao Longe')
    doc.horses.out = { horse: PONY, at: { mapId: MAP_ID.farm, x: 23, y: 32.5, facing: 'down', owner: 'Peao' } }
    parkedHorsesOf(store).changed(doc.id)
    const farm = await openGame(cookie)
    const answers = answersOf(farm)
    farm.send(HORSE_MSG.mount)
    expect((await answers.next()).refusal).toBe(HORSE_REFUSAL.horseTooFar)
    // Something put on its spot meanwhile: it stepped off, and is got on where it stands now.
    Object.assign(farmerIn(farm), { x: 23, y: 32.5 })
    const { horses } = serverState(farm)
    const applied = inbox<AppliedCommand>(farm, FARM_MSG.applied)
    addItem(doc.inventory, 'oratorio', 1)
    farm.send(FARM_MSG.command, {
      seq: 1,
      command: { type: 'colocar', decoration: 'oratorio', position: { x: 23, y: 32.5 } },
    })
    await appliedTo(applied, 1)
    const at = horses!.get(doc.id)!
    expect(at).not.toMatchObject({ x: 23, y: 32.5 })
    expect(gridOf(farm, MAP_ID.farm).isSquareBlocked(at.x, at.y, FOOTPRINT_HALF_SIZE_TILES)).toBe(false)
    farm.send(HORSE_MSG.mount)
    expect(await answers.next()).toMatchObject({ x: at.x, y: at.y })
    await farm.leave()
  })
})

describe('leaving the game and coming back', () => {
  it.each([
    ...PLACES.map((area) => ({ area, friends: false })),
    ...FRIENDS_PLACES.map((area) => ({ area, friends: true })),
  ])(
    "opens where the farmer stood, one farmer at a time: $area (a friend's: $friends)",
    async ({ area, friends }) => {
      // A character's name is short, and of letters and spaces only.
      const name = `${area.slice(0, 6).replace('-', ' ')}${friends ? ' am' : ''}`
      const player = await newFarmer(`Vai ${name}`, `Volta ${name}`)
      const friend = friends ? await newFarmer(`Dona ${name}`, `Casa ${name}`) : undefined
      buildEverything(store.getPlayer(friend?.id ?? player.id)!)
      const { location } = store.getPlayer(player.id)!
      const onFarm = SEAT_PATH[area] === FARM_ROOM_JOIN_PATH
      if (!onFarm) store.getPlayer(player.id)!.location = { ...location, mapId: area }
      if (area === MAP_ID.brejo) atLowTide(store.getPlayer(player.id)!)

      let game = await openGame(player.cookie, friend && `Casa ${name}`)
      const spot = { area, ...oddSpot(gridOf(game, area)) }
      const farmers = () => (matchMaker.getLocalRoomById(game.roomId).state as unknown as RoomState).farmers
      Object.assign(farmers().get(game.sessionId)!, spot)
      const standsThere = async () => expect(await farmersOf(player.id)).toEqual([{ seat: game.sessionId, ...spot }])
      await standsThere()

      // Opened on another device: the first one ends, and the farmer goes on from where they are.
      game.reconnection.minUptime = 0
      const ended = new Promise<number>((resolve) => game.onLeave.once(resolve))
      game = await openGame(player.cookie)
      expect(await ended).toBe(FARM_CLOSE.replaced)
      await standsThere()

      // The game closed or the connection lost: the farmer waits there for the same time, and is taken over.
      for (const leave of [closeBrowser, dropConnection]) {
        const hold = vi.spyOn(matchMaker.getLocalRoomById(game.roomId), 'allowReconnection')
        await leave(game)
        expect(hold).toHaveBeenCalledExactlyOnceWith(expect.anything(), SEAT_HOLD_SECONDS)
        hold.mockRestore()
        await standsThere()
        game = await openGame(player.cookie)
        await standsThere()
      }

      // The connection comes back by itself: the same seat.
      game.reconnection.minUptime = 0
      const again = new Promise<void>((resolve) => game.onReconnect.once(resolve))
      await dropConnection(game)
      await again
      await standsThere()

      // Much later nobody stands there any more, and the game still opens at that spot.
      await closeBrowser(game)
      notices.endSeats(player.id)
      expect(await farmersOf(player.id)).toEqual([])
      game = await openGame(player.cookie)
      await standsThere()
      await game.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'opens on the nearest free ground when something was put on the spot meanwhile',
    async () => {
      const player = await newFarmer('Bia Pedra', 'Sítio Bia Pedra')
      const doc = store.getPlayer(player.id)!
      const first = await openGame(player.cookie)
      const spot = { x: 23, y: 32.5 }
      expect(gridOf(first, MAP_ID.farm).isSquareBlocked(spot.x, spot.y, FOOTPRINT_HALF_SIZE_TILES)).toBe(false)
      const state = matchMaker.getLocalRoomById(first.roomId).state as unknown as RoomState
      Object.assign(state.farmers.get(first.sessionId)!, spot)
      await first.leave()
      doc.layout.placed.push({
        id: doc.layout.nextPlacedId++,
        map: MAP_ID.farm,
        frame: 'oratorio',
        position: { ...spot },
      })

      const back = await openGame(player.cookie)
      const [at] = await farmersOf(player.id)
      expect(gridOf(back, MAP_ID.farm).isSquareBlocked(at!.x, at!.y, FOOTPRINT_HALF_SIZE_TILES)).toBe(false)
      expect(Math.hypot(at!.x - spot.x, at!.y - spot.y)).toBeLessThan(2)
      // The client starts from the doc: it says the same place.
      expect(doc.location).toMatchObject({ x: at!.x, y: at!.y })
      await back.leave()
    },
    TIMEOUT_MS,
  )

  it(
    'opens outside the door of a coop being made bigger, whose new room is walkable once it is done',
    async () => {
      const owner = await newFarmer('Nena Obra', 'Sítio Nena Obra')
      const guest = await newFarmer('Rui Obra', 'Sítio Rui Obra')
      const doc = store.getPlayer(owner.id)!
      buildEverything(doc)
      let visit = await openGame(guest.cookie, 'Sítio Nena Obra')
      const seat = () =>
        (matchMaker.getLocalRoomById(visit.roomId).state as unknown as RoomState).farmers.get(visit.sessionId)!
      Object.assign(seat(), { area: INTERIOR_MAP.coop, x: 1.5, y: 1.5 })
      await closeBrowser(visit)
      notices.endSeats(guest.id)
      await until(() => !matchMaker.getLocalRoomById(visit.roomId))

      doc.layout.placed.find(({ frame }) => frame === 'galinheiro_8')!.frame = 'galinheiro_12'
      expect(startBuild(doc, BUILD_ID.coop12, COOP_FOOT, Date.now() + clockShiftMs)).toBeNull()
      visit = await openGame(guest.cookie)
      expect(seat()).toMatchObject({ area: MAP_ID.farm, x: COOP_FOOT.x, y: COOP_FOOT.y + 2 })
      expect(store.getPlayer(guest.id)!.steal.visit).not.toHaveProperty('area')

      // Done: the farm's next tick (its owner comes in) opens the bigger room, walls and all.
      doc.builds[0]!.readyAt = 0
      const home = await openGame(owner.cookie)
      await until(() => doc.coop.size === 12)
      const entries = inbox<EnterReply>(visit, TRAVEL_MSG.entered)
      visit.send(TRAVEL_MSG.enter, { door: 'galinheiro' })
      expect(await entries.next()).toMatchObject({ refused: false, area: INTERIOR_MAP.coop })
      const past = maps.coops[8].widthTiles + 0.5
      expect(gridOf(visit, INTERIOR_MAP.coop).isSquareBlocked(past, 3.5, FOOTPRINT_HALF_SIZE_TILES)).toBe(false)
      await visit.leave()
      await home.leave()
    },
    TIMEOUT_MS,
  )
})
