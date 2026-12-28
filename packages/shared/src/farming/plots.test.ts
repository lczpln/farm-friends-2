import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { HOUR_MS, MINUTE_MS } from '../constants/time'
import { GROUND_TERRAIN, SOIL_WATER } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { addItem, countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { cropById } from '../items/catalogue'
import { CROPS } from '../items/crops'
import { WATER_NEED } from '../items/types'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { levelSpan } from '../progress/level'
import { cloneDoc, tileKey } from '../player/PlayerDoc'
import { seasonGrowth } from '../seasons/seasonGrowth'
import { isThirsty, soilWaterOf, stageIndex } from './growth'
import { WET_FLOOR_MS } from './soilConstants'
import {
  applyTilesToGround,
  buySeed,
  checkHarvest,
  checkWater,
  cropGrownMs,
  FARM_REFUSAL,
  harvestPlot,
  plantSeed,
  sellItem,
  takesWater,
  tillPlot,
  waterPlot,
  type FarmContext,
} from './plots'

const T0 = Date.UTC(2026, 11, 6, 12)
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))

function farm(): FarmContext {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
  doc.wallet.reis = 100
  return { doc, ground: new Ground(tileset, 6, 6), now: T0 }
}
const at = (ctx: FarmContext, ms: number): FarmContext => ({ ...ctx, now: T0 + ms })

