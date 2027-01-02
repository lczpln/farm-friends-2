import { createServer, type Server } from 'node:http'
import { Client, type Room } from '@colyseus/sdk'
import {
  FARM_MSG,
  MAP_ID,
  MAP_SPAWN,
  ROOMS_WS_PATH,
  WORLD_CELLS,
  weatherHourOf,
  type GaugesMessage,
  type PlayerDoc,
  type WeatherHour,
  type WorldPoint,
} from '@ff2/shared'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { PlayerNotices } from '../social/PlayerNotices'
import { GameStore } from '../store/GameStore'
import { FIXED_NOW, samplePlayerDoc } from '../testing/fixtures'
import { attachGameRooms, type GameRooms, type SeatReservation } from './attachGameRooms'
import { loadFarmWorlds } from './farmWorld'
import { loadTrailMapBuilder } from './trailMaps'
import { loadWorldMaps, type WorldMaps } from './worldMaps'

// The farm settles its works once a minute: here often enough for a test.
vi.mock(import('./constants'), async (original) => ({ ...(await original()), OWNER_TICK_MS: 200 }))

const HOUR = weatherHourOf(FIXED_NOW)
const CALM_SKY = {
  rainMm: 0,
  cloud: 0,
  temperature: 20,
  humidity: 0.5,
  windU: 0,
  windV: 0,
  fog: 0,
  storm: 0,
  dew: 0,
  frost: 0,
}
const FARM_POINT = samplePlayerDoc('any').farm.world
const FARM_CHANCE = 0.3
const ELSEWHERE_CHANCE = 0.9

/** An hour with 1 mm everywhere. */
function wetHour(hour: number): WeatherHour {
  const fill = (value: number) => WORLD_CELLS.map(() => value)
  return {
    hour,
    temperature: fill(20),
    humidity: fill(0.5),
    rainMm: fill(1),
    cloud: fill(0),
    wind: fill(0),
    dew: fill(0),
    frost: fill(0),
    storm: fill(0),
  }
}

let store: GameStore
let maps: WorldMaps
let rooms: GameRooms
let server: Server

beforeAll(async () => {
  store = new GameStore({ loadAll: async () => ({ players: [], worldDocs: {} }), save: async () => undefined })
  await store.hydrate()
  const worlds = await loadFarmWorlds()
  maps = await loadWorldMaps(worlds.plain.map)
  server = createServer()
  const weather = {
    hour: HOUR,
    skyAt: () => CALM_SKY,
    // Anywhere but over the farms another chance is read, so a map that tells its own point's is caught.
    rainChanceAt: (point: WorldPoint) =>
      point.x === FARM_POINT.x && point.y === FARM_POINT.y ? FARM_CHANCE : ELSEWHERE_CHANCE,
    hours: async () => [],
    recentHours: (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => wetHour(from + i)),
  }
  rooms = await attachGameRooms(server, {
    weather,
    maps,
    worlds,
    store,
    now: () => FIXED_NOW,
    random: () => 0.7,
    notices: new PlayerNotices(),
    friends: { nameOf: async () => null, areFriends: async () => false },
    buildTrailMap: await loadTrailMapBuilder(),
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
})

afterAll(async () => {
  await rooms.close()
  server.close()
})

function farmer(id: string, location: PlayerDoc['location'], station: number): PlayerDoc {
  const doc = samplePlayerDoc(id)
  doc.location = location
  doc.repairs.estacao = station
  store.addPlayer(doc)
  return doc
}

const authOf = (doc: PlayerDoc) => ({ playerId: doc.id, name: doc.id })

/** Takes the seat and keeps every reading told from then on. */
async function sit(seat: SeatReservation): Promise<{ room: Room; told: GaugesMessage['gauges'][] }> {
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('no test port')
  const room = await new Client('http://127.0.0.1:' + address.port + ROOMS_WS_PATH).consumeSeatReservation(seat)
  const told: GaugesMessage['gauges'][] = []
  room.onMessage('*', () => {})
  room.onMessage(FARM_MSG.gauges, (message: GaugesMessage) => told.push(message.gauges))
  return { room, told }
}

/** Tio is about to finish the station's first level. */
function stationAlmostReady(doc: PlayerDoc): void {
  doc.builds.push({
    id: 1,
    what: { repair: 'estacao', level: 1 },
    place: null,
    startedAt: 0,
    readyAt: FIXED_NOW + 1,
    helpers: [],
  })
}

describe("the farm's weather instruments, read everywhere", () => {
  it("tells a player their own farm's readings away from it, the whole week's rain included", async () => {
    const hill = farmer('Lu', { mapId: MAP_ID.morro, ...maps.morro.spawns.get(MAP_SPAWN.morroFromVillage)! }, 2)
    const { room, told } = await sit(await rooms.seatInForest(authOf(hill)))
    await vi.waitFor(() => expect(told[0]).toMatchObject({ rainChance: FARM_CHANCE, rainWeekMm: 7 * 24 }))
    await room.leave()
  })

  it.each(['farm', 'village'] as const)('reads a station finished with its owner on the %s at once', async (where) => {
    const spot =
      where === 'farm'
        ? { mapId: MAP_ID.farm, x: 12, y: 30 }
        : { mapId: MAP_ID.village, ...maps.village.spawns.get(MAP_SPAWN.villageFromFarm)! }
    const doc = farmer(where, spot, 0)
    stationAlmostReady(doc)
    const auth = authOf(doc)
    const { room, told } = await sit(await (where === 'farm' ? rooms.seatIn(doc.id, auth) : rooms.seatInVillage(auth)))
    await vi.waitFor(() => expect(told[0]).toEqual({}))
    doc.builds[0]!.readyAt = FIXED_NOW
    await vi.waitFor(() => expect(told.at(-1)).toEqual({ rainChance: FARM_CHANCE }), { timeout: 5000 })
    await room.leave()
  })
})
