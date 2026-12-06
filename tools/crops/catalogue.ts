/**
 * Game numbers for every crop in docs/design/crops-catalogue.md, placed on the decided ladder (ladder.ts).
 *
 * Rules (docs/design/crops-balance.md):
 * - The 17 ladder crops keep their decided numbers; they are the anchors.
 * - A new bed crop gets its game time from its real cycle through a smooth real-days -> game-minutes curve, its
 *   profit per hour and unlock level from the anchors at that game time, then seed, price and XP from the same
 *   formulas as the ladder. So profit/h still rises with slower crops and nothing breaks the 18 h cap.
 * - Trees get a first-fruit time in game days from real years, then a harvest every 1–3 days in their real season.
 *
 * Usage: pnpm tsx tools/crops/catalogue.ts beds | trees      (prints a markdown table)
 */
import { isMain, scriptArgs } from '../lib/cli'
import { fixed, general, pyRound } from '../lib/pyFormat'
import { CASUAL_INCOME_PER_DAY } from './economy-rules'
import { SEED_SHARE, type WaterNeed, XP_POWER, XP_SCALE, build, cropXp, nice } from './ladder'
import { plotsFor } from './progress'
import { growTime } from './table'

const ANCHORS = build()
type Kind = 'folha' | 'raiz' | 'fruto' | 'grão'
export const UNITS: Readonly<Record<Kind, number>> = { folha: 2, raiz: 4, fruto: 4, grão: 5 }
type Point = readonly [x: number, y: number]

/** Real days (midpoint of the catalogue range) -> game minutes. Monotonic, log-log interpolated. */
export const REAL_TO_GAME: readonly Point[] = [
  [25, 2],
  [40, 5],
  [55, 8],
  [70, 12],
  [80, 20],
  [90, 30],
  [100, 60],
  [110, 90],
  [120, 120],
  [135, 180],
  [150, 240],
  [170, 360],
  [200, 480],
  [270, 600],
  [450, 720],
  [730, 1080],
]

/** name, real days, water, food/kind, biome, season */
type BedCrop = readonly [name: string, realDays: number, water: WaterNeed, kind: Kind, biome: string, season: string]
/** name, real years to first fruit, harvests ('C' = continuous, n = per year), season, biome */
type TreeCrop = readonly [name: string, years: number, harvests: 'C' | number, season: string, biome: string]

