import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { executeFarmCommand, replayFarmCommand } from '../commands/farmState'
import { HOUR_MS, MINUTE_MS } from '../constants/time'
import { GROUND_TERRAIN, SOIL_WATER } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { addItem } from '../inventory/inventory'
import { cropById } from '../items/catalogue'
import { plotViewOf } from '../net/plotView'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { cloneDoc } from '../player/PlayerDoc'
import { farmGrowth } from '../seasons/farmGrowth'
import { weatherHourOf } from '../weather/weatherClock'
import { waterBica } from './bica'
import { canRewater, isThirsty, settleGrowth, soilWaterOf, waterShareAt } from './growth'
import {
  applyTilesToGround,
  checkWater,
  harvestPlot,
  plantSeed,
  takesWater,
  waterPlot,
  FARM_REFUSAL,
  type FarmContext,
} from './plots'
import { fillPlot, settleSoilWater } from './soilWater'
import { planWater } from './workArea'

const now = Date.UTC(2026, 0, 1, 8)
function farm(id: string) {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Test', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now,
  })
  const sheet = cropById(id)!
  doc.progress.level = sheet.unlockLevel
  doc.soilHour = weatherHourOf(now) + 1
  addItem(doc.inventory, sheet.seedId, 12)
  const ground = new Ground(new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN))), 8, 8)
  const ctx: FarmContext = { doc, ground, now, random: () => 1 }
  doc.tiles['1,1'] = { tilled: true, wetUntil: 0, crop: null }
  const tile = doc.tiles['1,1']
  fillPlot(tile, now)
  return { ctx, tile, sheet }
}

