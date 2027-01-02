import { describe, expect, it } from 'vitest'
import { SEASON_SLOWEST } from '../seasons/climate'
import { defaultStarterLook } from '../account'
import { FARM_COMMAND } from '../commands/farmCommand'
import { executeFarmCommand, replayFarmCommand } from '../commands/farmState'
import { HOUR_MS, MINUTE_MS } from '../constants/time'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { cropById } from '../items/catalogue'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { cloneDoc, tileKey, type PlayerDoc } from '../player/PlayerDoc'
import { weatherHourOf, weatherHourStart } from '../weather/weatherClock'
import type { CellHour } from '../weather/weatherHistory'
import { farmGrowth } from '../seasons/farmGrowth'
import { weatherSpeed } from '../seasons/weatherGrowth'
import { brazilDay } from '../time/brazilTime'
import { canRewater, grownMsAt, stageIndex } from './growth'
import { DEW_BONUS_MS, WET_FLOOR_MS, WET_MAX_MS } from './soilConstants'
import { evaporationDemand, fillPlot, settleSoilWater, soilHourOf, type SoilHour } from './soilWater'

const T0 = Date.UTC(2026, 11, 6, 15)
/** The first weather row after T0: the hour it covers ends once the watering has been done. */
const HOUR0 = weatherHourOf(T0) + 1
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))

function farmDoc(): PlayerDoc {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'rio', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
  doc.soilHour = HOUR0
  return doc
}

function wateredPlot(doc: PlayerDoc, key = '2,2', cropId?: string): void {
  const tile = { tilled: true, wetUntil: 0, crop: null as PlayerDoc['tiles'][string]['crop'] }
  doc.tiles[key] = tile
  if (cropId) tile.crop = { cropId, plantedAt: T0, grownMs: 0, checkedAt: T0 }
  fillPlot(tile, T0)
}

const hours = (count: number, hour: SoilHour): SoilWeather => ({
  fromHour: HOUR0,
  hours: Array.from({ length: count }, () => hour),
})
type SoilWeather = Parameters<typeof settleSoilWater>[1]
const DRY_HOUR: SoilHour = { rain: false, dew: false, stretch: 0 }
const CLOUDY_HOUR: SoilHour = { rain: false, dew: false, stretch: 0.5 }
const RAIN_HOUR: SoilHour = { rain: true, dew: false, stretch: 0 }

describe('how long a watering lasts (#302)', () => {
  it('lasts exactly 24 h when every hour is hot and dry', () => {
    const doc = farmDoc()
    wateredPlot(doc)
    settleSoilWater(doc, hours(30, DRY_HOUR))
    expect(doc.tiles['2,2']!.wetUntil).toBe(T0 + WET_FLOOR_MS)
  })

  it('stretches with cool cloudy hours but never past 36 h after the fill', () => {
    const doc = farmDoc()
    wateredPlot(doc)
    settleSoilWater(doc, hours(30, CLOUDY_HOUR))
    expect(doc.tiles['2,2']!.wetUntil).toBe(T0 + WET_MAX_MS)
  })

  it('scales the stretch by the crop water need: thirsty x0.5, hardy x1.5', () => {
    const doc = farmDoc()
    wateredPlot(doc, '1,1', 'alface')
    wateredPlot(doc, '2,2', 'rabanete')
    wateredPlot(doc, '3,3', 'amendoim')
    expect(cropById('alface')!.water).toBe('high')
    expect(cropById('amendoim')!.water).toBe('low')
    settleSoilWater(doc, hours(4, CLOUDY_HOUR))
    const stretch = (key: string) => (doc.tiles[key]!.wetUntil - T0 - WET_FLOOR_MS) / HOUR_MS
    expect(stretch('1,1')).toBeCloseTo(1)
    expect(stretch('2,2')).toBeCloseTo(2)
    expect(stretch('3,3')).toBeCloseTo(3)
  })

  it('adds the dew of a night to a wet plot, once, still under the ceiling', () => {
    const doc = farmDoc()
    wateredPlot(doc)
    settleSoilWater(doc, { fromHour: HOUR0, hours: [{ ...DRY_HOUR, dew: true }, DRY_HOUR] })
    expect(doc.tiles['2,2']!.wetUntil).toBe(T0 + WET_FLOOR_MS + DEW_BONUS_MS)
  })

  it('does not stretch a plot that was already dry', () => {
    const doc = farmDoc()
    wateredPlot(doc)
    const tile = doc.tiles['2,2']!
    tile.wetUntil = T0 - HOUR_MS
    settleSoilWater(doc, hours(5, CLOUDY_HOUR))
    expect(tile.wetUntil).toBe(T0 - HOUR_MS)
  })

  it('lets a plot be watered again at 11 h 59 min left and not at 12 h 01 min', () => {
    const doc = farmDoc()
    wateredPlot(doc)
    const tile = doc.tiles['2,2']!
    expect(canRewater(tile, tile.wetUntil - 12 * HOUR_MS - MINUTE_MS)).toBe(false)
    expect(canRewater(tile, tile.wetUntil - 12 * HOUR_MS + MINUTE_MS)).toBe(true)
  })
})

