/**
 * Fish of farm-friends-2: species, spots, rods, quality, baits, prices and XP (docs/design/fishing-balance.md).
 *
 * pnpm tsx tools/fish/fish-catalogue.ts          prints the tables of the doc
 * pnpm tsx tools/fish/fish-catalogue.ts --check  asserts the balance rules below (also a Vitest test)
 *
 * Rules the numbers follow (decided by Lucas, 2026-12-06):
 * - Fishing is a side income: with the best rod a player owns, the best spot open at the pesca level a casual player
 *   has at that rod's Nível pays 15-35 % of what farming pays per energy (farming = newest crop's profit per energy,
 *   crops-balance.md). Early on (bamboo rod, level 1) it may pay more than the first crops: the river farm's start.
 * - Every new rod tier raises the best spot's value per energy (a reason to buy it) through the fish it opens.
 * - Harder fish escape more often and pay more, so a rare catch feels like a prize.
 * - Quality is the fish's size: a bigger fish of its species is a better quality. Pesca level, bait and a perfect
 *   catch push the size up. The rule above counts quality at a casual's pesca level, no bait.
 * - The public river (Rio da estrada) mixes the fish of the river, the corredeira and the lagoa, so a home spot's
 *   advantage is that it filters the pool: the public river pays less than the home spot of the same group.
 * - Bait chooses fish, it does not multiply profit: the bought bait loses money with a weak rod, pays with the best.
 * - Piracema: native migratory fish are released (no sale), yet fishing still pays the rule's floor.
 */
import { isMain, reportCheck, scriptArgs } from '../lib/cli'
import { fixed, general, percent } from '../lib/pyFormat'

// --- Fixed inputs from the other design docs ---
export const CAST_ENERGY = 2 // economy-rules ENERGY.cast (PR 8)
/** Farming réis per energy of the newest crop at a level: profit / (plant 2 + waterings), crops-balance.md 3. */
export const FARM_REIS_PER_ENERGY: Readonly<Record<number, number>> = { 1: 3, 8: 28, 18: 307, 30: 1370 }
/** Casual player's income per day at a Nível ("DAY", economy-balance.md; items catalogue's day interpolation). */
export const CASUAL_DAY: Readonly<Record<number, number>> = { 1: 200, 8: 2_700, 18: 30_000, 30: 120_000 }
/** Pesca level a casual player has when reaching a Nível (economy sim, mata casual; a rio farm is 1-2 ahead). */
export const PESCA_AT_NIVEL: Readonly<Record<number, number>> = { 1: 1, 8: 2, 18: 5, 30: 8 }

// --- Landing: share of bites a fair player (40+, Normal) lands, by the fish's difficulty stars ---
export const LAND_RATE_BY_STARS: Readonly<Record<number, number>> = { 1: 0.95, 2: 0.9, 3: 0.8, 4: 0.65, 5: 0.5 }
/** Share of landed fish a fair player lands without the fish leaving the ring. */
export const PERFECT_SHARE = 0.3

export type RodId = 'bambu' | 'ferro' | 'aco' | 'temperado'
export interface Rod {
  id: RodId
  name: string
  nivel: number // farm level that sells it (bamboo: the starting rod, free)
  ring: number // ring width factor: divides the escapes
}
export const RODS: readonly Rod[] = [
  { id: 'bambu', name: 'Vara de bambu', nivel: 1, ring: 1.0 },
  { id: 'ferro', name: 'Vara de ferro', nivel: 8, ring: 1.15 },
  { id: 'aco', name: 'Vara de aço', nivel: 18, ring: 1.3 },
  { id: 'temperado', name: 'Vara de aço temperado', nivel: 30, ring: 1.45 },
]
const rodOf = (id: RodId): Rod => RODS.find((r) => r.id === id)!
const rank = (id: RodId): number => RODS.findIndex((r) => r.id === id)

