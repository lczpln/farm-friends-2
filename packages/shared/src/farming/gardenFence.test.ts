import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { checkPlace, PLACE_REFUSAL } from '../commands/placeRules'
import { FARM_COMMAND, parsePlayerCommand } from '../commands/farmCommand'
import { runFarmCommand } from '../commands/runFarmCommand'
import { Ground } from '../ground/Ground'
import { GROUND_TERRAIN } from '../ground/constants'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import type { GameMap } from '../maps/GameMap'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { WildSpots } from '../wilds/wildSpots'
import { GARDEN_START, GARDEN_STEPS } from './garden'
import {
  FENCE_SIDE,
  fenceCellsOf,
  fenceCellsOfEveryStep,
  fenceHop,
  fenceLines,
  gardenFencePieces,
  gardenGate,
  gardenSign,
} from './gardenFence'
import { buyGardenStep } from './gardenGate'
import { FARM_REFUSAL, type FarmContext } from './plots'

const NOW = Date.UTC(2026, 11, 16, 12)
/** maps/farm.tmj's field zone (u 17..24, v 16..23). */
const ORIGIN = { u: 17, v: 16 }
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))

function makeCtx(level: number, reis: number, wilds?: WildSpots): FarmContext {
  const doc = createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('homem'),
    farm: { name: 'Sítio', biome: 'mata', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 18, y: 18 },
    now: NOW,
  })
  doc.progress.level = level
  doc.wallet.reis = reis
  return { doc, ground: new Ground(tileset, 36, 36), now: NOW, fieldOrigin: ORIGIN, wilds }
}

/** Wild rocks standing at these feet (tiles), to stand something on or by a fence line. */
function wildsAt(...feet: [number, number][]): WildSpots {
  return new WildSpots(
    feet.map(([x, y], n) => ({
      id: n + 1,
      frame: 'rocha_pequena',
      position: { x, y },
      u: Math.floor(x),
      v: Math.floor(y),
    })),
  )
}

describe('the garden fence at each step', () => {
  it('runs one tile-long run per cell edge round the garden and its margin, with the gate left open', () => {
    for (const size of [GARDEN_START, ...GARDEN_STEPS]) {
      const lines = fenceLines(ORIGIN, size)
      const width = lines.u1 - lines.u0
      const depth = lines.v1 - lines.v0
      expect(width).toBe(size.cols + 2)
      expect(depth).toBe(size.rows + 2)
      const runs = gardenFencePieces(ORIGIN, size).filter((piece) => piece.key !== 'sign')
      // Two sides of each length, less the gate's run on the front.
      expect(runs).toHaveLength(2 * width + 2 * depth - 1)
    }
    // At 6x6 the fence closes the whole 8x8 field: the field's edges are its lines.
    expect(fenceLines(ORIGIN, { cols: 6, rows: 6 })).toEqual({ u0: 17, v0: 16, u1: 25, v1: 24 })
  })

  it('moves only the right side for a new column and only the front side (gate and sign too) for a new row', () => {
    const at = (size: { cols: number; rows: number }) =>
      new Map(gardenFencePieces(ORIGIN, size).map((piece) => [piece.key, piece]))
    const start = at(GARDEN_START)
    const wider = at({ cols: 5, rows: 4 })
    for (const [key, piece] of start) {
      const moved = wider.get(key)!
      const shift = piece.side === FENCE_SIDE.right ? 1 : 0
      expect([moved.u - piece.u, moved.v - piece.v]).toEqual([shift, 0])
    }
    // The new corner runs: one more on the back and on the front.
    expect([...wider.keys()].filter((key) => !start.has(key)).sort()).toEqual(['back:6', 'front:6'])

    const deeper = at({ cols: 5, rows: 5 })
    for (const [key, piece] of wider) {
      const moved = deeper.get(key)!
      const shift = piece.side === FENCE_SIDE.front ? 1 : 0
      expect([moved.u - piece.u, moved.v - piece.v]).toEqual([0, shift])
    }
    expect(gardenGate(ORIGIN, { cols: 5, rows: 5 })).toEqual({ x: 18.5, y: 23 })
    expect(gardenSign(ORIGIN, { cols: 5, rows: 5 })).toMatchObject({ u: 17.5, v: 23.5 })
  })

  it('lists the cells under the fence, both sides of each line, and those of every step for what grows (#314)', () => {
    const cells = new Set(fenceCellsOf(ORIGIN, GARDEN_START).map(({ u, v }) => `${u},${v}`))
    // The right side's line u = 23 at the start: the margin cell inside and the lawn outside.
    expect(cells.has('22,18')).toBe(true)
    expect(cells.has('23,18')).toBe(true)
    // A plot inside the garden is not under the fence.
    expect(cells.has('19,18')).toBe(false)
    const every = new Set(fenceCellsOfEveryStep(ORIGIN).map(({ u, v }) => `${u},${v}`))
    // The 6x6 step's right line u = 25 reaches the lawn past the field.
    expect(every.has('25,18')).toBe(true)
    expect(every.has('26,18')).toBe(false)
  })
})

