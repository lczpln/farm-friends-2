import {
  WORLD_CELLS,
  cellAt,
  WORLD_CELL_KM,
  WORLD_COLS,
  createPlayerDoc,
  defaultStarterLook,
  weatherHourStart,
  type PlayerDoc,
  type WeatherHour,
} from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { SoilFeed, type SoilSource } from './soilFeed'

const POINT = { x: 2.5, y: 2.5 }
const NOW_HOUR = 1000
const NOW = weatherHourStart(NOW_HOUR) + 600_000

const cell = cellAt(POINT)!
const CELL_INDEX = cell.y * WORLD_COLS + cell.x

/** A history row where the farm's cell has the given rain (mm) and every other cell is dry. */
function row(hour: number, rainMm: number, cloud = 0): WeatherHour {
  const fill = (value: number) => WORLD_CELLS.map(() => value)
  const rain = fill(0)
  rain[CELL_INDEX] = rainMm
  return {
    hour,
    temperature: fill(34),
    humidity: fill(0.2),
    rainMm: rain,
    cloud: fill(cloud),
    wind: fill(1.5),
    dew: fill(0),
    frost: fill(0),
    storm: fill(0),
  }
}

function sourceOf(rows: WeatherHour[], memoryFrom: number): SoilSource {
  return {
    hour: NOW_HOUR,
    hours: async (from, to) => rows.filter((r) => r.hour >= from && r.hour <= to),
    recentHours: (from, to) => (from < memoryFrom ? undefined : rows.filter((r) => r.hour >= from && r.hour <= to)),
  }
}

function docAt(soilHour: number): PlayerDoc {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: POINT },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW,
  })
  doc.soilHour = soilHour
  return doc
}

describe('SoilFeed (#302)', () => {
  it('fills new soil only for the current qualifying cell hour, even once settled (#524)', () => {
    const feed = new SoilFeed(sourceOf([row(NOW_HOUR, 0.5)], 900), POINT, 'campo')
    expect(feed.weather(docAt(NOW_HOUR + 1), NOW)).toBeUndefined()
    expect(feed.rainAt(NOW)).toBe(weatherHourStart(NOW_HOUR))
    expect(feed.rainAt(weatherHourStart(NOW_HOUR + 1))).toBeUndefined()
    const drizzle = new SoilFeed(sourceOf([row(NOW_HOUR, 0.49)], 900), POINT, 'campo')
    expect(drizzle.rainAt(NOW)).toBeUndefined()
  })

  it('says the next row after now for a farm never settled, with no hours', () => {
    const feed = new SoilFeed(sourceOf([], 0), POINT, 'campo')
    expect(feed.weather(docAt(0), NOW)).toEqual({ fromHour: NOW_HOUR + 1, hours: [] })
  })

  it('gives the rows the farm has not felt, up to the current hour, as rain and stretch for its cell', () => {
    const rows = [row(996, 0), row(997, 2), row(998, 0, 0.9), row(999, 0), row(1000, 0)]
    const feed = new SoilFeed(sourceOf(rows, 900), POINT, 'campo')
    const soil = feed.weather(docAt(997), NOW)!
    expect(soil.fromHour).toBe(997)
    expect(soil.hours.map((hour) => hour.rain)).toEqual([true, false, false, false])
  })

  it('tells the hour a storm over the farm ended, with the wind of its last hour (#305)', () => {
    const stormy = (hour: number): WeatherHour => {
      const base = row(hour, 12)
      const windU = base.wind.map(() => 0)
      windU[CELL_INDEX] = 4
      return { ...base, storm: base.storm.map((_, i) => (i === CELL_INDEX ? 1 : 0)), windU, windV: windU.map(() => 0) }
    }
    const rows = [row(995, 0), stormy(996), stormy(997), row(998, 0), row(999, 0), row(1000, 0)]
    const feed = new SoilFeed(sourceOf(rows, 900), POINT, 'campo')
    const soil = feed.weather(docAt(997), NOW)!
    expect(soil.hours.map((hour) => hour.stormPassed)).toEqual([
      undefined,
      { windU: 4, windV: 0 },
      undefined,
      undefined,
    ])
  })

  it('knows the dawns after a rainy day on the farm, when the ovenbird has mud', async () => {
    // Row 989 is 05:00 of a day.
    const dawns = async (rain: Record<number, number>) => {
      const rows = Array.from({ length: 60 }, (_, index) => row(941 + index, rain[941 + index] ?? 0))
      const feed = new SoilFeed(sourceOf(rows, 900), POINT, 'campo')
      const doc = docAt(985)
      await feed.load(doc)
      const { fromHour, hours } = feed.weather(doc, NOW)!
      return hours.flatMap(({ wetDawn }, index) => (wetDawn ? [fromHour + index] : []))
    }
    expect(await dawns({ 966: 2 })).toEqual([989])
    expect(await dawns({ 989: 0.5 })).toEqual([989])
    // A drizzle that wets no soil leaves no mud, and the rain of the day before has dried.
    expect(await dawns({ 980: 0.4, 965: 5, 990: 5 })).toEqual([])
  })

  it('has nothing to say once the farm is up to date', () => {
    const feed = new SoilFeed(sourceOf([row(1000, 0)], 900), POINT, 'campo')
    expect(feed.weather(docAt(NOW_HOUR + 1), NOW)).toBeUndefined()
  })

  it('reads a backlog older than memory from the store when the room opens', async () => {
    const rows = [row(600, 3), row(601, 0), row(999, 0), row(1000, 0)]
    const feed = new SoilFeed(sourceOf(rows, 990), POINT, 'campo')
    const doc = docAt(600)
    expect(feed.weather(doc, NOW)!.hours.every((hour) => !hour.rain)).toBe(true)
    await feed.load(doc)
    const soil = feed.weather(doc, NOW)!
    expect(soil.hours[0]!.rain).toBe(true)
    expect(soil.hours.length).toBe(401)
  })

  it('gives each hour the weather its crops grow in: the sky the player saw over the farm then', () => {
    const between = { x: POINT.x + WORLD_CELL_KM / 2, y: POINT.y }
    const warmer = (hour: number, rainMm: number): WeatherHour => {
      const base = row(hour, rainMm)
      base.temperature[CELL_INDEX] = 10
      base.temperature[CELL_INDEX + 1] = 20
      return base
    }
    const source = sourceOf([warmer(998, 0), warmer(999, 1), row(1000, 0)], 900)
    const grown = (point: typeof POINT) =>
      new SoilFeed(source, point, 'campo').weather(docAt(998), NOW)!.hours.map((hour) => hour.grow)
    expect(grown(POINT)).toEqual([
      { meanC: 10, wet: false },
      { meanC: 10, wet: true },
      { meanC: 34, wet: false },
    ])
    expect(grown(between).map((hour) => hour!.meanC)).toEqual([15, 15, 34])
  })

  it('tells nothing without a weather source', () => {
    expect(new SoilFeed(undefined, POINT, 'campo').weather(docAt(5), NOW)).toBeUndefined()
  })
})