export type SpotId = 'rio' | 'estrada' | 'corredeira' | 'lagoa' | 'barco'
export interface Spot {
  id: SpotId
  name: string
  pesca: number // pesca craft level that opens it
  where: string
}
export const SPOTS: readonly Spot[] = [
  { id: 'rio', name: 'Rio do quintal', pesca: 1, where: 'rio farms only, from day 1' },
  {
    id: 'estrada',
    name: 'Rio da estrada',
    pesca: 1,
    where: 'public, on the map outside the farm; everyone after the bridge repair',
  },
  { id: 'corredeira', name: 'Corredeira', pesca: 3, where: "serra farms' own land" },
  { id: 'lagoa', name: 'Lagoa', pesca: 5, where: "mata farms' own land" },
  {
    id: 'barco',
    name: 'Barco do Seu Zeca',
    pesca: 7,
    where: "village dock, everyone; group boat 2-4 players; Seu Zeca's letter",
  },
]
const spotOf = (id: SpotId): Spot => SPOTS.find((s) => s.id === id)!
/** Fish of a home spot's group bite at the public river from that spot's pesca level (corredeira 3, lagoa 5). */
export const PUBLIC_SPOT: SpotId = 'estrada'

/** Weight of a fish at each spot where it bites: [by day, by night]. */
type SpotWeights = Readonly<Partial<Record<SpotId, readonly [day: number, night: number]>>>

export interface Fish {
  id: string
  name: string
  /** Minigame fight: calm, deep, jump, vanish, heavy (prototype), nibble (quick steps), strike (sudden dash). */
  kind: string
  stars: number // difficulty 1-5
  rod: RodId // weakest rod that can land it
  size: readonly [min: number, max: number] // cm: quality follows where the fish falls in it
  price: number // réis at quality Comum
  spots: SpotWeights
  rarity: string // as the player sees it
  publicPesca: number // pesca level from which it bites at the public river
}

export const FISH: readonly Fish[] = [
  {
    id: 'lambari',
    name: 'Lambari',
    kind: 'calm',
    stars: 1,
    rod: 'bambu',
    size: [8, 15],
    price: 6,
    spots: { rio: [40, 10], estrada: [40, 15], corredeira: [30, 20] },
    rarity: 'comum',
    publicPesca: 1,
  },
  {
    id: 'tilapia',
    name: 'Tilápia',
    kind: 'calm',
    stars: 1,
    rod: 'bambu',
    size: [20, 35],
    price: 11,
    spots: { rio: [30, 10], estrada: [30, 10], lagoa: [30, 15] },
    rarity: 'comum',
    publicPesca: 1,
  },
  {
    id: 'cara',
    name: 'Cará',
    kind: 'nibble',
    stars: 1,
    rod: 'bambu',
    size: [10, 20],
    price: 10,
    spots: { rio: [10, 5], estrada: [10, 5], lagoa: [30, 20] },
    rarity: 'comum',
    publicPesca: 1,
  },
  {
    id: 'piau',
    name: 'Piau',
    kind: 'nibble',
    stars: 2,
    rod: 'bambu',
    size: [20, 40],
    price: 14,
    spots: { rio: [20, 15], estrada: [20, 15], corredeira: [15, 10], barco: [25, 15] },
    rarity: 'comum',
    publicPesca: 1,
  },
  {
    id: 'cascudo',
    name: 'Cascudo',
    kind: 'deep',
    stars: 2,
    rod: 'bambu',
    size: [15, 30],
    price: 16,
    spots: { estrada: [10, 10], corredeira: [35, 35] },
    rarity: 'comum',
    publicPesca: 3,
  },
  {
    id: 'bagre',
    name: 'Bagre',
    kind: 'deep',
    stars: 2,
    rod: 'bambu',
    size: [30, 60],
    price: 18,
    spots: { rio: [0, 35], estrada: [0, 30], barco: [0, 30] },
    rarity: 'comum',
    publicPesca: 1,
  },
  {
    id: 'mandi',
    name: 'Mandi',
    kind: 'nibble',
    stars: 2,
    rod: 'bambu',
    size: [15, 30],
    price: 17,
    spots: { rio: [0, 25], estrada: [0, 20] },
    rarity: 'comum',
    publicPesca: 1,
  },
  {
    id: 'traira',
    name: 'Traíra',
    kind: 'strike',
    stars: 3,
    rod: 'ferro',
    size: [30, 60],
    price: 65,
    spots: { rio: [2, 3], estrada: [2, 3], lagoa: [12, 20] },
    rarity: 'incomum',
    publicPesca: 1,
  },
  {
    id: 'dourado',
    name: 'Dourado',
    kind: 'jump',
    stars: 4,
    rod: 'ferro',
    size: [50, 100],
    price: 175,
    spots: { rio: [1, 0], estrada: [1, 0.5], corredeira: [3, 1], barco: [4, 2] },
    rarity: 'raro',
    publicPesca: 3,
  },
  {
    id: 'pacu',
    name: 'Pacu',
    kind: 'heavy',
    stars: 3,
    rod: 'aco',
    size: [30, 60],
    price: 1200,
    spots: { estrada: [3.8, 3.8], lagoa: [5.5, 5.5] },
    rarity: 'raro',
    publicPesca: 5,
  },
  {
    id: 'tucunare',
    name: 'Tucunaré',
    kind: 'strike',
    stars: 4,
    rod: 'aco',
    size: [30, 70],
    price: 2000,
    spots: { estrada: [2.2, 0.8], lagoa: [3.5, 1.5] },
    rarity: 'raro',
    publicPesca: 5,
  },
  {
    id: 'pintado',
    name: 'Pintado',
    kind: 'heavy',
    stars: 4,
    rod: 'aco',
    size: [80, 150],
    price: 2000,
    spots: { barco: [3, 4] },
    rarity: 'raro',
    publicPesca: 1,
  },
  {
    id: 'arraia',
    name: 'Arraia',
    kind: 'vanish',
    stars: 5,
    rod: 'aco',
    size: [50, 100],
    price: 6200,
    spots: { barco: [0.6, 1] },
    rarity: 'muito raro',
    publicPesca: 1,
  },
  {
    id: 'pirarucu',
    name: 'Pirarucu',
    kind: 'heavy',
    stars: 5,
    rod: 'temperado',
    size: [150, 300],
    price: 88000,
    spots: { barco: [0.08, 0.08] },
    rarity: 'lendário',
    publicPesca: 1,
  },
]
/** The best rod draws big fish (80 cm or more) more often: "peixe grande" of PR 7's rod tiers. */
export const BIG_FISH_CM = 80
export const BIG_FISH_FACTOR: Readonly<Record<RodId, number>> = { bambu: 1, ferro: 1, aco: 1, temperado: 2 }

