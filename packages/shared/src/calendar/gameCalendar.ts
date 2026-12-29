import type { EpochMs } from '../player/PlayerDoc'
import { BRAZIL_UTC_OFFSET_MS, brazilDay } from '../time/brazilTime'

/**
 * Every date of the year the game follows, in one place (Lucas 2026-12-29): the shops, the wiki and what blooms ask
 * here and write no date of their own. Days turn at Brasília midnight. A new season is one more line in `SEASONS`.
 */

export interface DayOfYear {
  /** 1 = January. */
  month: number
  day: number
}

/** The same days every year, the last one whole. It may cross the new year. */
export interface YearSpan {
  from: DayOfYear
  to: DayOfYear
}

export type SeasonId = 'folia-de-reis' | 'carnaval' | 'festa-junina' | 'primavera' | 'natal'

export interface Season extends YearSpan {
  id: SeasonId
  /** As the player reads it. */
  name: string
}

/** The seasons that bring things for sale, by when they start in the year. */
export const SEASONS: readonly Season[] = [
  { id: 'folia-de-reis', name: 'Folia de Reis', from: { month: 1, day: 1 }, to: { month: 1, day: 31 } },
  // The whole month, leap years too: the feast itself moves every year.
  { id: 'carnaval', name: 'Carnaval', from: { month: 2, day: 1 }, to: { month: 2, day: 29 } },
  { id: 'festa-junina', name: 'Festa junina', from: { month: 6, day: 1 }, to: { month: 7, day: 31 } },
  { id: 'primavera', name: 'Primavera', from: { month: 9, day: 1 }, to: { month: 9, day: 30 } },
  // Until Dia de Reis.
  { id: 'natal', name: 'Natal', from: { month: 12, day: 1 }, to: { month: 1, day: 6 } },
]

/** When the yellow ipê is in flower. */
export const IPE_BLOOM: YearSpan = { from: { month: 6, day: 1 }, to: { month: 8, day: 31 } }

/** The village fair changes its piece on this Monday and every `days` after it. */
export const FAIR_ROTATION = { start: Date.parse('2026-12-21T00:00:00-03:00'), days: 7 } as const

const byId = new Map(SEASONS.map((season) => [season.id, season]))

export function seasonById(id: SeasonId): Season {
  return byId.get(id)!
}

export function isSeasonOn(id: SeasonId, now: EpochMs): boolean {
  return isWithin(seasonById(id), now)
}

export function isWithin({ from, to }: YearSpan, now: EpochMs): boolean {
  const local = new Date(now + BRAZIL_UTC_OFFSET_MS)
  const today = placeInYear({ month: local.getUTCMonth() + 1, day: local.getUTCDate() })
  const [first, last] = [placeInYear(from), placeInYear(to)]
  return first <= last ? today >= first && today <= last : today >= first || today <= last
}

/** How many times the fair has changed its piece since it started; below zero before that. */
export function fairTurn(now: EpochMs): number {
  return Math.floor((brazilDay(now) - brazilDay(FAIR_ROTATION.start)) / FAIR_ROTATION.days)
}

/** Only good for comparing: later in the year is greater. */
const DAYS_APART = 100
const placeInYear = ({ month, day }: DayOfYear): number => month * DAYS_APART + day
