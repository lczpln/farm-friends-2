import { NEST, RARE_ID } from '../constants/rares'
import type { FarmContext } from '../farming/plots'
import { RAIN_WETS_FROM_MM } from '../farming/soilConstants'
import type { SoilWeather } from '../farming/soilWater'
import { gatePieces } from '../layout/placement'
import { MAP_ID } from '../maps/mapIds'
import { weatherCalendarOf } from '../weather/weatherClock'
import type { CellHour } from '../weather/weatherHistory'
import { mayHaveAnother } from './rares'

/** Whether a game hour is a dawn after rain on this cell: the ovenbird needs mud. */
export function isWetDawn(rowAt: (hour: number) => CellHour | undefined, hour: number): boolean {
  if (weatherCalendarOf(hour).hour !== NEST.dawnHour) return false
  for (let before = 0; before < NEST.rainHours; before++)
    if ((rowAt(hour - before)?.rainMm ?? 0) >= RAIN_WETS_FROM_MM) return true
  return false
}

/** The wet dawns in the hours a settle with `soil` lets the farm feel (none on a farm's very first settle). */
export function wetDawns({ doc }: FarmContext, soil: SoilWeather | undefined): number {
  if (!soil || doc.soilHour === 0) return 0
  return soil.hours.filter((hour) => hour.wetDawn).length
}

/**
 * The ovenbird builds its only nest on the gate's middle post, which is the left one of the gate's right piece, when
 * nothing is tied there. Returns the piece's id on the dawn it does.
 */
export function buildNest({ doc, wilds, random = Math.random }: FarmContext, dawns: number): number | undefined {
  if (dawns === 0 || !wilds?.map || !mayHaveAnother(doc, RARE_ID.nest)) return undefined
  const [post] = gatePieces(wilds.map)
    .map(({ position }) => position)
    .sort((one, other) => other.x - one.x)
  const { layout } = doc
  if (!post || layout.placed.some(({ map, position }) => map === MAP_ID.farm && isSame(position, post)))
    return undefined
  for (let dawn = 0; dawn < dawns; dawn++) {
    if (random() >= 1 / NEST.oneIn) continue
    const id = layout.nextPlacedId++
    layout.placed.push({ id, frame: RARE_ID.nest, map: MAP_ID.farm, position: { ...post } })
    return id
  }
  return undefined
}

const isSame = (one: { x: number; y: number }, other: { x: number; y: number }): boolean =>
  one.x === other.x && one.y === other.y
