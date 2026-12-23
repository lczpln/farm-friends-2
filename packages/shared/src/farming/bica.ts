import { MINUTE_MS } from '../constants/time'
import { gardenOrigin } from '../layout/gardenLayout'
import { cropById } from '../items/catalogue'
import { tileKey, type GardenSize, type PlayerDoc } from '../player/PlayerDoc'
import { weatherHourOf, weatherHourStart } from '../weather/weatherClock'
import { gardenBounds, type FieldOrigin } from './garden'
import { canRewater, settleGrowth } from './growth'
import type { FarmContext } from './plots'
import { fillPlot } from './soilWater'

export interface BicaRun {
  at: number
  rows: { u: number; v: number }[][]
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
function levelAt(doc: PlayerDoc, at: number) {
  let level = doc.repairs.bica ?? 0
  for (const { what, readyAt } of doc.builds) {
    if (typeof what !== 'string' && what.repair === 'bica' && readyAt <= at) level = Math.max(level, what.level)
  }
  return level
}

export function bicaDue(doc: PlayerDoc, now: number): boolean {
  const at = bicaMorning(now)
  return (doc.bicaWateredAt === undefined || doc.bicaWateredAt < at) && levelAt(doc, at) > 0
}

// Same half-open rows for the selection, move preview and watering, even when already wet.
export function bicaBounds(origin: FieldOrigin, garden: GardenSize | undefined, level: number) {
  const bounds = gardenBounds(origin, garden)
  if (level < 3) bounds.v1 = Math.min(bounds.v1, bounds.v0 + 2 * level)
  return bounds
}

/** Called in chronological order as missed hours settle. A wet row still counts towards the reach. */
export function waterBica(ctx: FarmContext, at: number): BicaRun | undefined {
  const { doc, fieldOrigin } = ctx
  if (!fieldOrigin || !bicaDue(doc, at)) return
  const level = levelAt(doc, at)
  const { u0, u1, v0, v1 } = bicaBounds(gardenOrigin(doc.layout, fieldOrigin), doc.garden, level)
  const rows: BicaRun['rows'] = []
  for (let v = v0; v < v1; v++) {
    const row = []
    for (let u = u0; u < u1; u++) {
      const tile = doc.tiles[tileKey(u, v)]
      if (!tile?.tilled || !canRewater(tile, at)) continue
      const sheet = tile.crop && cropById(tile.crop.cropId)
      if (sheet) settleGrowth(tile, sheet, at, ctx.growth)
      fillPlot(tile, at)
      row.push({ u, v })
    }
    rows.push(row)
  }
  doc.bicaWateredAt = at
  return { at, rows }
}

export function bicaHour(end: number) {
  return end === bicaMorning(end)
}

export const BICA_LIVE_MS = MINUTE_MS