// --- Quality = size (the old game's 4 qualities and price multipliers, shared/constants/quality.ts) ---
export const QUALITIES = ['Comum', 'Bom', 'Ótimo', 'Perfeito'] as const
export const QUALITY_PRICE = [1.0, 1.25, 1.75, 2.5] as const
/**
 * Size is drawn as u in [0, 1] of the species' range, u = r ** (1 / (1 + bonus)) with r uniform: with no bonus the
 * cut points give the crops' base odds 60/25/12/3 %; a bonus pushes sizes up.
 */
export const QUALITY_CUTS = [0.6, 0.85, 0.97] as const
export const SIZE_BONUS_PER_PESCA = 0.03 // the pesca craft's +3 % per level (levels.md) goes to size
export const PERFECT_CATCH_STEPS = 1 // a perfect catch lands one quality higher (Perfeito stays Perfeito)

export interface Bait {
  id: string
  name: string
  source: string
  attracts: Readonly<Record<string, number>> // {fish: weight factor}
  sizeBonus: number
  price: number // réis per fish landed (bait is spent only on a landed fish); 0 = made on the farm
}
export const BAITS: readonly Bait[] = [
  {
    id: 'minhoca',
    name: 'Minhoca',
    source: 'found when tilling; without bait bites only come slower',
    attracts: {},
    sizeBonus: 0,
    price: 0,
  },
  {
    id: 'massa',
    name: 'Massa de fubá',
    source: 'fubá from the monjolo',
    attracts: { tilapia: 1.5, piau: 1.5, pacu: 1.5 },
    sizeBonus: 0.1,
    price: 0,
  },
  {
    id: 'fruta',
    name: 'Isca de fruta',
    source: 'any fruit',
    attracts: { pacu: 1.6, piau: 1.5 },
    sizeBonus: 0.1,
    price: 0,
  },
  {
    id: 'isca-boa',
    name: 'Isca boa',
    source: "Tia Lurdinha's fair",
    attracts: Object.fromEntries(FISH.filter((f) => f.stars >= 3).map((f) => [f.id, 1.5])),
    sizeBonus: 0.3,
    price: 60,
  },
]
const baitOf = (id: string): Bait => BAITS.find((b) => b.id === id)!
export const NO_BAIT = baitOf('minhoca')