describe('a farmer beside the fence when it grows (#314)', () => {
  it('hops one cell out with the right side when standing just outside it', () => {
    expect(fenceHop(ORIGIN, GARDEN_START, { cols: 5, rows: 4 }, { x: 23.6, y: 18.5 })).toEqual({ x: 24.6, y: 18.5 })
    // Right against the old line: lands clear of the new one.
    const landing = fenceHop(ORIGIN, GARDEN_START, { cols: 5, rows: 4 }, { x: 23.05, y: 18.5 })!
    expect(landing.x).toBeGreaterThan(24.29)
  })

  it('hops out with the front side from the gate and the sign, and leaves whoever stands inside or far away', () => {
    const from = { cols: 5, rows: 4 }
    const to = { cols: 5, rows: 5 }
    // Paying at the sign: standing in front of it.
    const fromSign = fenceHop(ORIGIN, from, to, { x: 17.5, y: 22.9 })!
    expect(fromSign.x).toBe(17.5)
    expect(fromSign.y).toBeGreaterThan(23.9)
    // Where the sign lands, a little further out: out in front of it.
    const signLanding = fenceHop(ORIGIN, from, to, { x: 17.5, y: 23.5 })!
    expect(signLanding.y).toBeGreaterThan(23.8)
    // Inside the garden, or two cells out: nothing.
    expect(fenceHop(ORIGIN, from, to, { x: 19.5, y: 21.5 })).toBeNull()
    expect(fenceHop(ORIGIN, from, to, { x: 20.5, y: 24.6 })).toBeNull()
    // Beside the left side, which never moves: nothing.
    expect(fenceHop(ORIGIN, from, to, { x: 15.5, y: 22.5 })).toBeNull()
  })
})

describe('paying the sign for a fence step (#139)', () => {
  it('takes the price once and grows the garden one step', () => {
    const ctx = makeCtx(5, 5000)
    expect(buyGardenStep(ctx)).toMatchObject({ level: 5, cols: 5, rows: 4, price: 3200 })
    expect(ctx.doc.wallet.reis).toBe(1800)
    expect(ctx.doc.garden).toEqual({ cols: 5, rows: 4 })
    // The next step waits for Nível 10.
    expect(buyGardenStep(ctx)).toBe(FARM_REFUSAL.gardenLocked)
    expect(ctx.doc.wallet.reis).toBe(1800)
  })

  it('refuses with too few réis, before the Nível and once the garden is full, changing nothing', () => {
    const poor = makeCtx(5, 3199)
    expect(buyGardenStep(poor)).toBe(FARM_REFUSAL.notEnoughMoney)
    expect(poor.doc.garden).toEqual(GARDEN_START)
    expect(poor.doc.wallet.reis).toBe(3199)
    expect(buyGardenStep(makeCtx(4, 99999))).toBe(FARM_REFUSAL.gardenLocked)
    const full = makeCtx(20, 999999)
    full.doc.garden = { cols: 6, rows: 6 }
    expect(buyGardenStep(full)).toBe(FARM_REFUSAL.gardenFull)
  })

  it('refuses when a wild thing stands where the new fence goes, and keeps one inside the new strip', () => {
    // A rock on the new right line (u = 24): the fence cannot go there.
    const blocked = makeCtx(5, 5000, wildsAt([24, 18.5]))
    expect(buyGardenStep(blocked)).toBe(FARM_REFUSAL.fenceBlocked)
    expect(blocked.doc.garden).toEqual(GARDEN_START)
    // A rock in the middle of the new strip stays there; tilling it waits until it is cleared.
    const inside = makeCtx(5, 5000, wildsAt([23.5, 18.5]))
    expect(buyGardenStep(inside)).toMatchObject({ cols: 5 })
  })

  it('runs as a farm command and is paid only standing by the sign', () => {
    expect(parsePlayerCommand({ type: FARM_COMMAND.growGarden })).toEqual({ type: FARM_COMMAND.growGarden })
    const ctx = makeCtx(5, 5000)
    expect(runFarmCommand(ctx, { type: FARM_COMMAND.growGarden })).toMatchObject({
      refusal: null,
      gardenStep: { cols: 5 },
    })
    const map = { pieces: [], zones: [] } as unknown as GameMap
    const sign = gardenSign(ORIGIN, GARDEN_START)
    const signFoot = { x: sign.u, y: sign.v }
    const command = { type: FARM_COMMAND.growGarden } as const
    expect(checkPlace(map, { x: 17.5, y: 23.2 }, command, 0, undefined, signFoot)).toBeNull()
    expect(checkPlace(map, { x: 25, y: 28 }, command, 0, undefined, signFoot)).toBe(PLACE_REFUSAL.tooFar)
    expect(checkPlace(map, { x: 17.5, y: 23.2 }, command)).toBe(PLACE_REFUSAL.tooFar)
  })
})
