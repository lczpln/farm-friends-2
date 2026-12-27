import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { parsePlayerCommand } from '../commands/farmCommand'
import { runFarmCommand } from '../commands/runFarmCommand'
import { WORK_AREA_ENERGY, WORK_AREA_SHAPES } from '../constants/tools'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { tileKey } from '../player/PlayerDoc'
import { FARM_REFUSAL, tillPlot, type FarmContext } from './plots'
import { areaCost, planWater, shapesForTier, tillArea, waterArea, workArea, type WorkArea } from './workArea'

const T0 = Date.UTC(2026, 11, 17, 12)
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))
const LINE: WorkArea = { shape: 'line', axis: 'u' }
const CROSS: WorkArea = { shape: 'cross', axis: 'u' }
const SQUARE: WorkArea = { shape: 'square', axis: 'u' }

function farm(tier = 3): FarmContext {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
  doc.tools.tiers.enxada = tier
  doc.tools.tiers.regador = tier
  doc.tools.canCharges = 80
  return { doc, ground: new Ground(tileset, 8, 8), now: T0 }
}

const keys = (cells: { u: number; v: number }[]) => cells.map((c) => tileKey(c.u, c.v))

describe('work area shapes (#401)', () => {
  it('each tier unlocks exactly its shapes; ferro only one plot', () => {
    expect(shapesForTier(0)).toEqual(['one'])
    expect(shapesForTier(1)).toEqual(['one', 'line'])
    expect(shapesForTier(2)).toEqual(['one', 'line', 'cross'])
    expect(shapesForTier(3)).toEqual(['one', 'line', 'cross', 'square'])
    expect(shapesForTier(4)).toEqual([...WORK_AREA_SHAPES])
  })

  it('lays each shape around the centre, centre first', () => {
    expect(keys(workArea(3, 3, { shape: 'one', axis: 'u' }))).toEqual(['3,3'])
    expect(keys(workArea(3, 3, LINE))).toEqual(['3,3', '2,3', '4,3'])
    expect(keys(workArea(3, 3, { shape: 'line', axis: 'v' }))).toEqual(['3,3', '3,2', '3,4'])
    expect(keys(workArea(3, 3, CROSS)).sort()).toEqual(['2,3', '3,2', '3,3', '3,4', '4,3'])
    expect(workArea(3, 3, SQUARE)).toHaveLength(9)
    expect(
      keys(workArea(3, 3, SQUARE))
        .slice(1, 5)
        .sort(),
    ).toEqual(['2,3', '3,2', '3,4', '4,3'])
  })

  it('costs the table per tap, never more than one by one, nothing for no plot', () => {
    expect(areaCost('enxada', 'square', 9)).toBe(WORK_AREA_ENERGY.enxada[3])
    expect(areaCost('enxada', 'square', 2)).toBe(4)
    expect(areaCost('regador', 'cross', 5)).toBe(3)
    expect(areaCost('regador', 'cross', 0)).toBe(0)
  })
})

describe('tilling and watering an area (#401)', () => {
  it('tills a 3x3 for 11 energy', () => {
    const ctx = farm()
    const worked = tillArea(ctx, 3, 3, SQUARE)
    expect(worked).toHaveLength(9)
    expect(ctx.doc.energy.current).toBe(100 - 11)
  })

  it('works a 5x5 with the diamond tools: 18 energy to till, 8 energy and 25 charges to water', () => {
    const ctx = farm(4)
    const block: WorkArea = { shape: 'block', axis: 'u' }
    const tilled = tillArea(ctx, 3, 3, block) as { u: number; v: number }[]
    expect(new Set(keys(tilled)).size).toBe(25)
    expect(ctx.doc.energy.current).toBe(100 - 18)
    expect(waterArea(ctx, 3, 3, block)).toHaveLength(25)
    expect(ctx.doc.energy.current).toBe(100 - 18 - 8)
    expect(ctx.doc.tools.canCharges).toBe(80 - 25)
    // Short of water it works the inner plots first.
    expect(keys(tilled).slice(0, 9).sort()).toEqual(keys(workArea(3, 3, SQUARE)).sort())
  })

  it('skips plots already tilled and pays only for the rest', () => {
    const ctx = farm()
    tillPlot(ctx, 2, 3)
    const before = ctx.doc.energy.current
    expect(keys(tillArea(ctx, 3, 3, LINE) as never)).toEqual(['3,3', '4,3'])
    // Two plots one by one cost 4, below the line's 5.
    expect(ctx.doc.energy.current).toBe(before - 4)
  })

  it('an area that works no plot costs nothing and says why', () => {
    const ctx = farm()
    tillArea(ctx, 3, 3, LINE)
    const before = ctx.doc.energy.current
    expect(tillArea(ctx, 3, 3, LINE)).toBe(FARM_REFUSAL.cannotTill)
    expect(ctx.doc.energy.current).toBe(before)
  })

  it('works nothing when the bar cannot pay the whole area', () => {
    const ctx = farm()
    ctx.doc.energy.current = 10
    expect(tillArea(ctx, 3, 3, SQUARE)).toBe(FARM_REFUSAL.noEnergy)
    expect(ctx.doc.tiles[tileKey(3, 3)]).toBeUndefined()
    expect(ctx.doc.energy.current).toBe(10)
  })

  it('refuses a shape above the tool tier', () => {
    const ctx = farm(1)
    expect(tillArea(ctx, 3, 3, CROSS)).toBe(FARM_REFUSAL.toolTooWeak)
    expect(tillArea(ctx, 3, 3, LINE)).toHaveLength(3)
  })

  it('the can spends one charge per plot watered and waters centre out when short', () => {
    const ctx = farm()
    tillArea(ctx, 3, 3, SQUARE)
    ctx.doc.tools.canCharges = 3
    const plan = planWater(ctx, 3, 3, SQUARE)
    expect(plan.cells).toHaveLength(3)
    expect(plan.energy).toBe(3)
    const worked = waterArea(ctx, 3, 3, SQUARE) as { u: number; v: number }[]
    expect(keys(worked)[0]).toBe('3,3')
    expect(ctx.doc.tools.canCharges).toBe(0)
    expect(waterArea(ctx, 2, 2, { shape: 'one', axis: 'u' })).toBe(FARM_REFUSAL.canEmpty)
  })

  it('waters a cross for 3 energy and 5 charges', () => {
    const ctx = farm()
    tillArea(ctx, 3, 3, CROSS)
    const energy = ctx.doc.energy.current
    expect(waterArea(ctx, 3, 3, CROSS)).toHaveLength(5)
    expect(ctx.doc.energy.current).toBe(energy - 3)
    expect(ctx.doc.tools.canCharges).toBe(75)
  })
})

describe('area commands (#401)', () => {
  it('reads an area from the message and refuses a bad one', () => {
    expect(parsePlayerCommand({ type: 'till', u: 1, v: 2, area: { shape: 'cross', axis: 'v' } })).toEqual({
      type: 'till',
      u: 1,
      v: 2,
      area: { shape: 'cross', axis: 'v' },
    })
    expect(parsePlayerCommand({ type: 'till', u: 1, v: 2, area: { shape: 'huge', axis: 'u' } })).toBeNull()
    expect(parsePlayerCommand({ type: 'water', u: 1, v: 2, area: { shape: 'line', axis: 'w' } })).toBeNull()
  })

  it('runs an area till and answers with the plots worked', () => {
    const ctx = farm()
    const outcome = runFarmCommand(ctx, { type: 'till', u: 3, v: 3, area: LINE })
    expect(outcome.refusal).toBeNull()
    expect(outcome.worked).toHaveLength(3)
  })
})