describe('rain on a farm nobody opened (#302)', () => {
  it('wets the dry plots of a farm settled hours later, and grows the crop only from the rain on', () => {
    const doc = farmDoc()
    wateredPlot(doc, '2,2', 'rabanete')
    const tile = doc.tiles['2,2']!
    tile.wetUntil = T0 // dry from the start of the offline time
    const settled: SoilWeather = { fromHour: HOUR0, hours: [DRY_HOUR, DRY_HOUR, RAIN_HOUR, DRY_HOUR] }
    settleSoilWater(doc, settled)
    const rainEnd = weatherHourStart(HOUR0 + 2)
    expect(tile.wetUntil).toBe(rainEnd + WET_FLOOR_MS)
    expect(tile.filledAt).toBe(rainEnd)
    // Dry until the rain; the hour after it, on wet soil, the crop grows (up to ripe, a radish needs minutes).
    expect(tile.crop!.grownMs).toBe(Math.min(cropById('rabanete')!.growMs, HOUR_MS))
    expect(tile.crop!.checkedAt).toBe(weatherHourStart(HOUR0 + 3))
    expect(doc.soilHour).toBe(HOUR0 + 4)
  })

  it('leaves untilled ground alone', () => {
    const doc = farmDoc()
    doc.tiles[tileKey(4, 4)] = { tilled: false, wetUntil: 0, crop: null }
    settleSoilWater(doc, hours(2, RAIN_HOUR))
    expect(doc.tiles[tileKey(4, 4)]!.wetUntil).toBe(0)
  })

  it('only starts counting on a farm never settled (soilHour 0), so old farms get no old weather', () => {
    const doc = farmDoc()
    doc.soilHour = 0
    wateredPlot(doc)
    doc.tiles['2,2']!.wetUntil = 0
    settleSoilWater(doc, hours(48, RAIN_HOUR))
    expect(doc.tiles['2,2']!.wetUntil).toBe(0)
    expect(doc.soilHour).toBe(HOUR0 + 48)
  })
})

describe('what an hour does to the soil', () => {
  const hotCampoAfternoon: CellHour = {
    temperature: 34,
    humidity: 0.3,
    rainMm: 0,
    cloud: 0.05,
    wind: 1,
    windU: 1,
    windV: 0,
    dew: false,
    frost: false,
    storm: false,
  }
  const coolCloudyRio: CellHour = { ...hotCampoAfternoon, temperature: 15, humidity: 0.9, cloud: 0.9, wind: 0.2 }

  it('adds nothing on a hot dry campo afternoon and the most on a cool cloudy rio day', () => {
    expect(soilHourOf(hotCampoAfternoon, undefined, 14, 'campo').stretch).toBe(0)
    expect(soilHourOf(coolCloudyRio, undefined, 14, 'rio').stretch).toBe(0.5)
  })

  it("dries the campo's sand faster than the rio's clay in the same weather", () => {
    expect(evaporationDemand(coolCloudyRio, 14, 'campo')).toBeGreaterThan(evaporationDemand(coolCloudyRio, 14, 'rio'))
  })

  it('counts rain from 0.5 mm and dew only on its first hour', () => {
    expect(soilHourOf({ ...coolCloudyRio, rainMm: 0.49 }, undefined, 3, 'rio').rain).toBe(false)
    expect(soilHourOf({ ...coolCloudyRio, rainMm: 0.5 }, undefined, 3, 'rio').rain).toBe(true)
    const dewy = { ...coolCloudyRio, dew: true }
    expect(soilHourOf(dewy, coolCloudyRio, 3, 'rio').dew).toBe(true)
    expect(soilHourOf(dewy, dewy, 4, 'rio').dew).toBe(false)
  })
})

