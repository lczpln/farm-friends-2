import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { CollisionGrid } from '../collision/CollisionGrid'
import { FOOTPRINT_HALF_SIZE_TILES } from '../constants/movement'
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
import { gardenBounds, GARDEN_START, GARDEN_STEPS } from './garden'
import {
  FENCE_SIDE,
  fenceCellsOf,
  fenceCellsOfEveryStep,
  clearFenceLanding,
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
      expect(width).toBe(size.cols + 1)
      expect(depth).toBe(size.rows + 1)
      const runs = gardenFencePieces(ORIGIN, size).filter((piece) => piece.key !== 'sign')
      // Two sides of each length, less the gate's run on the front.
      expect(runs).toHaveLength(2 * width + 2 * depth - 1)
    }
    // At 6x6 the rear runs touch the first plots, the foreground runs reach the field edge.
    expect(fenceLines(ORIGIN, { cols: 6, rows: 6 })).toEqual({ u0: 18, v0: 17, u1: 25, v1: 24 })
  })

  it('keeps the rear rows walkable against the fence and the second run open at every size (#528)', () => {
    for (const size of [GARDEN_START, ...GARDEN_STEPS]) {
      const plots = gardenBounds(ORIGIN, size)
      const grid = new CollisionGrid(36, 36)
      for (const piece of gardenFencePieces(ORIGIN, size)) grid.blockPolygon(piece.footprint)
      for (let u = plots.u0; u < plots.u1; u++) {
        expect(grid.isBlockedAt(u + 0.5, plots.v0)).toBe(true)
        expect(grid.isSquareBlocked(u + 0.5, plots.v0 + 0.5, FOOTPRINT_HALF_SIZE_TILES)).toBe(false)
      }
      for (let v = plots.v0; v < plots.v1; v++) {
        expect(grid.isBlockedAt(plots.u0, v + 0.5)).toBe(true)
        expect(grid.isSquareBlocked(plots.u0 + 0.5, v + 0.5, FOOTPRINT_HALF_SIZE_TILES)).toBe(false)
      }
      const gate = gardenGate(ORIGIN, size)
      expect(gate).toEqual({ x: 19.5, y: plots.v1 + 1 })
      expect(grid.isSquareBlocked(gate.x, gate.y, FOOTPRINT_HALF_SIZE_TILES)).toBe(false)
      expect(gardenSign(ORIGIN, size)).toMatchObject({ u: 18.5, v: gate.y + 0.5 })
    }
  })

  it('retains every board and adds exactly the two new corners through all four animations', () => {
    let before = gardenFencePieces(ORIGIN)
    let size = GARDEN_START
    for (const step of GARDEN_STEPS) {
      const after = gardenFencePieces(ORIGIN, step)
      const next = new Map(after.map((piece) => [piece.key, piece]))
      for (const piece of before) {
        const moved = next.get(piece.key)!
        expect(moved.u - piece.u).toBe(piece.side === FENCE_SIDE.right ? step.cols - size.cols : 0)
        expect(moved.v - piece.v).toBe(piece.side === FENCE_SIDE.front ? step.rows - size.rows : 0)
        next.delete(piece.key)
      }
      expect([...next.keys()].sort()).toEqual(
        step.cols > size.cols
          ? [`back:${step.cols}`, `front:${step.cols}`]
          : [`left:${step.rows}`, `right:${step.rows}`],
      )
      before = after
      size = step
    }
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
    const fromSign = fenceHop(ORIGIN, from, to, { x: 18.5, y: 22.9 })!
    expect(fromSign.x).toBe(18.5)
    expect(fromSign.y).toBeGreaterThan(23.9)
    // Where the sign lands, a little further out: out in front of it.
    const signLanding = fenceHop(ORIGIN, from, to, { x: 18.5, y: 23.5 })!
    expect(signLanding.y).toBeGreaterThan(23.8)
    // Inside the garden, or two cells out: nothing.
    expect(fenceHop(ORIGIN, from, to, { x: 19.5, y: 21.5 })).toBeNull()
    expect(fenceHop(ORIGIN, from, to, { x: 20.5, y: 24.6 })).toBeNull()
    // Beside the left side, which never moves: nothing.
    expect(fenceHop(ORIGIN, from, to, { x: 15.5, y: 22.5 })).toBeNull()
  })
})

describe('a hop with the map edge in the way', () => {
  const from = { cols: 5, rows: 4 }
  const to = { cols: 5, rows: 5 }
  const atSign = { x: 18.5, y: 23.2 }
  const groundUpTo = (height: number) => {
    const grid = new CollisionGrid(36, height)
    for (const piece of gardenFencePieces(ORIGIN, to)) grid.blockPolygon(piece.footprint)
    return grid
  }

  it('keeps the aim on open ground, and lands beside the sign on the one row left at the front edge', () => {
    const aim = fenceHop(ORIGIN, from, to, atSign)!
    expect(clearFenceLanding(ORIGIN, to, aim, groundUpTo(36))).toEqual(aim)
    const grid = groundUpTo(24)
    const landing = clearFenceLanding(ORIGIN, to, aim, grid)!
    expect(grid.isSquareBlocked(landing.x, landing.y, FOOTPRINT_HALF_SIZE_TILES)).toBe(false)
    // Out of the garden (its new front line is v = 23), so the boards never close over the farmer.
    expect(landing.y > 23 || landing.x < 17).toBe(true)
  })

  it('finds no landing when nothing round the fence is free', () => {
    const grid = groundUpTo(24)
    grid.blockPolygon([
      { x: 0, y: 23 },
      { x: 36, y: 23 },
      { x: 36, y: 24 },
      { x: 0, y: 24 },
    ])
    expect(clearFenceLanding(ORIGIN, to, fenceHop(ORIGIN, from, to, atSign)!, grid)).toBeNull()
  })
})

describe('paying the sign for a fence step (#139)', () => {
  it('takes the price once and grows the garden one step', () => {
    const ctx = makeCtx(5, 5000)
    expect(buyGardenStep(ctx)).toMatchObject({ level: 5, cols: 5, rows: 4, price: 3200 })
    expect(ctx.doc.wallet.reis).toBe(1800)
    expect(ctx.doc.garden).toEqual({ cols: 5, rows: 4 })
    // The next step waits for Nível 12.
    expect(buyGardenStep(ctx)).toBe(FARM_REFUSAL.gardenLocked)
    expect(ctx.doc.wallet.reis).toBe(1800)
  })

  it('refuses with too few réis, before the Nível and once the garden is full, changing nothing', () => {
    const poor = makeCtx(5, 3199)
    expect(buyGardenStep(poor)).toBe(FARM_REFUSAL.notEnoughMoney)
    expect(poor.doc.garden).toEqual(GARDEN_START)
    expect(poor.doc.wallet.reis).toBe(3199)
    expect(buyGardenStep(makeCtx(4, 99999))).toBe(FARM_REFUSAL.gardenLocked)
    const full = makeCtx(35, 999999)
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
    expect(checkPlace(map, { x: 18.5, y: 23.2 }, command, 0, undefined, signFoot)).toBeNull()
    expect(checkPlace(map, { x: 25, y: 28 }, command, 0, undefined, signFoot)).toBe(PLACE_REFUSAL.tooFar)
    expect(checkPlace(map, { x: 18.5, y: 23.2 }, command)).toBe(PLACE_REFUSAL.tooFar)
  })
})
