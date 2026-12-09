/**
 * Fish of farm-friends-2: species, spots, rods, quality by size, baits and XP (docs/design/fishing-balance.md, decided
 * by Lucas 2026-12-06/07). The game's rules (`fishing.ts`, `rhythm.ts`) and the balance tool
 * (tools/fish/fish-catalogue.ts, which prints the doc's tables and checks the balance) read the same data.
 */

/** Energy one cast costs (economy rules, PR 8). Losing the fish costs nothing more. */
export const CAST_ENERGY = 2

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
export const rodOf = (id: RodId): Rod => RODS.find((r) => r.id === id)!
export const rodRank = (id: RodId): number => RODS.findIndex((r) => r.id === id)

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
export const spotOf = (id: SpotId): Spot => SPOTS.find((s) => s.id === id)!
/** Fish of a home spot's group bite at the public river from that spot's pesca level (corredeira 3, lagoa 5). */
export const PUBLIC_SPOT: SpotId = 'estrada'

/** The fight kinds: each is a rhythm pattern (fishing-balance.md "Minigame"; nibble and strike decided 2026-12-09). */
export const FIGHT_KIND = {
  calm: 'calm',
  deep: 'deep',
  nibble: 'nibble',
  strike: 'strike',
  jump: 'jump',
  vanish: 'vanish',
  heavy: 'heavy',
} as const
export type FightKind = (typeof FIGHT_KIND)[keyof typeof FIGHT_KIND]

/** Weight of a fish at each spot where it bites: [by day, by night]. */
type SpotWeights = Readonly<Partial<Record<SpotId, readonly [day: number, night: number]>>>

export interface Fish {
  id: string
  name: string
  /** Minigame fight: calm, deep, jump, vanish, heavy (prototype), nibble (quick steps), strike (sudden dash). */
  kind: FightKind
  stars: number // difficulty 1-5
  fight: FishFight
  rod: RodId // weakest rod that can land it
  size: readonly [min: number, max: number] // cm: quality follows where the fish falls in it
  price: number // réis at quality Comum
  spots: SpotWeights
  rarity: string // as the player sees it
  publicPesca: number // pesca level from which it bites at the public river
}
/**
 * The fish's rhythm in the fight (minigame C): seconds a ring takes to close at the base tempo, and how many perfect
 * taps fill the hook bar from its start. First guess from the prototype; tuned in play tests.
 */
export interface FishFight {
  beatS: number
  hits: number
}

export const FISH: readonly Fish[] = [
  {
    id: 'lambari',
    name: 'Lambari',
    kind: 'calm',
    stars: 1,
    fight: { beatS: 1.15, hits: 4 },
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
    fight: { beatS: 1.15, hits: 4 },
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
    fight: { beatS: 1.1, hits: 4 },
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
    fight: { beatS: 1.1, hits: 5 },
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
    fight: { beatS: 1.05, hits: 5 },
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
    fight: { beatS: 1.05, hits: 5 },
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
    fight: { beatS: 1.1, hits: 5 },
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
    fight: { beatS: 1, hits: 5 },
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
    fight: { beatS: 0.95, hits: 6 },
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
    fight: { beatS: 0.9, hits: 6 },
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
    fight: { beatS: 1, hits: 6 },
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
    fight: { beatS: 0.9, hits: 6 },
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
    fight: { beatS: 1, hits: 6 },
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
    fight: { beatS: 0.9, hits: 7 },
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
export const baitOf = (id: string): Bait => BAITS.find((b) => b.id === id)!
export const NO_BAIT = baitOf('minhoca')

// --- Piracema (real closed season, 1 Nov - 28 Feb) ---
// Native migratory fish still bite but go back to the water: a released fish gives XP, counts in the album and for
// records, and cannot be sold. Fish from elsewhere (tilápia, tucunaré) can be kept, as under the real law. The start
// follows the weather sim's first heavy rain after 1 November.
export const PIRACEMA_START = [11, 1] as const // [month, day], earliest
export const PIRACEMA_END = [2, 28] as const
export const PIRACEMA_FISH: ReadonlySet<string> = new Set(['piau', 'dourado', 'pacu', 'pintado', 'cascudo', 'mandi'])
export const EXOTIC_FISH: ReadonlySet<string> = new Set(['tilapia', 'tucunare'])

// --- XP (levels.md) ---
export const PESCA_XP_PER_ENERGY = 0.35
export const CATCH_BONUS_BY_STARS: Readonly<Record<number, number>> = { 1: 0, 2: 0.1, 3: 0.3, 4: 0.5, 5: 0.8 }
/** levels.md's economy sim still passes with pesca at 0.50 XP per energy, so the average must stay under it. */
export const PESCA_XP_MAX = 0.5
export const FIRST_CATCH_BONUS = 10 // pesca XP the first time a species is caught (fisher's album)

/** A landed fish's bag item: the species id with the icons' prefix (art/icons/peixe-<id>.json). */
export const FISH_ITEM_PREFIX = 'peixe-'
export const fishItemId = (fish: Fish): string => `${FISH_ITEM_PREFIX}${fish.id}`

const fishById = new Map<string, Fish>(FISH.map((f) => [f.id, f]))
export function fishOf(id: string): Fish | undefined {
  return fishById.get(id)
}