export const BEDS: readonly BedCrop[] = [
  ['Rúcula', 50, 'H', 'folha', 'rio', 'seca'],
  ['Mostarda', 47, 'M', 'folha', 'any', 'seca'],
  ['Manjericão', 60, 'M', 'folha', 'any', 'águas'],
  ['Abobrinha', 52, 'M', 'fruto', 'campo', 'ambas'],
  ['Pepino', 52, 'H', 'fruto', 'rio', 'águas'],
  ['Nabo', 55, 'M', 'raiz', 'any', 'seca'],
  ['Coentro', 55, 'M', 'folha', 'any', 'águas'],
  ['Beterraba', 65, 'M', 'raiz', 'serra', 'ambas'],
  ['Agrião', 65, 'H', 'folha', 'rio', 'seca'],
  ['Salsa', 65, 'M', 'folha', 'any', 'seca'],
  ['Almeirão', 65, 'M', 'folha', 'any', 'seca'],
  ['Maxixe', 65, 'M', 'fruto', 'campo', 'águas'],
  ['Vagem', 65, 'M', 'fruto', 'any', 'águas'],
  ['Ervilha', 65, 'M', 'fruto', 'serra', 'seca'],
  ['Espinafre', 70, 'H', 'folha', 'rio', 'seca'],
  ['Feijão-de-corda', 70, 'L', 'grão', 'campo', 'águas'],
  ['Painço', 75, 'L', 'grão', 'campo', 'safrinha'],
  ['Hortelã', 75, 'H', 'folha', 'rio', 'ambas'],
  ['Quiabo', 75, 'M', 'fruto', 'campo', 'águas'],
  ['Taioba', 85, 'H', 'folha', 'mata', 'águas'],
  ['Cebolinha', 90, 'M', 'folha', 'any', 'ambas'],
  ['Gergelim', 90, 'L', 'grão', 'campo', 'águas'],
  ['Brócolis', 95, 'M', 'folha', 'serra', 'ambas'],
  ['Chuchu', 95, 'H', 'fruto', 'rio', 'águas'],
  ['Jiló', 95, 'M', 'fruto', 'campo', 'águas'],
  ['Milheto', 95, 'L', 'grão', 'campo', 'águas'],
  ['Amaranto', 95, 'L', 'grão', 'campo', 'safrinha'],
  ['Repolho', 100, 'M', 'folha', 'serra', 'ambas'],
  ['Couve-flor', 100, 'M', 'folha', 'serra', 'ambas'],
  ['Ora-pro-nóbis', 105, 'L', 'folha', 'campo', 'águas'],
  ['Pimenta', 105, 'M', 'fruto', 'campo', 'águas'],
  ['Pimentão', 110, 'M', 'fruto', 'campo', 'águas'],
  ['Berinjela', 110, 'M', 'fruto', 'campo', 'águas'],
  ['Arroz', 110, 'H', 'grão', 'rio', 'águas'],
  ['Sorgo', 110, 'L', 'grão', 'campo', 'safrinha'],
  ['Trigo', 110, 'H', 'grão', 'campo', 'seca'],
  ['Grão-de-bico', 110, 'M', 'grão', 'campo', 'seca'],
  ['Lentilha', 110, 'L', 'grão', 'serra', 'seca'],
  ['Cevada', 115, 'H', 'grão', 'serra', 'seca'],
  ['Ervilha seca', 115, 'M', 'grão', 'serra', 'seca'],
  ['Aveia', 120, 'M', 'grão', 'serra', 'seca'],
  ['Mamona', 120, 'L', 'grão', 'campo', 'águas'],
  ['Soja', 125, 'M', 'grão', 'campo', 'águas'],
  ['Linhaça', 135, 'L', 'grão', 'serra', 'seca'],
  ['Cará-do-ar', 135, 'M', 'raiz', 'mata', 'águas'],
  ['Milho-pipoca', 140, 'M', 'grão', 'campo', 'águas'],
  ['Quinoa', 145, 'L', 'grão', 'campo', 'safrinha'],
  ['Cebola', 150, 'M', 'raiz', 'serra', 'seca'],
  ['Algodão', 155, 'M', 'fruto', 'campo', 'águas'],
  ['Alho', 165, 'M', 'raiz', 'serra', 'seca'],
  ['Cará', 165, 'M', 'raiz', 'rio', 'seca'],
  ['Inhame', 165, 'H', 'raiz', 'rio', 'águas'],
  ['Araruta', 200, 'L', 'raiz', 'campo', 'águas'],
  ['Gengibre', 270, 'H', 'raiz', 'mata', 'águas'],
  ['Cúrcuma', 270, 'H', 'raiz', 'mata', 'águas'],
  ['Mandioquinha', 330, 'M', 'raiz', 'serra', 'seca'],
]
export const TREES: readonly TreeCrop[] = [
  ['Acerola', 0.7, 3, 'Oct–Apr', 'campo'],
  ['Mamão', 0.75, 'C', 'all year', 'rio'],
  ['Maracujá', 0.6, 'C', 'Dec–Jul', 'rio'],
  ['Banana', 1.1, 'C', 'all year', 'rio'],
  ['Abacaxi', 1.3, 1, 'Nov–Feb', 'campo'],
  ['Figo', 1.5, 1, 'Nov–Feb', 'serra'],
  ['Amora', 1.5, 1, 'Nov–Jan', 'serra'],
  ['Caju', 1.5, 1, 'Aug–Dec', 'campo'],
  ['Carambola', 1.75, 2, 'Jan–Apr, Jun–Aug', 'rio'],
  ['Pitaya', 1.75, 3, 'Dec–Apr', 'campo'],
  ['Uva', 1.75, 2, 'Dec–Feb, Jul–Aug', 'serra'],
  ['Goiaba', 2, 2, 'Jan–Apr', 'campo'],
  ['Graviola', 2.5, 1, 'Apr–Sep', 'campo'],
  ['Limão', 2.5, 'C', 'all year', 'campo'],
  ['Mexerica', 2.5, 1, 'Apr–Aug', 'serra'],
  ['Pitanga', 2.5, 2, 'Sep–Nov, Feb–Mar', 'mata'],
  ['Araçá', 2.5, 1, 'Oct–Dec', 'campo'],
  ['Araticum', 2.5, 1, 'Feb–Mar', 'campo'],
  ['Fruta-do-conde', 2.5, 1, 'Feb–Apr', 'campo'],
  ['Atemoia', 2.5, 1, 'Mar–Jun', 'campo'],
  ['Cacau', 2.5, 2, 'Oct–Mar, May–Sep', 'mata'],
  ['Pêssego', 2.5, 1, 'Oct–Dec', 'serra'],
  ['Ameixa', 2.5, 1, 'Nov–Jan', 'serra'],
  ['Nêspera', 2.5, 1, 'Jun–Sep', 'serra'],
  ['Mirtilo', 2.5, 1, 'Sep–Dec', 'serra'],
  ['Coco', 2.5, 'C', 'all year', 'rio'],
  ['Cupuaçu', 3, 1, 'Jan–Apr', 'mata'],
  ['Jabuticaba', 3.5, 2, 'Sep–Nov', 'mata'],
  ['Açaí', 3.5, 1, 'Jul–Dec', 'rio'],
  ['Abacate', 3.5, 1, 'Feb–Sep', 'serra'],
  ['Caqui', 3.5, 1, 'Mar–Jul', 'serra'],
  ['Maçã', 3.5, 1, 'Jan–Apr', 'serra'],
  ['Pera', 3.5, 1, 'Dec–Feb', 'serra'],
  ['Laranja', 4, 2, 'Feb–Jun, Sep–Dec', 'campo'],
  ['Manga', 4, 1, 'Oct–Jan', 'campo'],
  ['Lichia', 4, 1, 'Dec–Jan', 'serra'],
  ['Cagaita', 4.5, 1, 'Sep–Oct', 'campo'],
  ['Baru', 4.5, 1, 'Sep–Oct', 'campo'],
  ['Mangaba', 4.5, 1, 'Jul–Jan', 'campo'],
  ['Macadâmia', 4.5, 1, 'Feb–Jul', 'serra'],
  ['Noz-pecã', 4.5, 1, 'Mar–Jun', 'serra'],
  ['Jaca', 5, 1, 'Dec–Apr', 'mata'],
  ['Pequi', 6.5, 1, 'Oct–Feb', 'campo'],
  ['Buriti', 7.5, 1, 'Oct–Mar', 'rio'],
  ['Jatobá', 10, 1, 'Sep–Nov', 'campo'],
]
export const TREE_UNITS = 6
/** A tree earns half of what one plot earns a casual player per day at its level, XP too (no seed, no energy,
 * harvests itself in season; but it takes a tile and years to start). */
