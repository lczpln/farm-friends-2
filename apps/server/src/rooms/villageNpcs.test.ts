import { readFileSync } from 'node:fs'
import {
  ANA_TIPS,
  MINUTE_MS,
  NPC_TALK_HOLD_MS,
  NPC_LINES,
  VILLAGE_NPCS,
  VILLAGE_NPC_IDS,
  loadTiledMap,
  npcSpawn,
  type GameMap,
  type TiledMap,
  type Vec2,
  type VillageNpcId,
} from '@ff2/shared'
import { beforeAll, describe, expect, it } from 'vitest'
import { SERVER_PATHS } from '../paths'
import { VillageNpcs, type NpcFields } from './villageNpcs'
import { NPC_TICK_MS } from './constants'

let map: GameMap

beforeAll(() => {
  map = loadTiledMap(JSON.parse(readFileSync(SERVER_PATHS.villageMap, 'utf8')) as TiledMap)
})

/** An instant at a Brasília wall-clock time (UTC-3) on a fixed day. */
const brasilia = (hour: number, minute = 0) => Date.UTC(2026, 11, 11, hour + 3, minute)

function village(now: number): VillageNpcs {
  return new VillageNpcs(map, now, (): NpcFields => ({
    name: '',
    look: '',
    x: 0,
    y: 0,
    facing: 'down',
    moving: false,
    outside: false,
  }))
}

/** Runs the room's ticks for a while; returns the clock after. */
function run(npcs: VillageNpcs, from: number, ms: number, players: readonly Vec2[] = []): number {
  let now = from
  for (let elapsed = 0; elapsed < ms; elapsed += NPC_TICK_MS) {
    now += NPC_TICK_MS
    npcs.update(NPC_TICK_MS, now, players)
  }
  return now
}

const spot = (npc: VillageNpcId, which: 'posto' | 'casa') => map.spawns.get(npcSpawn(npc, which))!
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y)

