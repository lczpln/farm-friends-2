import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { Ground } from '../ground/Ground'
import { GROUND_TERRAIN } from '../ground/constants'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { createPlayerDoc } from '../player/createPlayerDoc'
import {
  GARDEN_STEPS,
  GARDEN_START,
  expandGarden,
  gardenBounds,
  isCellInGarden,
  nextGardenStep,
  unlockedGardenStep,
} from './garden'
import { FARM_REFUSAL, checkTill, tillPlot, type FarmContext } from './plots'

const NOW = Date.UTC(2026, 11, 15, 12)
/** Matches maps/farm.tmj's 8x8 field zone (u: 17..24, v: 16..23). */
const FIELD_ORIGIN = { u: 17, v: 16 }
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))

function makeCtx(level = 1): FarmContext {
  const doc = createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('homem'),
    farm: { name: 'Sítio', biome: 'mata', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 18, y: 18 },
    now: NOW,
  })
  doc.progress.level = level
  const ground = new Ground(tileset, 32, 32)
  return { doc, ground, now: NOW, fieldOrigin: FIELD_ORIGIN }
}

describe('fenced garden rules', () => {
  it('starts at 4x4 inside the 1-cell margin and allows tilling every cell inside with no count limit', () => {
    const ctx = makeCtx()
    expect(ctx.doc.garden).toEqual(GARDEN_START)
    expect(gardenBounds(FIELD_ORIGIN, ctx.doc.garden)).toEqual({ u0: 18, v0: 17, u1: 22, v1: 21 })

    // Margin cells all round the 4x4 garden are refused with outside-garden.
    expect(checkTill(ctx, 17, 17)).toBe(FARM_REFUSAL.outsideGarden)
    expect(checkTill(ctx, 18, 16)).toBe(FARM_REFUSAL.outsideGarden)
    expect(checkTill(ctx, 22, 17)).toBe(FARM_REFUSAL.outsideGarden)
    expect(checkTill(ctx, 18, 21)).toBe(FARM_REFUSAL.outsideGarden)

    // Every one of the 16 cells inside 4x4 can be tilled.
    let tilled = 0
    for (let u = 18; u < 22; u++) {
      for (let v = 17; v < 21; v++) {
        expect(tillPlot(ctx, u, v)).toBeNull()
        tilled++
      }
    }
    expect(tilled).toBe(16)
  })

  it('grows only after payment at each Nível step (5, 12, 22, 35) up to 6x6 inside the 8x8 field', () => {
    const ctx = makeCtx(1)
    expect(unlockedGardenStep(4, ctx.doc.garden)).toBeUndefined()
    expect(expandGarden(ctx.doc)).toBeNull()

    // Reaching Nível 5 unlocks 5x4, but does not grow the garden until paid (expandGarden).
    ctx.doc.progress.level = 5
    expect(unlockedGardenStep(5, ctx.doc.garden)).toMatchObject({ level: 5, cols: 5, rows: 4 })
    expect(checkTill(ctx, 22, 17)).toBe(FARM_REFUSAL.outsideGarden)

    // Step 1: Nível 5 -> 5x4 (20), columns grow right (u+).
    expect(expandGarden(ctx.doc)).toMatchObject({ level: 5, cols: 5, rows: 4 })
    expect(ctx.doc.garden).toEqual({ cols: 5, rows: 4 })
    expect(isCellInGarden(22, 17, FIELD_ORIGIN, ctx.doc.garden)).toBe(true)
    expect(isCellInGarden(18, 21, FIELD_ORIGIN, ctx.doc.garden)).toBe(false)
    expect(checkTill(ctx, 22, 17)).toBeNull()

    // Nothing new before Nível 12.
    ctx.doc.progress.level = 11
    expect(expandGarden(ctx.doc)).toBeNull()

    // Step 2: Nível 12 -> 5x5 (25), rows grow front (v+).
    ctx.doc.progress.level = 12
    expect(expandGarden(ctx.doc)).toMatchObject({ level: 12, cols: 5, rows: 5 })
    expect(isCellInGarden(22, 21, FIELD_ORIGIN, ctx.doc.garden)).toBe(true)
    expect(isCellInGarden(23, 17, FIELD_ORIGIN, ctx.doc.garden)).toBe(false)

    // Step 3: Nível 22 -> 6x5 (30); Nível 15 and 21 open nothing.
    for (const level of [15, 21]) {
      ctx.doc.progress.level = level
      expect(expandGarden(ctx.doc)).toBeNull()
    }
    ctx.doc.progress.level = 22
    expect(expandGarden(ctx.doc)).toMatchObject({ level: 22, cols: 6, rows: 5 })
    expect(isCellInGarden(23, 21, FIELD_ORIGIN, ctx.doc.garden)).toBe(true)
    expect(isCellInGarden(18, 22, FIELD_ORIGIN, ctx.doc.garden)).toBe(false)

    // Step 4: Nível 35 -> 6x6 (36), leaving 1-cell margin at u=24 and v=23; Nível 20 and 34 open nothing.
    for (const level of [20, 34]) {
      ctx.doc.progress.level = level
      expect(expandGarden(ctx.doc)).toBeNull()
    }
    ctx.doc.progress.level = 35
    expect(expandGarden(ctx.doc)).toMatchObject({ level: 35, cols: 6, rows: 6 })
    expect(nextGardenStep(ctx.doc.garden)).toBeUndefined()
    expect(expandGarden(ctx.doc)).toBeNull()
    expect(isCellInGarden(23, 22, FIELD_ORIGIN, ctx.doc.garden)).toBe(true)
    expect(isCellInGarden(24, 22, FIELD_ORIGIN, ctx.doc.garden)).toBe(false)
    expect(isCellInGarden(23, 23, FIELD_ORIGIN, ctx.doc.garden)).toBe(false)
    expect(GARDEN_STEPS).toHaveLength(4)
  })

  it('prices the four steps as the owner chose and keeps plots equal to the garden area', () => {
    expect(GARDEN_STEPS.map((s) => s.price)).toEqual([3200, 13000, 40000, 130000])
    for (const step of GARDEN_STEPS) expect(step.plots).toBe(step.cols * step.rows)
  })

  it('keeps a garden already paid past the new Níveis (a 6x6 save below Nível 35 keeps its 36 plots)', () => {
    const ctx = makeCtx(20)
    ctx.doc.garden = { cols: 6, rows: 6 }
    expect(nextGardenStep(ctx.doc.garden)).toBeUndefined()
    expect(expandGarden(ctx.doc)).toBeNull()
    expect(ctx.doc.garden).toEqual({ cols: 6, rows: 6 })
    expect(isCellInGarden(23, 22, FIELD_ORIGIN, ctx.doc.garden)).toBe(true)
  })

  it('falls back to GARDEN_START when an older saved PlayerDoc has no garden field', () => {
    const ctx = makeCtx(5)
    delete (ctx.doc as { garden?: unknown }).garden

    expect(checkTill(ctx, 18, 17)).toBeNull()
    expect(checkTill(ctx, 22, 17)).toBe(FARM_REFUSAL.outsideGarden)
    expect(tillPlot(ctx, 18, 17)).toBeNull()
    expect(unlockedGardenStep(ctx.doc.progress.level, ctx.doc.garden)).toMatchObject({ level: 5, cols: 5, rows: 4 })
    expect(expandGarden(ctx.doc)).toMatchObject({ level: 5, cols: 5, rows: 4 })
    expect(ctx.doc.garden).toEqual({ cols: 5, rows: 4 })
  })
})
