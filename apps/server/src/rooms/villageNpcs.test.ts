import { readFileSync } from 'node:fs'
import {
  pandoraReply,
  createPlayerDoc,
  defaultStarterLook,
  PANDORA,
  CAT_LINES,
  CAT_MEOW_MIN_GAP_MS,
  strollSpawn,
  triggersAllergy,
  ANA_TIPS,
  MINUTE_MS,
  NPC_TALK_HOLD_MS,
  NPC_LINES,
  VILLAGE_DAYS,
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
import { VillageRoomState } from './VillageRoomState'
import { VillageCat } from './villageCat'
import type { NpcFields } from './npcState'
import { VillageNpcs } from './villageNpcs'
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
    const start = VILLAGE_DAYS.ana.strollMinute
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

  it('stay at the post when the village opens again before they set off home (a check moves the clock)', () => {
    const day = brasilia(10)
    const npcs = village(day)
    const cedinho = npcs.stateOf('cedinho')
    npcs.talk('cedinho', cedinho, day, [])
    run(npcs, brasilia(2), 5_000)
    // Past the hold of that talk, for as long as a walk home takes.
    run(npcs, day, NPC_TALK_HOLD_MS + 20_000)
    expect(distance(cedinho, spot('cedinho', 'posto'))).toBeLessThan(0.1)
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

  it('take Tia Lurdinha and Patricia home to Tio Cedinho at 19h, and Tia Lurdinha back to her stall at 5h', () => {
    const npcs = village(brasilia(18, 59))
    const home = spot('cedinho', 'casa')
    run(npcs, brasilia(18, 59), 2 * MINUTE_MS)
    for (const npc of ['lurdinha', 'patricia', 'cedinho'] as const) {
      expect(npcs.stateOf(npc).outside).toBe(false)
      expect(distance(npcs.stateOf(npc), home)).toBeLessThan(0.1)
    }
    const dawn = run(npcs, brasilia(28, 59), 2 * MINUTE_MS)
    expect(npcs.isAtPost('lurdinha', spot('lurdinha', 'posto'), dawn)).toBe(true)
  })

  it('answer a talk in reach, hold still after it, and sleep at night', () => {
    const now = brasilia(10)
    const npcs = village(now)
    const cedinho = npcs.stateOf('cedinho')
    const beside = { x: cedinho.x - 1, y: cedinho.y }
    expect(npcs.talk('cedinho', beside, now, [])).toBe(0)
    expect(cedinho.facing).not.toBe(VILLAGE_DAYS.cedinho.postFacing)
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

  it.each(['pandora', 'quatro', 'lambari'])('replays the bridge clue once for a returning angler at %s', (line) => {
    const doc = createPlayerDoc({
      id: 'ana',
      look: defaultStarterLook('mulher'),
      farm: { name: 'Ponte', biome: 'campo', world: { x: 0, y: 0 } },
      spawn: { mapId: 'vila', x: 1, y: 1 },
      now: 0,
    })
    doc.story.seen = ['ana:pintado:' + line]
    doc.fishing.album.pintado = { caught: 1, bestCm: 112, bestQuality: 2 }
    expect(pandoraReply(doc, [...doc.story.seen])).toBeUndefined()
    expect(doc.story.seen).toEqual(['ana:pintado:' + line])
    doc.repairs.ponte = 1
    expect(pandoraReply(doc, [...doc.story.seen])).toBe(7)
    expect(doc.story.seen).toEqual(['ana:pintado:' + line, PANDORA.clue])
    expect(pandoraReply(doc, [...doc.story.seen])).toBeUndefined()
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

describe('village cat', () => {
  it('includes the third tile and waits a full minute before the next sneeze', () => {
    const cat = { x: 0, y: 1 }
    expect(triggersAllergy(cat, { x: 3.01, y: 1 }, 60_000)).toBe(false)
    expect(triggersAllergy(cat, { x: 3, y: 1 }, 59_999)).toBe(false)
    expect(triggersAllergy(cat, { x: 3, y: 1 }, 60_000)).toBe(true)
  })
  it('startles, runs and leaves Patricia free to sell and return to her post', () => {
    let now = brasilia(10)
    const npcs = village(now)
    const patricia = npcs.stateOf('patricia')
    const post = { x: patricia.x, y: patricia.y }
    const cat = new VillageRoomState().cat
    const actor = new VillageCat(map, cat, now, () => 0)
    function tick() {
      now += NPC_TICK_MS
      npcs.update(NPC_TICK_MS, now, [post])
      actor.update(NPC_TICK_MS, now, npcs)
    }
    const deadline = now + 15_000
    while (!cat.sneezing && now < deadline) tick()
    expect(cat.pose).toBe('susto')
    expect(cat.line).toBe(CAT_LINES[0])
    const start = { x: cat.x, y: cat.y }
    const reaction = now
    while (now < reaction + 1500) tick()
    expect(Math.hypot(cat.x - start.x, cat.y - start.y)).toBeCloseTo(2)
    expect(Math.hypot(patricia.x - post.x, patricia.y - post.y)).toBeCloseTo(1)
    expect(npcs.isAtPost('patricia', { x: post.x - 2.4, y: post.y }, now)).toBe(true)
    expect(npcs.isAtPost('patricia', { x: post.x - 3, y: post.y }, now)).toBe(false)
    while (now < reaction + 4500) tick()
    expect(patricia).toMatchObject(post)
    expect(cat.line).toBe('')
  })
  it('takes daytime breaks, spaces out meows and sleeps on the square after closing', () => {
    let now = brasilia(10)
    const npcs = village(now)
    const cat = new VillageRoomState().cat
    const actor = new VillageCat(map, cat, now, () => 0)
    const square = map.spawns.get(strollSpawn(0))!
    let last = -Infinity
    let napped = false
    let blocked = false
    for (let elapsed = 0; elapsed < 150_000; elapsed += NPC_TICK_MS) {
      now += NPC_TICK_MS
      const count = cat.meows
      npcs.update(NPC_TICK_MS, now, [])
      actor.update(NPC_TICK_MS, now, npcs)
      if (cat.meows > count) {
        expect(now - last).toBeGreaterThanOrEqual(CAT_MEOW_MIN_GAP_MS)
        last = now
      }
      blocked ||= map.collision.isBlockedAt(cat.x, cat.y)
      if (cat.pose === 'dormir') napped = true
    }
    expect(cat.meows).toBeGreaterThan(1)
    expect(napped).toBe(true)
    expect(blocked).toBe(false)
    const count = cat.meows
    for (let elapsed = 0; elapsed < 60_000; elapsed += NPC_TICK_MS)
      actor.update(NPC_TICK_MS, brasilia(19) + elapsed, npcs)
    expect(cat).toMatchObject({ ...square, pose: 'dormir', meows: count })
  })
})