export const TREE_SHARE = 0.5
export const TREE_SEEDLING_HARVESTS = 3 // seedling price = value of this many harvests
const MAX_FIRST_FRUIT_DAYS = 14
const FIRST_FRUIT_DAYS_PER_YEAR = 1.5
const MAX_TREE_LEVEL = 45
const TREE_LEVEL_BASE = 6
const TREE_LEVELS_PER_YEAR = 4
const CASUAL_MAX_HARVESTS_PER_DAY = 4
const MINUTES_PER_HOUR = 60
const MINUTES_PER_DAY = 1440
/** Game minutes a bed crop may take: its time snaps to the nearest of these (on a log scale). */
const MINUTE_STEPS = [
  2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240, 300, 360, 420, 480, 540,
  600, 660, 720, 840, 960, 1080,
]

/** Log-log linear interpolation over sorted (x, y) points, clamped at the ends. */
export function interp(points: readonly Point[], x: number): number {
  const [first] = points
  if (!first) throw new Error('interp: no points')
  if (x <= first[0]) return first[1]
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]!
    const [x1, y1] = points[i]!
    if (x <= x1) {
      const f = (Math.log(x) - Math.log(x0)) / (Math.log(x1) - Math.log(x0))
      return Math.exp(Math.log(y0) + f * (Math.log(y1) - Math.log(y0)))
    }
  }
  return points[points.length - 1]![1]
}

/** (minutes, value) points from the 17 anchors, value = profit/h or level. */
function anchorCurve(key: 'rate' | 'level'): Point[] {
  return ANCHORS.map((a) => {
    const v = key === 'rate' ? a.profit / (a.minutes / MINUTES_PER_HOUR) : a.level
    return [a.minutes, Math.max(v, 1)] as const
  })
}

const RATE = anchorCurve('rate')
const LEVEL = anchorCurve('level')
const LEVEL_TO_MINUTES: Point[] = ANCHORS.map((a) => [a.level, a.minutes] as const).sort((p, q) => p[0] - q[0])
const INCOME_POINTS: Point[] = [...CASUAL_INCOME_PER_DAY.entries()].sort((p, q) => p[0] - q[0])

export function snapMinutes(m: number): number {
  let best = MINUTE_STEPS[0]!
  for (const s of MINUTE_STEPS) if (Math.abs(Math.log(s / m)) < Math.abs(Math.log(best / m))) best = s
  return best
}

export interface BedRow {
  name: string
  real: number
  minutes: number
  level: number
  seed: number
  price: number
  units: number
  profit: number
  xp: number
  water: WaterNeed
  kind: Kind
  biome: string
  season: string
}

