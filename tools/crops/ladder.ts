/** Crop balance ladder (docs/design/crops-balance.md, section 3). Pure data + formulas, no I/O. */
import { pyRound } from '../lib/pyFormat'

export type WaterNeed = 'L' | 'M' | 'H'

/** name, grow minutes, units per harvest, water need, unlock level */
type LadderCrop = readonly [name: string, minutes: number, units: number, water: WaterNeed, level: number]

export const CROPS: readonly LadderCrop[] = [
  ['Rabanete', 2, 3, 'M', 1],
  ['Alface', 5, 1, 'H', 1],
  ['Feijão', 8, 4, 'M', 2],
  ['Couve', 12, 3, 'H', 3],
  ['Melancia', 20, 1, 'H', 5],
  ['Cenoura', 30, 4, 'M', 7],
  ['Amendoim', 45, 5, 'L', 9],
  ['Girassol', 60, 1, 'L', 11],
  ['Milho', 90, 2, 'M', 13],
  ['Abóbora', 120, 1, 'M', 15],
  ['Batata', 180, 4, 'M', 18],
  ['Tomate', 240, 5, 'H', 21],
  ['Morango', 255, 6, 'H', 24],
  ['Batata-doce', 270, 4, 'L', 27],
  ['Milho-pipoca', 300, 5, 'M', 30],
  ['Cebola', 315, 6, 'M', 33],
  ['Algodão', 330, 4, 'L', 36],
]
export const PROFIT_PER_HOUR_START = 100 // réis per plot-hour at step 0
export const PROFIT_GROWTH = 1.12 // per ladder step
export const SEED_SHARE = 0.6 // seed cost as a share of the harvest's profit
export const XP_SCALE = 2 // xp = XP_SCALE * minutes ** XP_POWER
export const XP_POWER = 0.8
/** A watering lasts at least a day (#302); the weather only stretches it, up to 36 h. */
export const WET_FLOOR_HOURS = 24
export const WET_MAX_HOURS = 36
/** The crop's water need scales how much of the weather's stretch it keeps (the game's STRETCH_BY_WATER_NEED). */
export const STRETCH_FACTOR: Readonly<Record<WaterNeed, number>> = { L: 1.5, M: 1.0, H: 0.5 }
/** One full watering lasts this long (hours), best and worst weather. */
export const WET_HOURS = [WET_MAX_HOURS, WET_FLOOR_HOURS] as const

/** Hours one watering lasts on a day whose weather would keep a medium crop wet for `dayHours` (24 to 36). */
export function wetHoursOf(dayHours: number, water: WaterNeed): number {
  return Math.min(WET_MAX_HOURS, WET_FLOOR_HOURS + (dayHours - WET_FLOOR_HOURS) * STRETCH_FACTOR[water])
}
/**
 * name -> [seed, price, xp] set by hand (#145, owner 2026-12-12): after tomato each crop gives about 15 % more profit
 * and 5 % more XP per planting than the one before, so a slower crop pays more per harvest and for time away, and
 * less per hour (the formula's rising profit/h ends at tomato).
 */
export const OVERRIDES: Readonly<Record<string, readonly [seed: number, price: number, xp: number]>> = {
  Morango: [1000, 440, 160],
  'Batata-doce': [1060, 690, 160],
  'Milho-pipoca': [1080, 570, 160],
  Cebola: [1100, 490, 160],
  Algodão: [1170, 770, 160],
}

/** Friendly price steps: below each limit, round to its step. */
const NICE_STEPS = [
  [10, 1],
  [100, 5],
  [1000, 10],
  [10000, 50],
] as const
const NICE_TOP_STEP = 500
const MINUTES_PER_HOUR = 60

export interface CropRow {
  name: string
  minutes: number
  units: number
  water: WaterNeed
  level: number
  seed: number
  price: number
  profit: number
  xp: number
}

/** Rounds a price to a friendly number (never below 1). */
export function nice(x: number): number {
  for (const [limit, step] of NICE_STEPS) {
    if (x < limit) return Math.max(1, Math.trunc(pyRound(x / step) * step))
  }
  return Math.trunc(pyRound(x / NICE_TOP_STEP) * NICE_TOP_STEP)
}

export function cropXp(minutes: number): number {
  return Math.max(1, pyRound(XP_SCALE * minutes ** XP_POWER))
}

/** One row per crop with its economy. */
export function build(): CropRow[] {
  return CROPS.map(([name, minutes, units, water, level], i) => {
    const hours = minutes / MINUTES_PER_HOUR
    const target = PROFIT_PER_HOUR_START * PROFIT_GROWTH ** i * hours
    let seed = nice(SEED_SHARE * target)
    let price = nice((target + seed) / units)
    let xp = cropXp(minutes)
    ;[seed, price, xp] = OVERRIDES[name] ?? [seed, price, xp]
    return { name, minutes, units, water, level, seed, price, profit: price * units - seed, xp }
  })
}

/** Waterings one crop needs, best and worst weather ("2" or "1–3"). */
export function waterings(row: CropRow): string {
  const hours = row.minutes / MINUTES_PER_HOUR
  const [lo, hi] = WET_HOURS.map((wet) => Math.max(1, Math.ceil(hours / wetHoursOf(wet, row.water))))
  return lo === hi ? String(lo) : `${lo}–${hi}`
}