// --- Piracema (real closed season, 1 Nov - 28 Feb) ---
// Native migratory fish still bite but go back to the water: a released fish gives XP, counts in the album and for
// records, and cannot be sold. Fish from elsewhere (tilápia, tucunaré) can be kept, as under the real law. The start
// follows the weather sim's first heavy rain after 1 November.
export const PIRACEMA_START = [11, 1] as const // [month, day], earliest
export const PIRACEMA_END = [2, 28] as const
export const PIRACEMA_FISH: ReadonlySet<string> = new Set(['piau', 'dourado', 'pacu', 'pintado', 'cascudo', 'mandi'])
export const EXOTIC_FISH: ReadonlySet<string> = new Set(['tilapia', 'tucunare'])

// --- Records and the weekly contest (Concurso do Seu Zeca) ---
// The album keeps each player's biggest fish of each species; the village board shows the server's record. Each
// Monday a species is drawn among those that bite at the public river (nobody is left out by biome); the biggest
// catch by Sunday wins. Prizes: trophy decoration + title for the top 3, a keepsake for everyone who enters.
export const CONTEST_TOP = 3

export function contestSpecies(fishList: readonly Fish[] = FISH): Fish[] {
  return fishList.filter((f) => {
    const w = f.spots[PUBLIC_SPOT]
    return w !== undefined && w[0] + w[1] > 0
  })
}

// --- XP (levels.md) ---
export const PESCA_XP_PER_ENERGY = 0.35
export const CATCH_BONUS_BY_STARS: Readonly<Record<number, number>> = { 1: 0, 2: 0.1, 3: 0.3, 4: 0.5, 5: 0.8 }
/** levels.md's economy sim still passes with pesca at 0.50 XP per energy, so the average must stay under it. */
export const PESCA_XP_MAX = 0.5
export const FIRST_CATCH_BONUS = 10 // pesca XP the first time a species is caught (fisher's album)

// --- Targets the check asserts ---
export const FARM_SHARE = [0.15, 0.35] as const // best open spot vs farming, at the rod's Nível
export const PUBLIC_SHARE = [0.15, 0.22] as const // public river with the vara de aço (lagoa fish open), Nível 18
export const HOME_FILTER = 2 // a home spot's own prize fish bites at least 2x as often as at the public river
export const FARM_BAIT_MAX_GAIN = 1.34 // a farm-made bait never adds more than a third at the best spot

/** Everything a value calculation depends on; the piracema check swaps the fish list. */
interface Ctx {
  fish: readonly Fish[]
}
const CATALOGUE: Ctx = { fish: FISH }

/** Odds of each quality for a landed fish: size by bonus, then a perfect catch moves one step up. */
export function qualityOdds(bonus: number, perfectShare = PERFECT_SHARE): number[] {
  const above = QUALITY_CUTS.map((cut) => 1 - cut ** (1 + bonus))
  const odds = [1 - above[0]!, above[0]! - above[1]!, above[1]! - above[2]!, above[2]!]
  const shifted = odds.map(() => 0)
  odds.forEach((p, q) => {
    shifted[q]! += p * (1 - perfectShare)
    shifted[Math.min(q + PERFECT_CATCH_STEPS, odds.length - 1)]! += p * perfectShare
  })
  return shifted
}

function sizeBonus(pesca: number, bait: Bait): number {
  return SIZE_BONUS_PER_PESCA * (pesca - 1) + bait.sizeBonus
}

