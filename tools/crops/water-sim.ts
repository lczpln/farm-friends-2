/**
 * pnpm tsx tools/crops/water-sim.ts. To compare changes, run this same file against the previous shared sources.
 * One representative cell of a uniform, already tilled garden. Enough inventory and energy for each visit.
 * Repeat in every biome at the same local time. Harvest, plant, then water at the first eligible visit.
 * Account for energy separately so we can compare tool upgrades at the same throughput.
 */
import {
  BIOMES,
  CROPS,
  ENERGY_COST,
  Ground,
  GroundTileset,
  GROUND_TERRAIN,
  WORLD_CELLS,
  addItem,
  areaCost,
  takesWater,
  cellHour,
  createPlayerDoc,
  createWeatherState,
  defaultStarterLook,
  growthHourAt,
  isThirsty,
  plantSeed,
  recordWeatherHour,
  saturation,
  farmGrowth,
  settleSoilWater,
  soilHourOf,
  stepWeather,
  takeRipeCrop,
  waterPlot,
  weatherHourOf,
  weatherHourStart,
  checkRipe,
  type Biome,
  type CellHour,
  type CropSheet,
  type FarmContext,
  type SoilHour,
} from '../../packages/shared/src/index'
import { makeTestTilesetData } from '../../packages/shared/src/ground/testTileset'
import { blockCells } from '../../packages/shared/src/weather/weatherYearRun'

const days = 28
const warmup = 7 * 24
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))

function weather(firstDay: number) {
  let state = createWeatherState(WORLD_CELLS, 3)
  const history = new Map<Biome, CellHour[]>(BIOMES.map((b) => [b, []]))
  for (let h = -warmup; h < 24 * days; h++) {
    const index = firstDay * 24 + 8 + h
    state = stepWeather(state, 1, WORLD_CELLS, { day: Math.floor(index / 24), hour: index % 24 })
    const row = recordWeatherHour(state, index, saturation)
    for (const [b, rows] of history) rows.push(cellHour(row, blockCells(b)[0]!)!)
  }
  return Array.from(history, ([biome, rows]) => ({
    biome,
    hours: rows.slice(warmup).map((cell, h) => ({
      ...soilHourOf(cell, rows[warmup + h - 1], (8 + h) % 24, biome),
      grow: growthHourAt((n) => rows[n], warmup + h),
    })),
  }))
}

function simulate(sheet: CropSheet, biome: Biome, hours: SoilHour[], firstDay: number, interval: number) {
  const start = Date.UTC(2026, 0, 1 + firstDay, 11)
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sim', biome, world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: start,
  })
  doc.progress.level = sheet.unlockLevel
  doc.soilHour = weatherHourOf(start) + 1
  const ctx: FarmContext = {
    doc,
    ground: new Ground(tileset, 4, 4),
    now: start,
    growth: farmGrowth(doc),
    random: () => 1,
  }
  const key = '1,1'
  doc.tiles[key] = { tilled: true, crop: null, wetUntil: 0 }
  const tile = doc.tiles[key]!
  let watered = 0,
    harvested = 0,
    paused = 0,
    planted = 0
  for (let h = 0; h <= hours.length; h += interval) {
    ctx.now = weatherHourStart(weatherHourOf(start) + h)
    if (h) settleSoilWater(doc, { fromHour: doc.soilHour, hours: hours.slice(h - interval, h) }, ctx.now)
    ctx.growth = farmGrowth(doc)
    if (tile.crop && isThirsty(tile, sheet, ctx.now, ctx.growth)) paused++
    if (!checkRipe(ctx, 1, 1)) {
      takeRipeCrop(ctx, 1, 1)
      harvested++
    }
    if (h === hours.length) break
    if (!tile.crop) {
      addItem(doc.inventory, sheet.seedId, 1)
      if (plantSeed(ctx, 1, 1, sheet.seedId)) throw Error('plant')
      planted++
    }
    if (takesWater(ctx, 1, 1)) {
      doc.tools.canCharges = 1
      if (waterPlot(ctx, 1, 1)) throw Error('water')
      watered++
    }
  }
  return {
    firstDay,
    biome,
    interval,
    id: sheet.id,
    need: sheet.water,
    watered,
    harvested,
    paused,
    planted,
    singleEnergy: ENERGY_COST.plant * planted + watered * areaCost('regador', 'one', 1),
    squareEnergy: ENERGY_COST.plant * planted * 9 + watered * areaCost('regador', 'square', 9),
  }
}
const results = []
for (const firstDay of [14, 180]) {
  for (const { biome, hours } of weather(firstDay)) {
    for (const sheet of CROPS)
      for (const interval of [24, 2]) results.push(simulate(sheet, biome, hours, firstDay, interval))
  }
}
console.log(JSON.stringify(results))