export function bedRow([name, real, water, kind, biome, season]: BedCrop): BedRow {
  const minutes = snapMinutes(interp(REAL_TO_GAME, real))
  const hours = minutes / MINUTES_PER_HOUR
  const rate = interp(RATE, minutes)
  const level = Math.max(1, pyRound(interp(LEVEL, minutes)))
  const units = UNITS[kind]
  const profit = rate * hours
  const price = nice((profit * (1 + SEED_SHARE)) / units)
  const seed = nice(Math.max(1, price * units - profit)) // price first, so rounding barely moves profit/h
  return {
    name,
    real,
    minutes,
    level,
    seed,
    price,
    units,
    profit: price * units - seed,
    xp: cropXp(minutes),
    water,
    kind,
    biome,
    season,
  }
}

export interface TreeRow {
  name: string
  years: number
  first: number
  level: number
  interval: number
  price: number
  units: number
  seedling: number
  xp: number
  season: string
  biome: string
}

export function treeRow([name, years, harvests, season, biome]: TreeCrop): TreeRow {
  const first = Math.min(MAX_FIRST_FRUIT_DAYS, Math.max(1, pyRound(1 + FIRST_FRUIT_DAYS_PER_YEAR * years)))
  const level = Math.min(MAX_TREE_LEVEL, pyRound(TREE_LEVEL_BASE + TREE_LEVELS_PER_YEAR * years))
  const interval = harvests === 'C' ? 1 : harvests >= 2 ? 2 : 3
  const plotIncomeDay = interp(INCOME_POINTS, level) / plotsFor(level)
  const price = nice((TREE_SHARE * plotIncomeDay * interval) / TREE_UNITS)
  const lastAnchorLevel = LEVEL_TO_MINUTES[LEVEL_TO_MINUTES.length - 1]![0]
  const cropMinutes = interp(LEVEL_TO_MINUTES, Math.min(level, lastAnchorLevel))
  const cropXpValue = XP_SCALE * cropMinutes ** XP_POWER
  const casualHarvestsPerDay = Math.min(CASUAL_MAX_HARVESTS_PER_DAY, MINUTES_PER_DAY / cropMinutes)
  const xp = Math.max(1, pyRound(TREE_SHARE * cropXpValue * casualHarvestsPerDay * interval))
  const seedling = nice(TREE_SEEDLING_HARVESTS * price * TREE_UNITS)
  return { name, years, first, level, interval, price, units: TREE_UNITS, seedling, xp, season, biome }
}

/** Orders rows by the given keys, numbers by value and names by code point (as Python's tuple sort). */
function byKeys<T>(keys: (row: T) => readonly (number | string)[]): (a: T, b: T) => number {
  return (a, b) => {
    const ka = keys(a)
    const kb = keys(b)
    for (let i = 0; i < ka.length; i++) {
      if (ka[i]! < kb[i]!) return -1
      if (ka[i]! > kb[i]!) return 1
    }
    return 0
  }
}

export function bedTable(): string[] {
  const rows = BEDS.map(bedRow).sort(byKeys((r) => [r.minutes, r.real, r.name]))
  const lines = [
    '| Crop | Real cycle (d) | Game time | Level | Seed | Sell / unit | Units | Profit | Profit / h | XP | Water | Season | Biome |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ]
  for (const r of rows) {
    lines.push(
      `| ${r.name} | ${r.real} | ${growTime(r.minutes)} | ${r.level} | ${r.seed} | ${r.price} | ` +
        `${r.units} | ${r.profit} | ${fixed(r.profit / (r.minutes / MINUTES_PER_HOUR), 0)} | ${r.xp} | ${r.water} | ` +
        `${r.season} | ${r.biome} |`,
    )
  }
  return lines
}

export function treeTable(): string[] {
  const rows = TREES.map(treeRow).sort(byKeys((r) => [r.first, r.level, r.name]))
  const lines = [
    '| Tree | Real first fruit (yr) | Game first fruit | Level | Seedling | Harvest every | Fruit / unit | Units | XP / harvest | Season (real months) | Biome |',
    '|---|---|---|---|---|---|---|---|---|---|---|',
  ]
  for (const r of rows) {
    lines.push(
      `| ${r.name} | ${general(r.years)} | ${r.first} d | ${r.level} | ${r.seedling} | ${r.interval} d | ` +
        `${r.price} | ${r.units} | ${r.xp} | ${r.season} | ${r.biome} |`,
    )
  }
  return lines
}

if (isMain(import.meta.url)) console.log((scriptArgs().includes('trees') ? treeTable() : bedTable()).join('\n'))