describe('the water reserve', () => {
  it.each([
    ['amendoim', 10, 6],
    ['rabanete', 6, 4],
    ['alface', 4, 3],
  ] as const)('uses water through growth and carries it between %s harvests', (id, cycles, firstRewater) => {
    const { ctx, tile, sheet } = farm(id)
    for (let i = 1; i <= cycles; i++) {
      expect(plantSeed(ctx, 1, 1, sheet.seedId)).toBeNull()
      const snapshot = cloneDoc(tile)
      ctx.now += sheet.growMs / 2
      expect(waterShareAt(tile, ctx.now)).toBeCloseTo(1 - (i - 0.5) / cycles)
      expect(tile).toEqual(snapshot)
      ctx.now += sheet.growMs / 2
      const water = i === cycles ? SOIL_WATER.dry : i >= firstRewater ? SOIL_WATER.drying : SOIL_WATER.wet
      expect(soilWaterOf(tile, ctx.now)).toBe(water)
      expect(plotViewOf(tile, ctx.now).water).toBe(water)
      expect(takesWater(ctx, 1, 1)).toBe(i >= firstRewater)
      expect(harvestPlot(ctx, 1, 1)).toMatchObject({ qty: sheet.units })
      expect(waterShareAt(tile, ctx.now)).toBeCloseTo(1 - i / cycles)
    }
    expect(plantSeed(ctx, 1, 1, sheet.seedId)).toBeNull()
    expect(isThirsty(tile, sheet, ctx.now + 1)).toBe(true)
  })

  it('finishes the sixth medium crop on the last drop, even after fractional settlements', () => {
    const { ctx, tile, sheet } = farm('rabanete')
    for (let n = 1; n <= 6; n++) {
      expect(plantSeed(ctx, 1, 1, sheet.seedId)).toBeNull()
      const end = ctx.now + sheet.growMs
      if (n === 4) {
        const drying = ctx.now + 0.6 * sheet.growMs
        expect(checkWater({ ...ctx, now: drying - 1 }, 1, 1)).toBe(FARM_REFUSAL.stillWet)
        expect(checkWater({ ...ctx, now: drying }, 1, 1)).toBeNull()
      }
      settleGrowth(tile, sheet, ctx.now + 17_377)
      settleGrowth(tile, sheet, end - 1)
      expect(isThirsty(tile, sheet, end - 1)).toBe(false)
      expect(waterShareAt(tile, end - 1)).toBeGreaterThan(0)
      ctx.now = end
      settleGrowth(tile, sheet, end)
      expect(tile.crop!.grownMs).toBe(sheet.growMs)
      expect(tile.crop!.dryMs ?? 0).toBe(0)
      expect(isThirsty(tile, sheet, end)).toBe(false)
      expect(harvestPlot(ctx, 1, 1)).toMatchObject({ qty: sheet.units })
    }
    expect(tile.waterUsed).toBe(1)
    expect(soilWaterOf(tile, ctx.now)).toBe(SOIL_WATER.dry)
  })

  it.each([0, 1])('keeps the rocket’s visible water and harvest across %ih in Brasília, online and away', (hour) => {
    const { ctx, tile, sheet } = farm('rucula')
    const turn = Date.UTC(2026, 11, 28, 3 + hour)
    const row = weatherHourOf(turn)
    ctx.now = turn - sheet.growMs + MINUTE_MS
    ctx.doc.soilHour = row
    ctx.doc.growthHour = { meanC: 20, wet: false, frost: false }
    ctx.growth = farmGrowth(ctx.doc)
    fillPlot(tile, ctx.now)
    tile.waterUsed = 0.4
    expect(plantSeed(ctx, 1, 1, sheet.seedId)).toBeNull()
    const phone = { doc: cloneDoc(ctx.doc), ground: ctx.ground.clone() }
    const away = { doc: cloneDoc(ctx.doc), ground: ctx.ground.clone() }
    const heat = { rain: false, dew: false, stretch: 0, grow: { meanC: 32, wet: true, frost: false } }
    const told = turn + 45_000
    applyTilesToGround(phone.ground, phone.doc, told)
    expect(phone.ground.waterAt(1, 1)).toBe(SOIL_WATER.drying)
    const shown = waterShareAt(tile, told, ctx.growth)
    expect(shown).toBeCloseTo(0.6 - 0.25 * (1 - 15_000 / sheet.growMs))
    const { applied } = executeFarmCommand(ctx, { type: 'tick', soil: { fromHour: row, hours: [heat] } }, told)
    replayFarmCommand(phone, JSON.parse(JSON.stringify(applied)))
    expect(phone.doc.tiles).toEqual(ctx.doc.tiles)
    expect(waterShareAt(tile, told, farmGrowth(ctx.doc))).toBeCloseTo(shown)
    const hot = { ...ctx, growth: farmGrowth(ctx.doc), now: told + 30_000 }
    expect(harvestPlot({ ...hot, now: hot.now - 1 }, 1, 1)).toBe(FARM_REFUSAL.notRipe)
    expect(harvestPlot(hot, 1, 1)).toMatchObject({ qty: sheet.units })
    expect(tile.waterUsed).toBeCloseTo(0.65)
    const back = turn + HOUR_MS
    executeFarmCommand(away, { type: 'tick', soil: { fromHour: row, hours: [heat, heat] } }, back)
    expect(away.doc.tiles['1,1']!.crop!.grownMs).toBe(sheet.growMs)
    expect(away.doc.tiles['1,1']!.waterUsed).toBeCloseTo(tile.waterUsed!)
  })

  it('protects turmeric through 24 hours of frost even if planting was at 41%, then dries at harvest', () => {
    const { ctx, tile, sheet } = farm('curcuma')
    tile.waterUsed = 0.59
    tile.wetUntil = now + 24 * HOUR_MS * 0.41
    expect(waterShareAt(tile, now)).toBeCloseTo(0.41)
    expect(checkWater(ctx, 1, 1)).toBe(FARM_REFUSAL.stillWet)
    expect(plantSeed(ctx, 1, 1, sheet.seedId)).toBeNull()
    ctx.doc.growthHour = { meanC: 0, wet: false, frost: true }
    const saved = cloneDoc(ctx.doc)
    const hours = Array.from({ length: 24 }, () => ({
      rain: false,
      dew: false,
      stretch: 0,
      grow: { meanC: 0, wet: false, frost: true },
    }))
    settleSoilWater(saved, { fromHour: saved.soilHour, hours })
    hours.forEach((hour, index) => {
      settleSoilWater(ctx.doc, { fromHour: ctx.doc.soilHour, hours: [hour] })
      if (index === 15) {
        expect(soilWaterOf(tile, now + 16 * HOUR_MS)).toBe(SOIL_WATER.drying)
        expect(isThirsty(tile, sheet, now + 16 * HOUR_MS)).toBe(false)
      }
    })
    expect(saved.tiles['1,1']).toEqual(tile)
    expect(tile.crop!.dryMs ?? 0).toBe(0)
    expect(tile.waterUsed).toBeCloseTo(0.84)
    ctx.now += 24 * HOUR_MS
    expect(harvestPlot(ctx, 1, 1)).toMatchObject({ qty: sheet.units })
    expect(soilWaterOf(tile, ctx.now)).toBe(SOIL_WATER.dry)
  })

  it('pauses precisely when a mixed planting exhausts the reserve and charges only the remaining growth after refill', () => {
    const { ctx, tile, sheet } = farm('tomate')
    tile.waterUsed = 0.875
    plantSeed(ctx, 1, 1, sheet.seedId)
    ctx.now += sheet.growMs
    expect(isThirsty(tile, sheet, ctx.now)).toBe(true)
    expect(waterPlot(ctx, 1, 1)).toBeNull()
    expect(tile.crop!.grownMs).toBe(sheet.growMs / 2)
    expect(tile.crop!.dryMs).toBe(sheet.growMs / 2)
    expect(tile.waterUsed).toBe(0)
    ctx.now += sheet.growMs / 2
    expect(harvestPlot(ctx, 1, 1)).toMatchObject({ qty: sheet.units })
    expect(tile.waterUsed).toBeCloseTo(0.125)
  })

  it('settles growth first at rain and stops billing ripe plants', () => {
    const { ctx, tile, sheet } = farm('tomate')
    ctx.doc.growthHour = { meanC: 20, wet: false, frost: false }
    plantSeed(ctx, 1, 1, sheet.seedId)
    settleSoilWater(ctx.doc, {
      fromHour: ctx.doc.soilHour,
      hours: Array.from({ length: 6 }, (_, i) => ({ rain: i === 1, dew: false, stretch: 0, grow: ctx.doc.growthHour })),
    })
    expect(tile.waterUsed).toBeCloseTo(0.125)
    settleGrowth(tile, sheet, now + 7 * HOUR_MS)
    expect(tile.waterUsed).toBeCloseTo(0.125)
  })

  it('allows area watering only at or below 40%, while the spout fills every plot', () => {
    const { ctx, tile } = farm('alface')
    tile.waterUsed = 0.6
    ctx.doc.tiles['2,1'] = { ...tile, waterUsed: 0.59 }
    ctx.doc.tools.tiers.regador = 2
    expect(planWater(ctx, 1, 1, { axis: 'u', shape: 'cross' })).toMatchObject({ energy: 1, cells: [{ u: 1, v: 1 }] })
    ctx.doc.repairs.bica = 1
    ctx.doc.garden = { rows: 6, cols: 6 }
    waterBica({ ...ctx, fieldOrigin: { u: 0, v: 0 } }, now)
    expect(tile.waterUsed).toBe(0)
    expect(ctx.doc.tiles['2,1'].waterUsed).toBe(0)
  })

  it('keeps legacy soil and replays the depletion and refill on the client', () => {
    const { ctx, tile, sheet } = farm('alface')
    delete tile.waterUsed
    expect(canRewater(tile, now)).toBe(false)
    const client = { doc: cloneDoc(ctx.doc), ground: ctx.ground.clone() }
    for (let i = 0; i < 3; i++) {
      for (const command of [
        { type: 'plant', seedId: sheet.seedId, u: 1, v: 1 },
        { type: 'harvest', u: 1, v: 1 },
      ] as const) {
        if (command.type === 'harvest') ctx.now += 2 * sheet.growMs
        const { outcome, applied } = executeFarmCommand(ctx, command, ctx.now)
        expect(replayFarmCommand(client, JSON.parse(JSON.stringify(applied)))).toEqual(outcome)
      }
    }
    expect(tile.waterUsed).toBeCloseTo(0.75)
    const { applied } = executeFarmCommand(ctx, { type: 'water', u: 1, v: 1 }, ctx.now)
    replayFarmCommand(client, applied)
    expect(tile.waterUsed).toBe(0)
    expect(client.doc.tiles).toEqual(ctx.doc.tiles)
  })
})
