import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { CollisionGrid } from '../collision/CollisionGrid'
import { executeFarmCommand, replayFarmCommand, type FarmState } from '../commands/farmState'
import { HOUR_MS } from '../constants/time'
import type { FarmContext } from '../farming/plots'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { cloneDoc, type WildPlace } from '../player/PlayerDoc'
import { GATE_CLEAR_TILES } from './growthGround'
import { coverOf, GROWING_BOXES, isHiddenBehind } from './pieceBoxes'
import { GROWN_WILD_FIRST_ID } from './wildIds'
import { epochHourOf, growWilds, MAX_DRAWN_HOURS, poissonCount, ROCK_GROWTH } from './wildGrowth'
import { WILD_FRAME } from './wildSheets'
import { grownSpots, isWildStandingIn, wildSpotOf, wildSpotsOf } from './wildSpots'
import { cutWild } from './wilds'

const T0 = Date.UTC(2026, 11, 16, 12)
const WEEK_HOURS = 7 * 24
const SIZE = 24
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))
const square = (u0: number, v0: number, u1: number, v1: number) => [
  { x: u0, y: v0 },
  { x: u1, y: v0 },
  { x: u1, y: v1 },
  { x: u0, y: v1 },
]
const HOUSE: MapPiece = { id: 1, piece: 'casa-pedra', position: { x: 6, y: 7 }, footprint: square(5, 5, 7.5, 7) }
const MAP_ROCK: MapPiece = {
  id: 2,
  piece: WILD_FRAME.smallRock,
  position: { x: 15.5, y: 15.5 },
  footprint: square(15.25, 15.3, 15.75, 15.7),
}
const MAP_BIG_ROCK: MapPiece = {
  id: 3,
  piece: WILD_FRAME.bigRock,
  position: { x: 20.5, y: 4.5 },
  footprint: square(19.8, 3.98, 21.18, 5.02),
}
const TREE: MapPiece = {
  id: 6,
  piece: 'arvore',
  position: { x: 10.5, y: 16.5 },
  footprint: square(10.3, 16.3, 10.7, 16.7),
}
const TUFT: MapPiece = { id: 4, piece: 'tufo_p', position: { x: 3.5, y: 3.5 }, footprint: [] }
const DOOR = square(11, 23, 13, 24)
const FIELD = square(2, 13, 7, 18)
const PATH_ROW = 10

const map: GameMap = {
  widthTiles: SIZE,
  heightTiles: SIZE,
  collision: new CollisionGrid(SIZE, SIZE),
  blockers: [],
  pieces: [HOUSE, MAP_ROCK, MAP_BIG_ROCK, TUFT, TREE],
  spawns: new Map(),
  zones: [{ name: 'field', kind: 'plot', area: FIELD }],
  doors: [{ name: 'porteira', targetMap: 'vila', targetSpawn: 'da-fazenda', area: DOOR }],
}
const wilds = wildSpotsOf(map)

function farmGround(): Ground {
  const ground = new Ground(tileset, SIZE, SIZE)
  for (let u = 0; u < SIZE; u++) ground.setCell(u, PATH_ROW, GROUND_TERRAIN.path)
  return ground
}

function farm(random: () => number = seeded(1)): FarmContext {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
  doc.wildGrowth.drawnHour = epochHourOf(T0)
  return { doc, ground: farmGround(), now: T0, wilds, random }
}

/** Small, repeatable dice (mulberry32). */
function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const away = (ctx: FarmContext, hours: number, farmers: WildPlace[] = []): number[] => {
  ctx.now += hours * HOUR_MS
  return growWilds(ctx, farmers)
}
const rocksOf = (ctx: FarmContext) =>
  grownSpots(ctx.doc).filter((spot) => spot.frame === WILD_FRAME.smallRock || spot.frame === WILD_FRAME.bigRock)
const chebyshev = (a: { u: number; v: number }, b: { u: number; v: number }) =>
  Math.max(Math.abs(a.u - b.u), Math.abs(a.v - b.v))