describe('farm actions', () => {
  it('tills for 2 energy and records the plot in the doc', () => {
    const ctx = farm()
    expect(tillPlot(ctx, 2, 2)).toBeNull()
    expect(ctx.doc.energy.current).toBe(98)
    expect(ctx.doc.tiles[tileKey(2, 2)]).toEqual({ tilled: true, wetUntil: 0, crop: null })
    expect(tillPlot(ctx, 2, 2)).toBe(FARM_REFUSAL.cannotTill)
  })

  it('plants a bought seed on tilled soil only, once per plot', () => {
    const ctx = farm()
    expect(buySeed(ctx.doc, 'semente-rabanete', 2)).toBeNull()
    expect(ctx.doc.wallet.reis).toBe(96)
    expect(plantSeed(ctx, 2, 2, 'semente-rabanete')).toBe(FARM_REFUSAL.notTilled)
    tillPlot(ctx, 2, 2)
    expect(plantSeed(ctx, 2, 2, 'semente-rabanete')).toBeNull()
    expect(plantSeed(ctx, 2, 2, 'semente-rabanete')).toBe(FARM_REFUSAL.occupied)
    expect(countOf(ctx.doc.inventory, 'semente-rabanete')).toBe(1)
  })

  it('refuses seeds above the player level', () => {
    const ctx = farm()
    expect(buySeed(ctx.doc, 'semente-milho', 1)).toBe(FARM_REFUSAL.locked)
  })

  it('grows only while wet: a dry plot pauses the crop and never kills it', () => {
    const ctx = farm()
    const sheet = cropById('rabanete')!
    buySeed(ctx.doc, sheet.seedId, 1)
    tillPlot(ctx, 2, 2)
    plantSeed(ctx, 2, 2, sheet.seedId)
    // Dry for a day: nothing grew.
    expect(cropGrownMs(at(ctx, 24 * HOUR_MS), 2, 2)).toBe(0)
    expect(checkHarvest(at(ctx, 24 * HOUR_MS), 2, 2)).toBe(FARM_REFUSAL.notRipe)
    // Watered a day later: ripe 2 minutes after.
    expect(waterPlot(at(ctx, 24 * HOUR_MS), 2, 2)).toBeNull()
    expect(cropGrownMs(at(ctx, 24 * HOUR_MS + MINUTE_MS), 2, 2)).toBe(MINUTE_MS)
    expect(checkHarvest(at(ctx, 24 * HOUR_MS + 2 * MINUTE_MS), 2, 2)).toBeNull()
  })

  it('calls a growing crop on a dry plot thirsty, never a wet or a ripe one', () => {
    const ctx = farm()
    const sheet = cropById('rabanete')!
    buySeed(ctx.doc, sheet.seedId, 1)
    tillPlot(ctx, 2, 2)
    plantSeed(ctx, 2, 2, sheet.seedId)
    const tile = ctx.doc.tiles[tileKey(2, 2)]!
    expect(isThirsty(tile, sheet, T0)).toBe(true)
    waterPlot(ctx, 2, 2)
    expect(isThirsty(tile, sheet, T0 + MINUTE_MS)).toBe(false)
    // Ripe while wet, then the water runs out: it waits for the harvest, not for water.
    expect(isThirsty(tile, sheet, T0 + WET_FLOOR_MS + HOUR_MS)).toBe(false)
  })

  it('stops growing when the water runs out and picks up again on the next watering', () => {
    const ctx = farm()
    const sheet = cropById('tomate')!
    ctx.doc.progress.level = sheet.unlockLevel
    ctx.doc.wallet.reis = sheet.seedPrice
    buySeed(ctx.doc, sheet.seedId, 1)
    tillPlot(ctx, 1, 1)
    plantSeed(ctx, 1, 1, sheet.seedId)
    // The plot was watered long ago: one hour of water left.
    ctx.doc.tiles[tileKey(1, 1)]!.wetUntil = T0 + HOUR_MS
    expect(cropGrownMs(at(ctx, 5 * HOUR_MS), 1, 1)).toBe(HOUR_MS)
    expect(waterPlot(at(ctx, 5 * HOUR_MS), 1, 1)).toBeNull()
    expect(cropGrownMs(at(ctx, 6 * HOUR_MS), 1, 1)).toBe(2 * HOUR_MS)
  })

  it('shows the stages in order, ripe last', () => {
    const sheet = cropById('milho')!
    expect(stageIndex(0, sheet)).toBe(0)
    expect(stageIndex(sheet.growMs * 0.5, sheet)).toBe(2)
    expect(stageIndex(sheet.growMs - 1, sheet)).toBe(sheet.stages.length - 2)
    expect(stageIndex(sheet.growMs, sheet)).toBe(sheet.stages.length - 1)
  })

  it('waters with the can: one charge and 1 energy, not while still well wet', () => {
    const ctx = farm()
    tillPlot(ctx, 2, 2)
    expect(waterPlot(ctx, 2, 2)).toBeNull()
    expect(ctx.doc.tools.canCharges).toBe(9)
    expect(ctx.doc.energy.current).toBe(97)
    expect(checkWater(at(ctx, HOUR_MS), 2, 2)).toBe(FARM_REFUSAL.stillWet)
    expect(checkWater(at(ctx, WET_FLOOR_MS * 0.6), 2, 2)).toBeNull()
    ctx.doc.tools.canCharges = 0
    expect(checkWater(at(ctx, WET_FLOOR_MS), 2, 2)).toBe(FARM_REFUSAL.canEmpty)
  })

  it('says a plot takes water once tilled and drying, even with an empty can', () => {
    const ctx = farm()
    expect(takesWater(ctx, 2, 2)).toBe(false)
    tillPlot(ctx, 2, 2)
    expect(takesWater(ctx, 2, 2)).toBe(true)
    waterPlot(ctx, 2, 2)
    expect(takesWater(at(ctx, HOUR_MS), 2, 2)).toBe(false)
    ctx.doc.tools.canCharges = 0
    expect(takesWater(at(ctx, WET_FLOOR_MS * 0.6), 2, 2)).toBe(true)
  })

  it('grows the energy bar when a harvest lifts the farm to Nível 5', () => {
    const ctx = farm()
    const sheet = cropById('alface')!
    buySeed(ctx.doc, sheet.seedId, 1)
    tillPlot(ctx, 2, 2)
    plantSeed(ctx, 2, 2, sheet.seedId)
    waterPlot(ctx, 2, 2)
    ctx.doc.progress.level = 4
    ctx.doc.progress.xp = levelSpan(4) - 1
    expect(harvestPlot(at(ctx, sheet.growMs), 2, 2)).toMatchObject({ levelsGained: 1, level: 5 })
    expect(ctx.doc.energy.max).toBe(105)
  })

  it('tells how much of a harvest XP came from the rested pool (the "x2" the player sees)', () => {
    const ctx = farm()
    const sheet = cropById('alface')!
    buySeed(ctx.doc, sheet.seedId, 1)
    tillPlot(ctx, 2, 2)
    plantSeed(ctx, 2, 2, sheet.seedId)
    waterPlot(ctx, 2, 2)
    const closedJar = { ...ctx, doc: cloneDoc(ctx.doc) }
    ctx.doc.progress.restedXp = 1
    expect(harvestPlot(at(ctx, sheet.growMs), 2, 2)).toMatchObject({ xp: sheet.xp + 1, restedXp: 1 })
    expect(ctx.doc.progress.restedXp).toBe(0)

    // The hours of a jar that has not opened yet count too (#206).
    closedJar.doc.progress.jar.hours = 5
    expect(harvestPlot(at(closedJar, sheet.growMs), 2, 2)).toMatchObject({ xp: 2 * sheet.xp, restedXp: sheet.xp })
  })

  it('harvests a ripe crop into the bag with XP, then sells it at its quality price', () => {
    const ctx = farm()
    const sheet = cropById('alface')!
    buySeed(ctx.doc, sheet.seedId, 1)
    tillPlot(ctx, 2, 2)
    plantSeed(ctx, 2, 2, sheet.seedId)
    waterPlot(ctx, 2, 2)
    // A roll of 0.04 under a 20 % star chance lands in the two-star band (care 1, at the unlock level).
    const later = { ...at(ctx, sheet.growMs), random: () => 0.04 }
    const result = harvestPlot(later, 2, 2)
    expect(result).toMatchObject({
      itemId: 'alface',
      qty: 1,
      quality: 2,
      xp: sheet.xp,
      restedXp: 0,
      levelsGained: 0,
      level: 1,
    })
    expect(ctx.doc.tiles[tileKey(2, 2)]!.crop).toBeNull()
    expect(ctx.doc.progress.xp).toBe(sheet.xp)
    const reis = ctx.doc.wallet.reis
    expect(sellItem(ctx.doc, 'alface', 1, 2)).toBe(Math.floor(15 * 1.75))
    expect(ctx.doc.wallet.reis).toBe(reis + 26)
    expect(sellItem(ctx.doc, 'semente-alface', 1, 0)).toBe(FARM_REFUSAL.notSellable)
  })

  it('counts the time a growing crop sat dry, which takes its stars away', () => {
    const ctx = farm()
    const sheet = cropById('tomate')!
    ctx.doc.progress.level = sheet.unlockLevel
    addItem(ctx.doc.inventory, sheet.seedId, 1)
    tillPlot(ctx, 2, 2)
    plantSeed(ctx, 2, 2, sheet.seedId)
    const tile = ctx.doc.tiles[tileKey(2, 2)]!
    // Wet for half the growing time, then dry as long again before the next watering.
    tile.wetUntil = ctx.now + sheet.growMs / 2
    const rewater = at(ctx, sheet.growMs * 1.5 + WET_FLOOR_MS)
    ctx.doc.tools.canCharges = 1
    expect(waterPlot(rewater, 2, 2)).toBeNull()
    expect(tile.crop!.dryMs).toBe(sheet.growMs + WET_FLOOR_MS)
    const ripe = { ...at(ctx, sheet.growMs * 2.5 + WET_FLOOR_MS), random: () => 0 }
    expect(harvestPlot(ripe, 2, 2)).toMatchObject({ quality: 0 })
  })

  it('leaves a ripe crop on its plot when the Bolsa is full, and refuses seeds before paying (#410)', () => {
    const ctx = farm()
    const sheet = cropById('alface')!
    buySeed(ctx.doc, sheet.seedId, 1)
    tillPlot(ctx, 2, 2)
    plantSeed(ctx, 2, 2, sheet.seedId)
    waterPlot(ctx, 2, 2)
    fillBag(ctx.doc)
    const later = at(ctx, sheet.growMs)
    expect(harvestPlot(later, 2, 2)).toBe(FARM_REFUSAL.bagFull)
    expect(ctx.doc.tiles[tileKey(2, 2)]!.crop).not.toBeNull()
    const reis = ctx.doc.wallet.reis
    expect(buySeed(ctx.doc, sheet.seedId, 1)).toBe(FARM_REFUSAL.bagFull)
    expect(ctx.doc.wallet.reis).toBe(reis)
  })

  it('refuses work without energy', () => {
    const ctx = farm()
    ctx.doc.energy.current = 1
    expect(tillPlot(ctx, 2, 2)).toBe(FARM_REFUSAL.noEnergy)
  })

  it('lays the saved tiles back onto a fresh ground: wet, drying at 40%, dry when it runs out', () => {
    const ctx = farm()
    tillPlot(ctx, 2, 2)
    waterPlot(ctx, 2, 2)
    const fresh = new Ground(tileset, 6, 6)
    expect(applyTilesToGround(fresh, ctx.doc, T0)).toEqual([{ u: 2, v: 2 }])
    expect(fresh.terrainOf(2, 2)).toBe(GROUND_TERRAIN.tilled)
    expect(fresh.waterAt(2, 2)).toBe(SOIL_WATER.wet)
    expect(applyTilesToGround(fresh, ctx.doc, T0 + WET_FLOOR_MS * 0.6 - 1)).toEqual([])
    expect(applyTilesToGround(fresh, ctx.doc, T0 + WET_FLOOR_MS * 0.6 + 1)).toEqual([{ u: 2, v: 2 }])
    expect(fresh.waterAt(2, 2)).toBe(SOIL_WATER.drying)
    expect(applyTilesToGround(fresh, ctx.doc, T0 + WET_FLOOR_MS)).toEqual([{ u: 2, v: 2 }])
    expect(fresh.waterAt(2, 2)).toBe(SOIL_WATER.dry)
  })

  it('shows drying exactly when the plot may be watered again, whatever the crop (#153, #302)', () => {
    // A single crop consumes at most 25%, so evaporation determines this threshold.
    const threshold = WET_FLOOR_MS * 0.6
    for (const need of Object.values(WATER_NEED)) {
      const sheet = CROPS.find((crop) => crop.water === need)!
      const ctx = farm()
      tillPlot(ctx, 2, 2)
      ctx.doc.progress.level = sheet.unlockLevel
      addItem(ctx.doc.inventory, sheet.seedId, 1)
      expect(plantSeed(ctx, 2, 2, sheet.seedId)).toBeNull()
      expect(waterPlot(ctx, 2, 2)).toBeNull()
      const tile = ctx.doc.tiles[tileKey(2, 2)]!
      expect(tile.wetUntil).toBe(T0 + WET_FLOOR_MS)
      const water = (ms: number) => soilWaterOf(tile, T0 + ms)
      for (const ms of [0, threshold - MINUTE_MS, threshold, threshold + MINUTE_MS, WET_FLOOR_MS]) {
        expect(water(ms) === SOIL_WATER.drying || water(ms) === SOIL_WATER.dry).toBe(
          checkWater(at(ctx, ms), 2, 2) === null,
        )
      }
      expect(water(threshold - MINUTE_MS)).toBe(SOIL_WATER.wet)
      expect(water(threshold + MINUTE_MS)).toBe(SOIL_WATER.drying)
      expect(water(WET_FLOOR_MS)).toBe(SOIL_WATER.dry)
    }
  })

  it('grows off season at the farm biome speed and caps the harvest at two stars', () => {
    // T0 is in December: campo is hot and wet, lettuce grows at half speed.
    const ctx = { ...farm(), growth: seasonGrowth('campo') }
    const lettuce = cropById('alface')!
    const radish = cropById('rabanete')!
    for (const [u, sheet] of [
      [1, lettuce],
      [2, radish],
    ] as const) {
      buySeed(ctx.doc, sheet.seedId, 1)
      tillPlot(ctx, u, 1)
      plantSeed(ctx, u, 1, sheet.seedId)
      waterPlot(ctx, u, 1)
    }
    expect(checkHarvest(at(ctx, lettuce.growMs), 1, 1)).toBe(FARM_REFUSAL.notRipe)
    // A roll that would give three stars with steady water.
    const later = { ...at(ctx, 2 * lettuce.growMs), random: () => 0.001 }
    expect(harvestPlot(later, 1, 1)).toMatchObject({ itemId: 'alface', quality: 2 })
    expect(harvestPlot(later, 2, 1)).toMatchObject({ itemId: 'rabanete', quality: 3 })
  })
})
