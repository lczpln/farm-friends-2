import { WEATHER_CONSTANTS } from './weatherConstants'
import type { WeatherCell } from './weatherTypes'

/** One rain over one cell, from its first wet hour to its last (#403). */
export interface RainSpell {
  /** Hours since the measured year began. */
  startHour: number
  endHour: number
  wetHours: number
  /** Wet hours that fell while a front was over the cell. */
  frontHours: number
}

/** An hour is wet from this many mm; two wet hours with at most this many dry ones between them are one rain (#301). */
export const RAIN_HOUR_MM = 0.1
const MAX_GAP_HOURS = 1

export const spellHours = (spell: RainSpell): number => spell.endHour - spell.startHour + 1

/** A front's rain has a front over it for at least half of its wet hours; any other rain is a heat storm. */
export const isFrontRain = (spell: RainSpell): boolean => spell.frontHours * 2 >= spell.wetHours

/** Adds one cell's hour to that cell's rains, in time order: it starts a rain, lengthens the last one, or is dry. */
export function recordRainHour(spells: RainSpell[], cell: WeatherCell, hour: number): void {
  if (cell.rainMm < RAIN_HOUR_MM) return
  let spell = spells.at(-1)
  if (!spell || hour - spell.endHour > MAX_GAP_HOURS + 1) {
    spell = { startHour: hour, endHour: hour, wetHours: 0, frontHours: 0 }
    spells.push(spell)
  }
  spell.endHour = hour
  spell.wetHours++
  if (cell.F > WEATHER_CONSTANTS.fF) spell.frontHours++
}