export function qualityFactor(pesca: number, bait: Bait = NO_BAIT): number {
  return qualityOdds(sizeBonus(pesca, bait)).reduce((s, p, q) => s + p * QUALITY_PRICE[q]!, 0)
}

/** Share of this fish's bites landed with this rod: a wider ring divides the escapes. */
export function landRate(f: Fish, rod: RodId): number {
  return 1 - (1 - LAND_RATE_BY_STARS[f.stars]!) / rodOf(rod).ring
}

function bites(f: Fish, spot: SpotId, rod: RodId, night: boolean, pesca: number, bait: Bait): number {
  const w = f.spots[spot]
  if (!w || rank(f.rod) > rank(rod)) return 0
  if (spot === PUBLIC_SPOT && pesca < f.publicPesca) return 0
  const big = f.size[1] >= BIG_FISH_CM ? BIG_FISH_FACTOR[rod] : 1
  return w[night ? 1 : 0] * (bait.attracts[f.id] ?? 1) * big
}

/** Fish that bite at a spot, as [fish, share of bites]. */
export function pool(
  spot: SpotId,
  rod: RodId,
  night = false,
  pesca = 10,
  bait: Bait = NO_BAIT,
  ctx: Ctx = CATALOGUE,
): [Fish, number][] {
  const weighted = ctx.fish.map((f): [Fish, number] => [f, bites(f, spot, rod, night, pesca, bait)])
  const total = weighted.reduce((s, [, w]) => s + w, 0)
  return total ? weighted.filter(([, w]) => w).map(([f, w]) => [f, w / total]) : []
}

/** Average réis per energy: price x quality x landing, minus the bait spent on each landed fish. */
export function reisPerEnergy(
  spot: SpotId,
  rod: RodId,
  night = false,
  pesca = 10,
  bait: Bait = NO_BAIT,
  ctx: Ctx = CATALOGUE,
): number {
  const q = qualityFactor(pesca, bait)
  const perCast = pool(spot, rod, night, pesca, bait, ctx).reduce(
    (s, [f, share]) => s + share * landRate(f, rod) * (f.price * q - bait.price),
    0,
  )
  return perCast / CAST_ENERGY
}

export function xpPerEnergy(spot: SpotId, rod: RodId, night = false, pesca = 10): number {
  const bonus = pool(spot, rod, night, pesca).reduce(
    (s, [f, share]) => s + share * CATCH_BONUS_BY_STARS[f.stars]! * landRate(f, rod),
    0,
  )
  return PESCA_XP_PER_ENERGY + bonus / CAST_ENERGY
}

export function castsPerCatch(f: Fish, spot: SpotId, rod: RodId, night = false, pesca = 10): number | undefined {
  const share = pool(spot, rod, night, pesca).find(([g]) => g.id === f.id)?.[1] ?? 0
  return share ? 1 / (share * landRate(f, rod)) : undefined
}

/** Better of day and night at a spot. */
export function best(spot: SpotId, rod: RodId, pesca: number, bait: Bait = NO_BAIT): number {
  return Math.max(reisPerEnergy(spot, rod, false, pesca, bait), reisPerEnergy(spot, rod, true, pesca, bait))
}

/** Best spot open at a pesca level (any farm: a friend's or the public one counts), with day or night. */
export function bestSpot(rod: RodId, pesca: number, ctx: Ctx = CATALOGUE): [SpotId, boolean] {
  let found: [SpotId, boolean] | undefined
  let bestValue = -Infinity
  for (const s of SPOTS) {
    if (s.pesca > pesca) continue
    for (const night of [false, true]) {
      if (!pool(s.id, rod, night, pesca, NO_BAIT, ctx).length) continue
      const value = reisPerEnergy(s.id, rod, night, pesca, NO_BAIT, ctx)
      if (value > bestValue) {
        found = [s.id, night]
        bestValue = value
      }
    }
  }
  if (!found) throw new Error(`no spot bites with rod ${rod} at pesca ${pesca}`)
  return found
}

const pescaAt = (r: Rod): number => PESCA_AT_NIVEL[r.nivel]!
const farmAt = (nivel: number): number => FARM_REIS_PER_ENERGY[nivel]!

// --- Tables ---