describe('poissonCount', () => {
  it('turns a roll into a count with the given mean', () => {
    expect(poissonCount(1, 0)).toBe(0)
    expect(poissonCount(1, Math.exp(-1) - 1e-9)).toBe(0)
    expect(poissonCount(1, Math.exp(-1) + 1e-9)).toBe(1)
    let sum = 0
    const random = seeded(7)
    for (let i = 0; i < 4000; i++) sum += poissonCount(5, random())
    expect(sum / 4000).toBeCloseTo(5, 0)
  })
})

describe('rocks growing on free grass (#147)', () => {
  it('only starts counting the first time the farm is seen: nothing is owed before', () => {
    const ctx = farm(() => {
      throw new Error('no dice on the first sight')
    })
    ctx.doc.wildGrowth.drawnHour = null
    expect(growWilds(ctx, [])).toEqual([])
    expect(ctx.doc.wildGrowth.drawnHour).toBe(epochHourOf(T0))
    // The same hour again draws nothing either.
    expect(growWilds(ctx, [])).toEqual([])
  })

  it('draws about 5 rocks for a week away, all at once', () => {
    let total = 0
    const farms = 300
    for (let seed = 1; seed <= farms; seed++) total += away(farm(seeded(seed)), WEEK_HOURS).length
    expect(total / farms).toBeGreaterThan(4.5)
    expect(total / farms).toBeLessThan(5.5)
  })

  it('grows them on free grass only: never on the path, by the gate, in the field or touching a piece', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const ctx = farm(seeded(seed))
      away(ctx, MAX_DRAWN_HOURS)
      for (const rock of rocksOf(ctx)) {
        expect(Math.abs(rock.v - PATH_ROW)).toBeGreaterThan(1)
        // The gate's clear area: the door's cells and GATE_CLEAR_TILES round them.
        const nearGate = rock.u >= 11 - GATE_CLEAR_TILES && rock.u <= 12 + GATE_CLEAR_TILES && rock.v >= 23 - 2
        expect(nearGate).toBe(false)
        expect(rock.u >= 2 && rock.u < 7 && rock.v >= 13 && rock.v < 18).toBe(false)
        // Not on nor beside the house (cells 5-7 x 5-6) or the map's rocks.
        expect(rock.u >= 4 && rock.u <= 8 && rock.v >= 4 && rock.v <= 7).toBe(false)
        expect(chebyshev(rock, { u: 15, v: 15 })).toBeGreaterThanOrEqual(ROCK_GROWTH.spacing)
        // Inside the map with a cell of grass all round.
        expect(Math.min(rock.u, rock.v)).toBeGreaterThan(0)
        expect(Math.max(rock.u, rock.v)).toBeLessThan(SIZE - 1)
      }
    }
  })

  it('keeps 3 cells between rocks and never stands more than 25 rocks, 5 of them big', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const ctx = farm(seeded(seed))
      away(ctx, MAX_DRAWN_HOURS)
      const rocks: { u: number; v: number; frame: string }[] = [
        ...rocksOf(ctx),
        { u: 15, v: 15, frame: WILD_FRAME.smallRock },
        { u: 20, v: 4, frame: WILD_FRAME.bigRock },
      ]
      expect(rocks.length).toBeLessThanOrEqual(ROCK_GROWTH.cap)
      expect(rocks.filter((rock) => rock.frame === WILD_FRAME.bigRock).length).toBeLessThanOrEqual(5)
      for (const a of rocks) {
        for (const b of rocks) if (a !== b) expect(chebyshev(a, b)).toBeGreaterThanOrEqual(ROCK_GROWTH.spacing)
      }
    }
  })

  it('never grows a rock where a tree or the house in front hides it (critic)', () => {
    const covers = [coverOf(TREE.piece, 10.5, 16.5)!, coverOf(HOUSE.piece, 6, 7)!]
    for (let seed = 1; seed <= 60; seed++) {
      const ctx = farm(seeded(seed))
      away(ctx, MAX_DRAWN_HOURS)
      for (const rock of rocksOf(ctx)) {
        const box = GROWING_BOXES[rock.frame]!
        for (const cover of covers) expect(isHiddenBehind(cover, rock.position.x, rock.position.y, box)).toBe(false)
      }
    }
  })

  it('fills the cap over two months away', () => {
    const ctx = farm(seeded(3))
    away(ctx, MAX_DRAWN_HOURS)
    // The two map rocks count in the cap; a small test map may run out of room first.
    expect(rocksOf(ctx).length + 2).toBeGreaterThan(15)
  })

  it('grows nothing on a farmer or beside one, nor on tilled soil', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const ctx = farm(seeded(seed))
      ctx.ground.setCell(18, 18, GROUND_TERRAIN.tilled)
      away(ctx, MAX_DRAWN_HOURS, [{ u: 12.5, v: 16.5 }])
      for (const rock of rocksOf(ctx)) {
        expect(chebyshev(rock, { u: 12, v: 16 })).toBeGreaterThan(1)
        expect(chebyshev(rock, { u: 18, v: 18 })).toBeGreaterThan(1)
      }
    }
  })

  it('skips a rock when no free grass is left', () => {
    const ctx = farm(seeded(5))
    for (let v = 0; v < SIZE; v++) for (let u = 0; u < SIZE; u++) ctx.ground.setCell(u, v, GROUND_TERRAIN.path)
    expect(away(ctx, MAX_DRAWN_HOURS)).toEqual([])
    expect(Object.keys(ctx.doc.wilds)).toEqual([])
  })

  it('a grown rock stands in its cell, is broken like any rock and is gone for good', () => {
    const ctx = farm(seeded(9))
    const [id] = away(ctx, MAX_DRAWN_HOURS)
    expect(id).toBe(GROWN_WILD_FIRST_ID)
    const spot = wildSpotOf(ctx.doc, wilds, id!)!
    expect(isWildStandingIn(ctx.doc, ctx.ground, wilds, spot.u, spot.v, ctx.now)).toBe(true)
    ctx.doc.tools.tiers.picareta = 1
    const hits = spot.frame === WILD_FRAME.bigRock ? 4 : 2
    for (let i = 0; i < hits; i++) expect(typeof cutWild(ctx, id!)).toBe('object')
    expect(ctx.doc.wilds[id!]).toBeUndefined()
    expect(isWildStandingIn(ctx.doc, ctx.ground, wilds, spot.u, spot.v, ctx.now)).toBe(false)
  })

  it('a broken map rock does not come back in its place', () => {
    const ctx = farm(() => 0.99)
    for (let i = 0; i < 2; i++) cutWild(ctx, MAP_ROCK.id)
    away(ctx, MAX_DRAWN_HOURS)
    expect(wildSpotOf(ctx.doc, wilds, MAP_ROCK.id)).toBeDefined()
    expect(ctx.doc.wilds[MAP_ROCK.id]?.stage).toBeNull()
  })

  it('the client replaying the server tick with its dice grows the same rocks', () => {
    const doc = farm().doc
    const server: FarmState = { doc, ground: farmGround(), wilds }
    const client: FarmState = { doc: cloneDoc(doc), ground: farmGround(), wilds }
    const later = T0 + WEEK_HOURS * 4 * HOUR_MS
    const tick = { type: 'tick' as const, farmers: [{ u: 12.5, v: 16.5 }] }
    const { outcome, applied } = executeFarmCommand(server, tick, later, undefined, seeded(11))
    expect(outcome.grown?.length).toBeGreaterThan(0)
    const replayed = replayFarmCommand(client, JSON.parse(JSON.stringify(applied)))
    expect(replayed.grown).toEqual(outcome.grown)
    expect(client.doc).toEqual(server.doc)
  })
})

describe('isHiddenBehind', () => {
  const tree = coverOf('arvore', 10.5, 10.5)!
  const rock = GROWING_BOXES.rocha_grande!
  it('hides what stands behind a tall piece, under its picture', () => {
    expect(isHiddenBehind(tree, 8.5, 8.5, rock)).toBe(true)
  })
  it('never hides what stands in front, or behind but clear of its picture', () => {
    expect(isHiddenBehind(tree, 11.5, 11.5, rock)).toBe(false)
    expect(isHiddenBehind(tree, 14.5, 4.5, rock)).toBe(false)
  })
})