describe('crops grow by the weather of each hour (#303)', () => {
  const FROZEN = { meanC: 1, wet: false }
  const MILD = { meanC: 20, wet: false }

  it('grows a tomato at the slowest in frost hours and at full speed otherwise, on a plot kept wet', () => {
    const doc = farmDoc()
    wateredPlot(doc, '2,2', 'tomate')
    const crop = doc.tiles['2,2']!.crop!
    crop.checkedAt = weatherHourStart(HOUR0)
    const frozen: SoilHour = { ...DRY_HOUR, grow: FROZEN }
    const mild: SoilHour = { ...DRY_HOUR, grow: MILD }
    // Row HOUR0 ends where the crop was last settled; each row sets the pace of the hour after it: frost, frost and mild.
    settleSoilWater(doc, { fromHour: HOUR0, hours: [frozen, frozen, mild, mild] })
    expect(crop.grownMs).toBeCloseTo(HOUR_MS * (2 * SEASON_SLOWEST + 1), 0)
    expect(crop.slowMs).toBeCloseTo(2 * SEASON_SLOWEST * HOUR_MS, 0)
  })

  it('never takes back what has grown when worse weather comes: only the pace changes (Lucas 2026-12-28)', () => {
    const doc = farmDoc()
    doc.farm.biome = 'serra'
    wateredPlot(doc, '2,2', 'tomate')
    const tile = doc.tiles['2,2']!
    const grownAt = (at: number) => grownMsAt(tile.crop!, tile, cropById('tomate')!, at, farmGrowth(doc))
    const tellHour = (index: number, grow: SoilHour['grow'], lateMs: number) => {
      const told = weatherHourStart(HOUR0 + index) + lateMs
      const shown = grownAt(told)
      settleSoilWater(doc, { fromHour: HOUR0 + index, hours: [{ ...DRY_HOUR, grow }] }, told)
      expect(grownAt(told)).toBeCloseTo(shown, 0)
      return told
    }
    // From the biome's table to the sky, then into a frost, each told a little after the hour began.
    tellHour(0, MILD, 40_000)
    const told = tellHour(1, FROZEN, 50_000)
    expect(grownAt(told + 10 * MINUTE_MS) - grownAt(told)).toBeCloseTo(SEASON_SLOWEST * 10 * MINUTE_MS, 0)
  })

  it('keeps a rocket one minute from ripe at its stage over midnight, online and away, the same on phone and server', () => {
    const rocket = cropById('rucula')!
    const HEAT = { meanC: 26, wet: true }
    // Midnight in Brasília, the rocket planted in a Serra farm still at the table's pace, one minute of it to go.
    const midnight = Date.UTC(2026, 11, 28, 3)
    const row = weatherHourOf(midnight)
    const server = farmDoc()
    server.farm.biome = 'serra'
    server.soilHour = row
    server.mealDay = brazilDay(midnight)
    wateredPlot(server, '2,2', 'rucula')
    const pace = farmGrowth(server).speedAt(rocket, midnight)
    const crop = server.tiles['2,2']!.crop!
    crop.plantedAt = crop.checkedAt = midnight - (rocket.growMs / pace - MINUTE_MS)
    fillPlot(server.tiles['2,2']!, crop.plantedAt)
    const phone = cloneDoc(server)
    const away = cloneDoc(server)
    const grown = (doc: PlayerDoc, at: number) =>
      grownMsAt(doc.tiles['2,2']!.crop!, doc.tiles['2,2']!, rocket, at, farmGrowth(doc))
    const ground = () => new Ground(tileset, 6, 6)
    const heat = (count: number): SoilWeather => ({
      fromHour: row,
      hours: Array.from({ length: count }, () => ({ ...DRY_HOUR, grow: HEAT })),
    })

    const told = midnight + 45_000
    const shown = grown(phone, told)
    const { applied } = executeFarmCommand(
      { doc: server, ground: ground() },
      { type: FARM_COMMAND.tick, soil: heat(1) },
      told,
    )
    replayFarmCommand({ doc: phone, ground: ground() }, JSON.parse(JSON.stringify(applied)) as typeof applied)
    expect(grown(server, told)).toBeCloseTo(shown, 0)
    expect(phone.tiles).toEqual(server.tiles)
    expect(phone.growthHour).toEqual(server.growthHour)
    expect(rocket.stages[stageIndex(grown(phone, told), rocket)]).toBe('jovem')
    // Only what was left takes the new pace: 15 s of the table's growth, at the slowest pace.
    const left = (rocket.growMs - shown) / weatherSpeed(rocket.climate, HEAT)
    expect(grown(phone, told + left - 1000)).toBeLessThan(rocket.growMs)
    expect(grown(phone, told + left + 1)).toBe(rocket.growMs)

    // Away: closed just before midnight, whether back within minutes or hours later.
    const before = grown(away, midnight)
    for (const [hours, back] of [
      [1, midnight + 2 * MINUTE_MS],
      [1, midnight + 20 * MINUTE_MS],
      [9, midnight + 8 * HOUR_MS],
    ] as const) {
      const doc = cloneDoc(away)
      executeFarmCommand({ doc, ground: ground() }, { type: FARM_COMMAND.tick, soil: heat(hours) }, back)
      expect(grown(doc, back)).toBeGreaterThan(before)
      expect(grown(doc, back)).toBe(rocket.growMs)
    }
  })

  it('gives a farm settled once the same growth as one settled every hour', () => {
    const week: SoilHour[] = Array.from({ length: 168 }, (_, index) => ({
      ...DRY_HOUR,
      stretch: index % 5 === 0 ? 0.5 : 0,
      rain: index % 40 === 0,
      grow: index % 3 === 0 ? FROZEN : MILD,
    }))
    const once = farmDoc()
    wateredPlot(once, '2,2', 'tomate')
    settleSoilWater(once, { fromHour: HOUR0, hours: week })

    const hourly = farmDoc()
    wateredPlot(hourly, '2,2', 'tomate')
    week.forEach((hour, index) => settleSoilWater(hourly, { fromHour: HOUR0 + index, hours: [hour] }))

    const a = once.tiles['2,2']!
    const b = hourly.tiles['2,2']!
    expect(a.crop!.grownMs).toBeCloseTo(b.crop!.grownMs, 0)
    expect(a.wetUntil).toBe(b.wetUntil)
    expect(once.soilHour).toBe(hourly.soilHour)
  })
})