function speciesTable(): string[] {
  const lines = [
    '| Peixe | Raridade | Onde (dia / noite) | Briga | Dificuldade | Vara mínima | Tamanho | Preço Comum | Pesca XP extra |',
    '|---|---|---|---|---|---|---|---|---|',
  ]
  for (const f of FISH) {
    const where = Object.entries(f.spots)
      .map(([s, [d, n]]) => {
        const gate = s === PUBLIC_SPOT && f.publicPesca > 1 ? ` (pesca ${f.publicPesca})` : ''
        return `${s} ${general(d)}/${general(n)}${gate}`
      })
      .join(', ')
    lines.push(
      `| ${f.name} | ${f.rarity} | ${where} | ${f.kind} | ${'★'.repeat(f.stars)} | ${f.rod} | ${f.size[0]}–` +
        `${f.size[1]} cm | ${f.price} | +${general(CATCH_BONUS_BY_STARS[f.stars]!)} |`,
    )
  }
  return lines
}

function qualityTable(): string[] {
  const lines = ['| Pesca | Isca | Comum | Bom | Ótimo | Perfeito | Preço médio |', '|---|---|---|---|---|---|---|']
  for (const pesca of [1, 5, 10]) {
    for (const bait of [NO_BAIT, baitOf('massa'), baitOf('isca-boa')]) {
      const odds = qualityOdds(sizeBonus(pesca, bait))
      lines.push(
        `| ${pesca} | ${bait.name} | ${odds.map((p) => percent(p)).join(' | ')} | ×${fixed(qualityFactor(pesca, bait), 2)} |`,
      )
    }
  }
  return lines
}

function spotMatrix(): string[] {
  const lines = [
    `| Lugar (pesca) | ${RODS.map((r) => `${r.name} (Nível ${r.nivel})`).join(' | ')} |`,
    `|---|${'---|'.repeat(RODS.length)}`,
  ]
  for (const s of SPOTS) {
    const cells = RODS.map(
      (r) =>
        `${fixed(reisPerEnergy(s.id, r.id, false, pescaAt(r)), 0)} / ` +
        `${fixed(reisPerEnergy(s.id, r.id, true, pescaAt(r)), 0)}`,
    )
    lines.push(`| ${s.name} (${s.pesca}) | ${cells.join(' | ')} |`)
  }
  lines.push(`| Lavoura no Nível da vara | ${RODS.map((r) => String(farmAt(r.nivel))).join(' | ')} |`)
  return lines
}

function ruleTable(): string[] {
  const lines = [
    '| Vara | Nível | Pesca | Melhor lugar aberto | Réis por energia | % da lavoura no nível | Pesca XP por energia |',
    '|---|---|---|---|---|---|---|',
  ]
  for (const r of RODS) {
    const pesca = pescaAt(r)
    const [spot, night] = bestSpot(r.id, pesca)
    const value = reisPerEnergy(spot, r.id, night, pesca)
    lines.push(
      `| ${r.name} | ${r.nivel} | ${pesca} | ${spotOf(spot).name}${night ? ' (noite)' : ''} | ${fixed(value, 1)} | ` +
        `${percent(value / farmAt(r.nivel))} | ${fixed(xpPerEnergy(spot, r.id, night, pesca), 2)} |`,
    )
  }
  return lines
}

/** The home spot whose group a fish belongs to at the public river (its pesca gate names the spot). */
const homeSpotOf = (f: Fish): Spot => SPOTS.find((s) => s.pesca === f.publicPesca && s.id !== PUBLIC_SPOT)!

function homeVsPublic(): string[] {
  const lines = ['| Peixe | Pesqueiro de casa: 1 em N lances | Rio da estrada: 1 em N lances |', '|---|---|---|']
  for (const f of FISH) {
    if (f.publicPesca === 1 || !f.spots[PUBLIC_SPOT]) continue
    const home = Object.keys(f.spots).find((s) => s !== PUBLIC_SPOT) as SpotId
    lines.push(
      `| ${f.name} | ${spotOf(home).name}: ${fixed(castsPerCatch(f, home, f.rod)!, 0)} | ` +
        `${fixed(castsPerCatch(f, PUBLIC_SPOT, f.rod)!, 0)} |`,
    )
  }
  return lines
}

