import { readFileSync } from 'node:fs'
import { DANILO_BOX_PAUSE_MS, FARM_PIECE, MAP_SPAWN, loadTiledMap, type GameMap, type TiledMap } from '@ff2/shared'
import { beforeAll, describe, expect, it } from 'vitest'
import { SERVER_PATHS } from '../paths'
import { NPC_TICK_MS } from './constants'
import { DaniloVisit, standBeside, type DaniloEvent } from './daniloVisit'
import type { NpcFields } from './villageNpcs'

let map: GameMap

beforeAll(() => {
  map = loadTiledMap(JSON.parse(readFileSync(SERVER_PATHS.farmMap, 'utf8')) as TiledMap)
})

function visit(): DaniloVisit {
  const fields: NpcFields = { name: '', look: '', x: 0, y: 0, facing: 'down', moving: false, outside: false }
  const gate = map.spawns.get(MAP_SPAWN.farmFromVillage)!
  const box = map.pieces.find((piece) => piece.piece === FARM_PIECE.shippingBox)!.position
  return new DaniloVisit(fields, gate, standBeside(map.collision, box, 2), box, map.collision)
}

/** Runs the room's ticks until an event or the time runs out; returns the event and the clock. */
function runUntilEvent(danilo: DaniloVisit, from: number, maxMs: number): { event: DaniloEvent; now: number } {
  let now = from
  for (let elapsed = 0; elapsed < maxMs; elapsed += NPC_TICK_MS) {
    now += NPC_TICK_MS
    const event = danilo.update(NPC_TICK_MS, now)
    if (event) return { event, now }
  }
  return { event: null, now }
}

describe('Danilo on the farm', () => {
  it('is away and unseen until his round starts', () => {
    const danilo = visit()
    expect(danilo.active).toBe(false)
    expect(danilo.state.outside).toBe(false)
    expect(danilo.update(NPC_TICK_MS, NPC_TICK_MS)).toBeNull()
  })

  it('walks from the gate to the box, pauses there, and leaves through the gate', () => {
    const danilo = visit()
    const gate = map.spawns.get(MAP_SPAWN.farmFromVillage)!
    danilo.start()
    expect(danilo.state.outside).toBe(true)

    const atBox = runUntilEvent(danilo, 0, 60_000)
    expect(atBox.event).toBe('atBox')
    const box = map.pieces.find((piece) => piece.piece === FARM_PIECE.shippingBox)!.position
    expect(Math.hypot(danilo.state.x - box.x, danilo.state.y - box.y)).toBeLessThan(2.5)

    // He stays put for the pause, then heads out.
    const stay = runUntilEvent(danilo, atBox.now, DANILO_BOX_PAUSE_MS - NPC_TICK_MS)
    expect(stay.event).toBeNull()
    expect(danilo.state.moving).toBe(false)

    const gone = runUntilEvent(danilo, stay.now, 60_000)
    expect(gone.event).toBe('gone')
    expect(danilo.active).toBe(false)
    expect(danilo.state.outside).toBe(false)
    expect(Math.hypot(danilo.state.x - gate.x, danilo.state.y - gate.y)).toBeLessThan(0.1)
  })

  it('stands on a free cell beside the box, never on it', () => {
    const box = map.pieces.find((piece) => piece.piece === FARM_PIECE.shippingBox)!.position
    const stand = standBeside(map.collision, box, 2)
    expect(map.collision.isBlockedAt(stand.x, stand.y)).toBe(false)
    expect(stand).not.toEqual(box)
  })
})