describe('village NPCs', () => {
  it('stand at their posts by day and are indoors at night', () => {
    const day = village(brasilia(10))
    const night = village(brasilia(3))
    for (const npc of VILLAGE_NPC_IDS) {
      expect(day.stateOf(npc).outside).toBe(true)
      expect(distance(day.stateOf(npc), spot(npc, 'posto'))).toBeLessThan(0.01)
      expect(night.stateOf(npc).outside).toBe(false)
    }
  })

  it('come out of their doors at the 5h bell and walk to their posts', () => {
    const npcs = village(brasilia(4, 59))
    const now = run(npcs, brasilia(4, 59), MINUTE_MS + 200)
    const cida = npcs.stateOf('cida')
    expect(cida.outside).toBe(true)
    expect(cida.moving).toBe(true)
    run(npcs, now, 20_000)
    for (const npc of VILLAGE_NPC_IDS) {
      expect(npcs.stateOf(npc).moving).toBe(false)
      expect(distance(npcs.stateOf(npc), spot(npc, 'posto'))).toBeLessThan(0.1)
    }
  })

  it('walk home at 19h and go in', () => {
    const npcs = village(brasilia(18, 59))
    const now = run(npcs, brasilia(18, 59), MINUTE_MS + 200)
    expect(npcs.stateOf('lurdinha').outside).toBe(true)
    run(npcs, now, 20_000)
    for (const npc of VILLAGE_NPC_IDS) expect(npcs.stateOf(npc).outside).toBe(false)
  })

  it('walk around the fair square once at their stroll minute and come back', () => {
    const start = VILLAGE_NPCS.ana.strollMinute
    const before = brasilia(Math.floor(start / 60), (start % 60) - 1)
    const npcs = village(before)
    let now = run(npcs, before, MINUTE_MS + 200)
    const ana = npcs.stateOf('ana')
    expect(ana.moving).toBe(true)
    now = run(npcs, now, 2 * MINUTE_MS)
    expect(ana.moving).toBe(false)
    expect(distance(ana, spot('ana', 'posto'))).toBeLessThan(0.1)
    // Only once a day: the rest of the minute does not start another walk.
    run(npcs, now, 10_000)
    expect(ana.moving).toBe(false)
  })

  it('stop and turn to a player who comes close while walking', () => {
    const npcs = village(brasilia(4, 59))
    const now = run(npcs, brasilia(4, 59), MINUTE_MS + 1000)
    const cida = npcs.stateOf('cida')
    const at = { x: cida.x, y: cida.y }
    const player = { x: cida.x + 1, y: cida.y + 1 }
    run(npcs, now, 3000, [player])
    expect(cida.moving).toBe(false)
    expect(distance(cida, at)).toBeLessThan(0.01)
    expect(cida.facing).toBe('down')
  })

  it('answer a talk in reach, hold still after it, and sleep at night', () => {
    const now = brasilia(10)
    const npcs = village(now)
    const cedinho = npcs.stateOf('cedinho')
    const beside = { x: cedinho.x - 1, y: cedinho.y }
    expect(npcs.talk('cedinho', beside, now, [], false, () => 0.99)).toBe(6)
    expect(cedinho.facing).not.toBe(VILLAGE_NPCS.cedinho.postFacing)
    expect(npcs.talk('cedinho', { x: cedinho.x + 5, y: cedinho.y }, now, [])).toBe('far')
    expect(village(brasilia(22)).talk('cedinho', beside, brasilia(22), [])).toBe('asleep')
    expect(NPC_TALK_HOLD_MS).toBeGreaterThan(0)
  })

  it('cycles through eight distinct tips per player without advancing Ana’s story or skipping refused tips', () => {
    const day = brasilia(10)
    const npcs = village(day)
    const beside = spot('ana', 'posto')
    const seen = ['intro']
    expect(ANA_TIPS).toHaveLength(8)
    expect(new Set(ANA_TIPS).size).toBe(8)
    expect(npcs.talk('ana', { x: 0, y: 0 }, day, seen, true)).toBe('far')
    expect(village(brasilia(22)).talk('ana', beside, brasilia(22), seen, true)).toBe('asleep')
    expect(seen).toEqual(['intro'])
    expect(npcs.talk('ana', beside, day, seen, true)).toBe(0)
    expect(npcs.talk('ana', beside, day, seen)).toBe(0)
    expect(npcs.talk('ana', beside, day, [], true)).toBe(0)
    const restored = [...seen]
    const other = village(day)
    for (let i = 1; i <= ANA_TIPS.length * 2; i++) {
      expect(other.talk('ana', beside, day, restored, true)).toBe(i % ANA_TIPS.length)
    }
    expect(other.talk('ana', beside, day, restored)).toBe(1)
    expect(restored).toHaveLength(3)
    expect(restored[0]).toBe('intro')
  })

  it('only advances Ana’s story for the listener, after successful talks, across village copies', () => {
    const day = brasilia(10)
    const npcs = village(day)
    const beside = spot('ana', 'posto')
    const seen = ['intro']
    expect(npcs.talk('ana', { x: 0, y: 0 }, day, seen)).toBe('far')
    expect(village(brasilia(22)).talk('ana', beside, brasilia(22), seen)).toBe('asleep')
    expect(seen).toEqual(['intro'])
    expect(npcs.talk('ana', beside, day, seen)).toBe(0)
    expect(npcs.talk('ana', beside, day, [])).toBe(0)
    const restored = [...seen]
    const other = village(day)
    expect(other.talk('ana', beside, day, restored)).toBe(1)
    const indexes = [0, 1]
    for (let turn = 2; turn < NPC_LINES.ana.length * 3; turn++) {
      const line = other.talk('ana', beside, day, restored)
      if (typeof line !== 'number') throw new Error(line)
      expect(line).not.toBe(indexes.at(-1))
      indexes.push(line)
    }
    const lines = indexes.map((i) => NPC_LINES.ana[i]!)
    expect(new Set(lines.slice(0, NPC_LINES.ana.length)).size).toBe(NPC_LINES.ana.length)
    expect(
      lines
        .filter((line) => line.includes('metro'))
        .map((line) =>
          line.match(/(um metro e meio|um metro|dois metros|três metros|quatro metros)/i)?.[0].toLowerCase(),
        ),
    ).toEqual(['um metro', 'um metro e meio', 'dois metros', 'três metros', 'quatro metros'])
    expect(restored).toHaveLength(2)
    expect(restored[0]).toBe('intro')
  })

  it('reports Tia Lurdinha at her post only by day, at her post, and within reach', () => {
    const day = brasilia(10)
    const npcs = village(day)
    const lurdinha = npcs.stateOf('lurdinha')
    const beside = { x: lurdinha.x - 1, y: lurdinha.y }
    expect(npcs.isAtPost('lurdinha', beside, day)).toBe(true)
    expect(npcs.isAtPost('lurdinha', { x: lurdinha.x + 6, y: lurdinha.y }, day)).toBe(false)
    expect(village(brasilia(22)).isAtPost('lurdinha', beside, brasilia(22))).toBe(false)
  })
})