function baitTable(): string[] {
  const lines = [
    `| Isca | ${RODS.map((r) => `${r.name}: melhor lugar`).join(' | ')} |`,
    `|---|${'---|'.repeat(RODS.length)}`,
  ]
  for (const b of BAITS) {
    const cells = RODS.map((r) => {
      const pesca = pescaAt(r)
      const [spot] = bestSpot(r.id, pesca)
      const base = best(spot, r.id, pesca)
      const withBait = best(spot, r.id, pesca, b)
      const change = withBait / base - 1
      return `${fixed(withBait, 0)} (${change >= 0 ? '+' : ''}${percent(change)})`
    })
    lines.push(`| ${b.name}${b.price ? ` (${b.price} réis)` : ''} | ${cells.join(' | ')} |`)
  }
  return lines
}

/** How rare each prize fish is, and what it is worth in energy of farming at its rod's level. */
function prizes(): string[] {
  const lines = [
    '| Peixe | Lugar, vara | 1 em N lances | Preço Comum | Energia de lavoura | Dias de renda (DAY) |',
    '|---|---|---|---|---|---|',
  ]
  for (const f of FISH) {
    if (f.stars < 3) continue
    const nivel = rodOf(f.rod).nivel
    const homes = (Object.entries(f.spots) as [SpotId, readonly [number, number]][]).filter(([s]) => s !== PUBLIC_SPOT)
    const [spot] = homes.reduce((a, b) => (b[1][0] + b[1][1] > a[1][0] + a[1][1] ? b : a))
    const n = castsPerCatch(f, spot, f.rod) ?? castsPerCatch(f, spot, f.rod, true)!
    lines.push(
      `| ${f.name} | ${spot}, ${f.rod} | ${fixed(n, 0)} | ${f.price} | ${fixed(f.price / farmAt(nivel), 1)} | ` +
        `${fixed(f.price / CASUAL_DAY[nivel]!, 2)} |`,
    )
  }
  return lines
}

function seasonsTable(): string[] {
  const lines = ['| Peixe | Piracema (1/nov–28/fev) | Concurso da semana |', '|---|---|---|']
  const contest = new Set(contestSpecies().map((f) => f.id))
  for (const f of FISH) {
    const closed = PIRACEMA_FISH.has(f.id) ? 'soltar' : EXOTIC_FISH.has(f.id) ? 'pode levar (de fora)' : 'pode levar'
    lines.push(`| ${f.name} | ${closed} | ${contest.has(f.id) ? 'sim' : '—'} |`)
  }
  return lines
}

export function tables(): string[] {
  const parts = [speciesTable, qualityTable, spotMatrix, ruleTable, homeVsPublic, baitTable, prizes, seasonsTable]
  return parts.flatMap((table) => [...table(), ''])
}

// --- Check ---

