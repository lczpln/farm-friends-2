/**
 * Crop seasons for M2 (docs/design/crop-seasons.md). Pure data + formulas, no I/O.
 *
 * The season is not a rule: each crop has a temperature range it likes, and each biome has a mean temperature and a
 * wet or dry character per real calendar month. Growth speed comes from how well the month fits the crop. From M6
 * the weather simulation replaces the monthly table with the cell's real weather; the crop ranges stay.
 */
import { pyRoundTo } from '../lib/pyFormat'

export type Biome = 'rio' | 'mata' | 'serra' | 'campo'

/** Month 1 = January. Mean temperature (°C) per biome, Minas-like: serra ~1200 m, campo the hot cerrado side. */
export const BIOME_TEMP: Readonly<Record<Biome, readonly number[]>> = {
  rio: [24, 24, 24, 23, 21, 19, 19, 20, 22, 23, 23, 24],
  mata: [23, 23, 23, 21, 19, 18, 17, 18, 20, 21, 22, 23],
  serra: [21, 21, 20, 19, 17, 15, 15, 16, 18, 19, 20, 21],
  campo: [25, 25, 25, 24, 22, 21, 21, 23, 25, 26, 25, 25],
}
export const BIOMES = Object.keys(BIOME_TEMP) as Biome[]
/** Wet months (águas) per biome: the forest keeps rain longer, the cerrado starts later. */
export const BIOME_WET: Readonly<Record<Biome, ReadonlySet<number>>> = {
  rio: new Set([1, 2, 3, 10, 11, 12]),
  mata: new Set([1, 2, 3, 4, 10, 11, 12]),
  serra: new Set([1, 2, 3, 10, 11, 12]),
  campo: new Set([1, 2, 3, 11, 12]),
}
export const AGUAS: ReadonlySet<number> = new Set([10, 11, 12, 1, 2, 3])
export const SECA: ReadonlySet<number> = new Set([4, 5, 6, 7, 8, 9])

/** name -> [lo, hi] °C where it grows at full speed, and whether rain hurts it (fungus; a stand-in for M6 pests). */
export const CROP_CLIMATE: Readonly<Record<string, readonly [lo: number, hi: number, hatesRain: boolean]>> = {
  Rabanete: [12, 26, false],
  Alface: [12, 21, true],
  Feijão: [17, 27, false],
  Couve: [12, 25, false],
  Melancia: [21, 32, false],
  Cenoura: [13, 21, true],
  Amendoim: [21, 32, false],
  Girassol: [18, 27, false],
  Milho: [20, 30, false],
  Abóbora: [20, 30, false],
  Batata: [13, 20, true],
  Tomate: [17, 24, true],
  Morango: [13, 20, true],
  'Batata-doce': [21, 32, false],
  Mandioca: [15, 32, false],
  Cana: [21, 34, false],
  Café: [15, 22, true],
}
export const SLOWEST = 0.5 // off-season floor: a crop never grows slower than half speed (nothing stops or dies)
export const LOSS_PER_DEGREE = 0.125 // speed lost per °C outside the range (4 °C off = the floor)
export const WET_FACTOR = 0.75 // a rain-hating crop in a wet month (until M6 pests take over)
export const STAR_CAP_BELOW = 0.75 // speed under this caps the harvest at ★★
export const STAR_CAP = 2
const SPEED_DIGITS = 3

/** Growth speed multiplier (SLOWEST..1) for a crop planted in a biome during a real calendar month. */
export function speed(crop: string, biome: Biome, month: number): number {
  const climate = CROP_CLIMATE[crop]
  if (!climate) throw new Error(`no climate for crop ${crop}`)
  const [lo, hi, hatesRain] = climate
  const t = BIOME_TEMP[biome][month - 1]!
  const off = Math.max(lo - t, t - hi, 0)
  let fit = 1 - LOSS_PER_DEGREE * off
  if (hatesRain && BIOME_WET[biome].has(month)) fit *= WET_FACTOR
  return Math.max(SLOWEST, pyRoundTo(fit, SPEED_DIGITS))
}

export function maxStars(crop: string, biome: Biome, month: number): number | undefined {
  return speed(crop, biome, month) < STAR_CAP_BELOW ? STAR_CAP : undefined
}

/** Crops at full speed in every month of the given set. */
export function fullSpeed(biome: Biome, months: Iterable<number>): string[] {
  const list = [...months]
  return Object.keys(CROP_CLIMATE).filter((crop) => list.every((m) => speed(crop, biome, m) === 1))
}
