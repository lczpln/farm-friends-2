import { MINUTE_MS } from '../constants/time'
import { gardenOrigin } from '../layout/gardenLayout'
import { cropById } from '../items/catalogue'
import { tileKey, type GardenSize, type PlayerDoc } from '../player/PlayerDoc'
import { weatherHourOf, weatherHourStart } from '../weather/weatherClock'
import { gardenSizeFor, gardenBounds, type FieldOrigin } from './garden'
import { settleGrowth } from './growth'
import type { FarmContext } from './plots'
import { fillPlot } from './soilWater'

/** What the spout needs of a farm. */
export type BicaFarm = Pick<FarmContext, 'doc' | 'fieldOrigin' | 'growth'>

export interface BicaRun {
  at: number
  rows: { u: number; v: number }[][]
  /** The suffix of rows served by the second spout, for playing the matching animation. */
  secondRows?: { u: number; v: number }[][]
}

/** The spout waters at this hour (Brasília), every day. */
export const BICA_HOUR = 5
const HOURS_PER_DAY = 24

/** Last 05:00 Brasília, including yesterday's for a farm that wakes before dawn. */
export function bicaMorning(now: number): number {
  const day = Math.floor((weatherHourOf(now) - BICA_HOUR) / HOURS_PER_DAY)
  return weatherHourStart(day * HOURS_PER_DAY + BICA_HOUR)
}

/** A repair can have finished during the owner's absence, before tick has delivered it. */
function levelAt(doc: PlayerDoc, at: number, second = false) {
  let level = (second ? doc.layout.secondGarden?.bica : doc.repairs.bica) ?? 0
  for (const { what, readyAt } of doc.builds) {
    if (typeof what !== 'string' && what.repair === 'bica' && (what.garden === 'second') === second && readyAt <= at)
      level = Math.max(level, what.level)
  }
  return level
}

export function bicaDue(doc: PlayerDoc, now: number): boolean {
  const at = bicaMorning(now)
  return due(doc, at, false) || due(doc, at, true)
}
function due(doc: PlayerDoc, at: number, second: boolean) {
  const target = second ? doc.layout.secondGarden : doc
  return (
    !!target &&
    (!second || !doc.layout.secondGarden?.building) &&
    (target.bicaWateredAt === undefined || target.bicaWateredAt < at) &&
    levelAt(doc, at, second) > 0
  )
}

// Same half-open rows for the selection, move preview and watering.
export function bicaBounds(origin: FieldOrigin, garden: GardenSize | undefined, level: number) {
  const bounds = gardenBounds(origin, garden)
  if (level < 3) bounds.v1 = Math.min(bounds.v1, bounds.v0 + 2 * level)
  return bounds
}

/**
 * Called in chronological order as missed hours settle. Fills every tilled plot in reach, however wet: it comes once a
 * day, so a plot left out because it still held some water would dry before the next morning.
 */
export function waterBica(ctx: BicaFarm, at: number): BicaRun | undefined {
  const { doc, fieldOrigin } = ctx
  if (!fieldOrigin || !bicaDue(doc, at)) return
  const rows = due(doc, at, false) ? waterRows(ctx, at, gardenOrigin(doc.layout, fieldOrigin), doc.garden, false) : []
  if (!due(doc, at, true)) return { at, rows }
  const secondRows = waterRows(ctx, at, doc.layout.secondGarden!, gardenSizeFor(doc, 'second'), true)
  return { at, rows: [...rows, ...secondRows], secondRows }
}

function waterRows(ctx: BicaFarm, at: number, origin: FieldOrigin, size: GardenSize, second: boolean) {
  const { doc } = ctx
  const { u0, u1, v0, v1 } = bicaBounds(origin, size, levelAt(doc, at, second))
  const rows: BicaRun['rows'] = []
  for (let v = v0; v < v1; v++) {
    const row = []
    for (let u = u0; u < u1; u++) {
      const tile = doc.tiles[tileKey(u, v)]
      if (!tile?.tilled) continue
      const sheet = tile.crop && cropById(tile.crop.cropId)
      if (sheet) settleGrowth(tile, sheet, at, ctx.growth)
      fillPlot(tile, at)
      row.push({ u, v })
    }
    rows.push(row)
  }
  const target = second ? doc.layout.secondGarden! : doc
  target.bicaWateredAt = at
  return rows
}

export function bicaHour(end: number) {
  return end === bicaMorning(end)
}

export const BICA_LIVE_MS = MINUTE_MS