export function check(): string[] {
  const errors: string[] = []
  const [minShare, maxShare] = FARM_SHARE
  let prev = 0
  for (const r of RODS) {
    const pesca = pescaAt(r)
    const [spot, night] = bestSpot(r.id, pesca)
    const value = reisPerEnergy(spot, r.id, night, pesca)
    const share = value / farmAt(r.nivel)
    if (r.nivel > 1 && !(minShare <= share && share <= maxShare))
      errors.push(`${r.name}: best open spot pays ${percent(share)} of farming (want 15-35 %)`)
    if (value <= prev) errors.push(`${r.name}: does not raise the best spot's value`)
    prev = value
    const xp = xpPerEnergy(spot, r.id, night, pesca)
    if (xp > PESCA_XP_MAX)
      errors.push(`${r.name}: pesca XP ${fixed(xp, 2)}/energy is over ${PESCA_XP_MAX} (re-run levels.md's sim)`)
  }

  // Public river: worth going to, but a home spot of the same group pays more and filters the pool.
  const aco = rodOf('aco')
  const publicShare = best(PUBLIC_SPOT, aco.id, pescaAt(aco)) / farmAt(aco.nivel)
  if (!(PUBLIC_SHARE[0] <= publicShare && publicShare <= PUBLIC_SHARE[1]))
    errors.push(`public river with ${aco.name} pays ${percent(publicShare)} of farming (want 15-22 %)`)
  for (const r of RODS.slice(rank('aco'))) {
    if (best(PUBLIC_SPOT, r.id, 10) >= best('lagoa', r.id, 10))
      errors.push(`public river pays as much as the lagoa with the ${r.name}`)
  }
  for (const f of FISH) {
    if (f.publicPesca === 1 || !f.spots[PUBLIC_SPOT]) continue
    const home = homeSpotOf(f).id
    const atHome = castsPerCatch(f, home, f.rod)!
    const atPublic = castsPerCatch(f, PUBLIC_SPOT, f.rod)!
    if (atHome * HOME_FILTER > atPublic)
      errors.push(`${f.name}: bites under ${HOME_FILTER}x as often at the ${home} as at the public river`)
  }

  // Harder pays more.
  for (const f of FISH) {
    const harder = FISH.filter((g) => g.stars > f.stars && rank(g.rod) >= rank(f.rod))
    if (harder.some((g) => g.price <= f.price)) errors.push(`${f.name}: a harder fish pays less or the same`)
  }

  // Bought bait loses money with the iron rod and pays with the best rod.
  const boa = baitOf('isca-boa')
  for (const [rod, shouldPay] of [
    ['ferro', false],
    ['temperado', true],
  ] as const) {
    const pesca = pescaAt(rodOf(rod))
    const [spot] = bestSpot(rod, pesca)
    const pays = best(spot, rod, pesca, boa) > best(spot, rod, pesca)
    if (pays !== shouldPay) errors.push(`isca boa ${shouldPay ? 'does not pay' : 'pays'} with the ${rodOf(rod).name}`)
  }
  // Farm-made bait never adds more than a third.
  for (const b of BAITS.filter((bait) => !bait.price)) {
    for (const r of RODS) {
      const pesca = pescaAt(r)
      const [spot] = bestSpot(r.id, pesca)
      if (best(spot, r.id, pesca, b) > best(spot, r.id, pesca) * FARM_BAIT_MAX_GAIN)
        errors.push(`${b.name} adds over a third at the best spot with the ${r.name}`)
    }
  }

  // Piracema and contest sets name real fish; fish from elsewhere are never closed.
  const ids = new Set(FISH.map((f) => f.id))
  for (const [name, group] of [
    ['piracema', PIRACEMA_FISH],
    ['exotic', EXOTIC_FISH],
  ] as const) {
    const unknown = [...group].filter((id) => !ids.has(id))
    if (unknown.length) errors.push(`${name} names unknown fish: ${unknown.join(', ')}`)
  }
  if ([...PIRACEMA_FISH].some((id) => EXOTIC_FISH.has(id)))
    errors.push('a fish from elsewhere is closed in the piracema')
  // In the piracema released fish sell for nothing, yet fishing still pays the rule's floor.
  const piracema: Ctx = { fish: FISH.map((f) => (PIRACEMA_FISH.has(f.id) ? { ...f, price: 0 } : f)) }
  for (const r of RODS.slice(1)) {
    const pesca = pescaAt(r)
    const [spot, night] = bestSpot(r.id, pesca, piracema)
    const share = reisPerEnergy(spot, r.id, night, pesca, NO_BAIT, piracema) / farmAt(r.nivel)
    if (share < minShare) errors.push(`piracema: ${r.name} pays ${percent(share)} of farming (floor 15 %)`)
  }
  if (contestSpecies().some((f) => f.rarity === 'lendário'))
    errors.push('the contest can draw a fish only the boat reaches')

  // Quality odds with no bonus are the crops' base odds.
  const base = qualityOdds(0, 0).map((p) => Math.round(p * 100))
  if (base.join() !== '60,25,12,3') errors.push(`base quality odds ${base.join('/')} are not 60/25/12/3`)
  return errors
}

if (isMain(import.meta.url)) {
  if (scriptArgs().includes('--check')) reportCheck(check(), 'ok')
  else console.log(tables().join('\n'))
}
