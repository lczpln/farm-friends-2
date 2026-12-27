/**
 * Fish of farm-friends-2: species, spots, rods, quality by care, baits and XP (docs/design/fishing-balance.md, decided
 * by Lucas 2026-12-06/07). The game's rules (`fishing.ts`, `rhythm.ts`) and the balance tool
 * (tools/fish/fish-catalogue.ts, which prints the doc's tables and checks the balance) read the same data.
 */

/** Energy one cast costs (economy rules, PR 8). Losing the fish costs nothing more. */
export const CAST_ENERGY = 2

export type RodId = 'bambu' | 'bronze' | 'prata' | 'ouro'
export interface Rod {
  id: RodId
  name: string
  nivel: number // farm level that sells it (bamboo: the starting rod, free)
  afterBeta?: boolean
  ring: number // ring width factor: divides the escapes
}
export const RODS: readonly Rod[] = [
  { id: 'bambu', name: 'Vara de bambu', nivel: 1, ring: 1.0 },
  { id: 'bronze', name: 'Vara de cobre', nivel: 12, ring: 1.15 },
  { id: 'prata', name: 'Vara de prata', nivel: 24, ring: 1.3 },
  { id: 'ouro', name: 'Vara de ouro', nivel: 30, afterBeta: true, ring: 1.45 },
]
export const rodOf = (id: RodId): Rod => RODS.find((r) => r.id === id)!
export const rodRank = (id: RodId): number => RODS.findIndex((r) => r.id === id)

export type SpotId = 'rio' | 'estrada' | 'barco'
export interface Spot {
  id: SpotId
  name: string
  level: number // Nível that opens it (#404: no pesca craft)
  byLetter?: boolean
  /** Not in the game yet: the wiki leaves it out. */
  afterBeta?: boolean
  where: string
}
export const SPOTS: readonly Spot[] = [
  { id: 'rio', name: 'Rio do quintal', level: 1, where: 'rio farms only, from day 1' },
  {
    id: 'estrada',
    name: 'Rio da estrada',
    byLetter: true,
    level: 18,
    where: 'public, on the map outside the farm; everyone after the bridge repair (Nível 18)',
  },
  {
    id: 'barco',
    name: 'Barco da Ana',
    byLetter: true,
    afterBeta: true,
    level: 30,
    where: "village dock, everyone; group boat 2-4 players; Ana's letter",
  },
]
export const spotOf = (id: SpotId): Spot => SPOTS.find((s) => s.id === id)!
/** The public river (Rio da estrada): opens every species, subject to weather and time. */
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
  article: 'um' | 'uma'
  refLevel: number
  difficulty: number
  fight: FishFight
  rod: RodId // bite and fight group, not a requirement
  size: readonly [min: number, max: number] // cm: quality determines the size band
  price: number // réis at quality Comum
  /** Rain at casting time (including storms). The future boat has its own unrestricted table. */
  rain: boolean
  spots: SpotWeights
  rarity: string // as the player sees it
}
/**
 * The fish's rhythm in the fight (minigame C): seconds a ring takes to close at the base tempo, and how many perfect
 * taps fill the hook bar from its start. First guess from the prototype; tuned in play tests.
 */
export interface FishFight {
  beatS: number
  hits: number
}

// Each river has four pools. Within the required weather a zero weight excludes that time of day.
export const FISH: readonly Fish[] = [
  {
    id: 'lambari',
    name: 'Lambari',
    article: 'um',
    kind: 'calm',
    difficulty: 1,
    fight: { beatS: 1.15, hits: 4 },
    rod: 'bambu',
    refLevel: rodOf('bambu').nivel,
    size: [8, 15],
    price: 6,
    rain: false,
    spots: { rio: [15.8613, 0], estrada: [10.3696, 0] },
    rarity: 'comum',
  },
  {
    id: 'canivete',
    name: 'Canivete',
    article: 'um',
    kind: 'calm',
    difficulty: 1,
    fight: { beatS: 1.15, hits: 4 },
    rod: 'bambu',
    refLevel: rodOf('bambu').nivel,
    size: [8, 16],
    price: 7,
    rain: true,
    spots: { rio: [40, 0], estrada: [29.0823, 0] },
    rarity: 'comum',
  },
  {
    id: 'tilapia',
    name: 'Tilápia',
    article: 'uma',
    kind: 'calm',
    difficulty: 1,
    fight: { beatS: 1.15, hits: 4 },
    rod: 'bambu',
    refLevel: rodOf('bambu').nivel,
    size: [20, 35],
    price: 11,
    rain: false,
    spots: { rio: [29.6273, 0], estrada: [45.6018, 0] },
    rarity: 'comum',
  },
  {
    id: 'cara',
    name: 'Cará',
    article: 'um',
    kind: 'nibble',
    difficulty: 1,
    fight: { beatS: 1.1, hits: 4 },
    rod: 'bambu',
    refLevel: rodOf('bambu').nivel,
    size: [10, 20],
    price: 10,
    rain: false,
    spots: { rio: [0, 10.921], estrada: [0, 15.1724] },
    rarity: 'comum',
  },
  {
    id: 'piau',
    name: 'Piau',
    article: 'um',
    kind: 'nibble',
    difficulty: 2,
    fight: { beatS: 1.1, hits: 5 },
    rod: 'bambu',
    refLevel: rodOf('bambu').nivel,
    size: [20, 40],
    price: 14,
    rain: true,
    spots: { rio: [0, 37.5923], estrada: [0, 34.6587], barco: [25, 15] },
    rarity: 'comum',
  },
  {
    id: 'curimba',
    name: 'Curimba',
    article: 'uma',
    kind: 'nibble',
    difficulty: 2,
    fight: { beatS: 1.1, hits: 5 },
    rod: 'bambu',
    refLevel: rodOf('bambu').nivel,
    size: [30, 60],
    price: 14,
    rain: true,
    spots: { rio: [24.1246, 0], estrada: [35.3212, 0] },
    rarity: 'comum',
  },
  {
    id: 'cascudo',
    name: 'Cascudo',
    article: 'um',
    kind: 'deep',
    difficulty: 2,
    fight: { beatS: 1.05, hits: 5 },
    rod: 'bambu',
    refLevel: rodOf('bambu').nivel,
    size: [15, 30],
    price: 16,
    rain: false,
    spots: { estrada: [0, 13.4064] },
    rarity: 'comum',
  },
  {
    id: 'bagre',
    name: 'Bagre',
    article: 'um',
    kind: 'deep',
    difficulty: 2,
    fight: { beatS: 1.05, hits: 5 },
    rod: 'bambu',
    refLevel: rodOf('bambu').nivel,
    size: [30, 60],
    price: 18,
    rain: true,
    spots: { rio: [0, 31.8679], estrada: [0, 18.3862], barco: [0, 30] },
    rarity: 'comum',
  },
  {
    id: 'mandi',
    name: 'Mandi',
    article: 'um',
    kind: 'nibble',
    difficulty: 2,
    fight: { beatS: 1.1, hits: 5 },
    rod: 'bambu',
    refLevel: rodOf('bambu').nivel,
    size: [15, 30],
    price: 17,
    rain: false,
    spots: { rio: [0, 25], estrada: [0, 13.2153] },
    rarity: 'comum',
  },
  {
    id: 'jeju',
    name: 'Jeju',
    article: 'um',
    kind: 'deep',
    difficulty: 2,
    fight: { beatS: 1.05, hits: 5 },
    rod: 'bambu',
    refLevel: rodOf('bambu').nivel,
    size: [15, 30],
    price: 15,
    rain: true,
    spots: { estrada: [0, 17.5] },
    rarity: 'comum',
  },
  {
    id: 'sarapo',
    name: 'Sarapó',
    article: 'um',
    kind: 'deep',
    difficulty: 2,
    fight: { beatS: 1.05, hits: 5 },
    rod: 'bambu',
    refLevel: rodOf('bambu').nivel,
    size: [20, 45],
    price: 16,
    rain: false,
    spots: { estrada: [0, 17.2826] },
    rarity: 'comum',
  },
  {
    id: 'traira',
    name: 'Traíra',
    article: 'uma',
    kind: 'strike',
    difficulty: 3,
    fight: { beatS: 1.0, hits: 5 },
    rod: 'bronze',
    refLevel: rodOf('bronze').nivel,
    size: [30, 60],
    price: 65,
    rain: false,
    spots: { rio: [30.0236, 18.769], estrada: [23.5432, 21.286] },
    rarity: 'incomum',
  },
  {
    id: 'dourado',
    name: 'Dourado',
    article: 'um',
    kind: 'jump',
    difficulty: 4,
    fight: { beatS: 0.95, hits: 6 },
    rod: 'bronze',
    refLevel: rodOf('bronze').nivel,
    size: [50, 100],
    price: 175,
    rain: true,
    spots: { rio: [10.3933, 7.6562], estrada: [4.6922, 3.5942], barco: [4, 2] },
    rarity: 'raro',
  },
  {
    id: 'piabanha',
    name: 'Piabanha',
    article: 'uma',
    kind: 'jump',
    difficulty: 3,
    fight: { beatS: 0.95, hits: 5 },
    rod: 'bronze',
    refLevel: rodOf('bronze').nivel,
    size: [30, 60],
    price: 90,
    rain: true,
    spots: { estrada: [6.1801, 0] },
    rarity: 'incomum',
  },
  {
    id: 'piranha',
    name: 'Piranha',
    article: 'uma',
    kind: 'strike',
    difficulty: 3,
    fight: { beatS: 1.0, hits: 5 },
    rod: 'bronze',
    refLevel: rodOf('bronze').nivel,
    size: [15, 35],
    price: 70,
    rain: false,
    spots: { estrada: [3.2056, 0] },
    rarity: 'incomum',
  },
  {
    id: 'pacu',
    name: 'Pacu',
    article: 'um',
    kind: 'heavy',
    difficulty: 3,
    fight: { beatS: 0.9, hits: 6 },
    rod: 'prata',
    refLevel: rodOf('prata').nivel,
    size: [30, 60],
    price: 1800,
    rain: false,
    spots: { rio: [1.6302, 2.3712], estrada: [0.8246, 1.5218] },
    rarity: 'raro',
  },
  {
    id: 'pintado',
    name: 'Pintado',
    article: 'um',
    kind: 'heavy',
    difficulty: 4,
    fight: { beatS: 0.9, hits: 6 },
    rod: 'prata',
    refLevel: rodOf('prata').nivel,
    size: [80, 150],
    price: 2000,
    rain: true,
    spots: { rio: [4.032, 3.7163], estrada: [1.4307, 1.2388] },
    rarity: 'raro',
  },
  {
    id: 'tucunare',
    name: 'Tucunaré',
    article: 'um',
    kind: 'strike',
    difficulty: 4,
    fight: { beatS: 1.0, hits: 6 },
    rod: 'prata',
    refLevel: rodOf('prata').nivel,
    size: [30, 70],
    price: 4300,
    rain: false,
    spots: { estrada: [0.8551, 0] },
    rarity: 'raro',
  },
  {
    id: 'truta',
    name: 'Truta',
    article: 'uma',
    kind: 'jump',
    difficulty: 4,
    fight: { beatS: 0.95, hits: 6 },
    rod: 'prata',
    refLevel: rodOf('prata').nivel,
    size: [25, 50],
    price: 500,
    rain: true,
    spots: { estrada: [16.4101, 0] },
    rarity: 'raro',
  },
  {
    id: 'matrinxa',
    name: 'Matrinxã',
    article: 'uma',
    kind: 'jump',
    difficulty: 4,
    fight: { beatS: 0.95, hits: 6 },
    rod: 'prata',
    refLevel: rodOf('prata').nivel,
    size: [35, 65],
    price: 1900,
    rain: false,
    spots: { rio: [5.5429, 2.4932], estrada: [2.95, 2.9694] },
    rarity: 'raro',
  },
  {
    id: 'piracanjuba',
    name: 'Piracanjuba',
    article: 'uma',
    kind: 'heavy',
    difficulty: 4,
    fight: { beatS: 0.9, hits: 6 },
    rod: 'prata',
    refLevel: rodOf('prata').nivel,
    size: [40, 70],
    price: 560,
    rain: true,
    spots: { estrada: [0, 11] },
    rarity: 'raro',
  },
  {
    id: 'jau',
    name: 'Jaú',
    article: 'um',
    refLevel: rodOf('prata').nivel,
    kind: 'heavy',
    difficulty: 5,
    fight: { beatS: 0.9, hits: 7 },
    rod: 'prata',
    size: [100, 190],
    price: 4600,
    rain: true,
    spots: { rio: [1.1821, 1.3559], estrada: [0.5091, 0.2882] },
    rarity: 'muito raro',
  },
  {
    id: 'arraia',
    name: 'Arraia',
    article: 'uma',
    refLevel: rodOf('prata').nivel,
    kind: 'vanish',
    difficulty: 5,
    fight: { beatS: 1, hits: 6 },
    rod: 'prata',
    size: [50, 100],
    price: 6200,
    rain: false,
    spots: { barco: [0.6, 1] },
    rarity: 'muito raro',
  },
  {
    id: 'pirarucu',
    name: 'Pirarucu',
    article: 'um',
    refLevel: rodOf('ouro').nivel,
    kind: 'heavy',
    difficulty: 5,
    fight: { beatS: 0.9, hits: 7 },
    rod: 'ouro',
    size: [150, 300],
    price: 88000,
    rain: false,
    spots: { barco: [0.08, 0.08] },
    rarity: 'lendário',
  },
]
// Relative bite weights by held rod and fish group. The boat and gold rod remain post-beta.
export const ROD_GROUP_WEIGHT: Readonly<Record<RodId, Readonly<Record<RodId, number>>>> = {
  bambu: { bambu: 1, bronze: 0.15, prata: 0.03, ouro: 0.03 },
  bronze: { bambu: 0.8, bronze: 1, prata: 0.12, ouro: 0.12 },
  prata: { bambu: 0.64, bronze: 0.8, prata: 1, ouro: 1 },
  ouro: { bambu: 0.64, bronze: 0.8, prata: 1, ouro: 2 },
}

export const SIZE_BANDS = [0, 0.6, 0.85, 0.97, 1] as const

export interface Bait {
  id: string
  name: string
  nivel?: number // Only baits with an opening level get a badge (#328).
  source: string
  attracts: Readonly<Record<string, number>> // {fish: weight factor}
  price: number // réis per fish landed (bait is spent only on a landed fish); 0 = made on the farm
}
export const NO_BAIT: Bait = { id: 'sem-isca', name: 'Sem isca', source: 'none', attracts: {}, price: 0 }
export const BAITS: readonly Bait[] = [
  { id: 'minhoca', name: 'Minhoca', nivel: 1, source: 'Ana', attracts: {}, price: 1 },
  {
    id: 'massa',
    name: 'Massa de fubá',
    nivel: 5,
    source: 'Ana',
    attracts: { tilapia: 1.5, piau: 1.5, curimba: 1.5, pacu: 1.5 },
    price: 2,
  },
  { id: 'isca-viva', name: 'Isca viva', nivel: 10, source: 'Ana', attracts: { traira: 2, dourado: 2 }, price: 3 },
  {
    id: 'isca-boa',
    name: 'Isca boa',
    nivel: 18,
    source: 'Ana',
    attracts: { matrinxa: 1.5, pacu: 1.5, tucunare: 1.5, traira: 1.5, dourado: 1.5 },
    price: 25,
  },
  { id: 'isca-tucunare', name: 'Isca de tucunaré', nivel: 18, source: 'Ana', attracts: { tucunare: 2.5 }, price: 40 },
  {
    id: 'fruta',
    name: 'Isca de fruta',
    source: 'any fruit',
    attracts: { pacu: 1.6, piau: 1.5, curimba: 1.5 },
    price: 0,
  },
]
export const baitOf = (id: string): Bait => BAITS.find((b) => b.id === id)!
export const baitItemId = (bait: Bait) => (bait.id.startsWith('isca-') ? bait.id : 'isca-' + bait.id)
export const rodItemId = (rod: Rod) => (rod.id === 'bambu' ? 'ferramenta-vara' : 'ferramenta-vara-' + rod.id)

export interface FishingOffer {
  itemId: string
  name: string
  nivel: number
  price: number
  kind: 'rod' | 'bait'
}

const ROD_PRICE = { bambu: 0, bronze: 4000, prata: 30000 } as const
/** Bamboo appears as owned. Gold and fruit are not sold. */
export const FISHING_SHOP: readonly FishingOffer[] = [
  ...RODS.flatMap((rod): FishingOffer[] =>
    rod.id === 'ouro'
      ? []
      : [{ itemId: rodItemId(rod), name: rod.name, nivel: rod.nivel, price: ROD_PRICE[rod.id], kind: 'rod' }],
  ),
  ...BAITS.flatMap((bait): FishingOffer[] =>
    bait.nivel === undefined
      ? []
      : [{ itemId: baitItemId(bait), name: bait.name, nivel: bait.nivel, price: bait.price, kind: 'bait' }],
  ),
]
export const isRodItem = (id: string) => RODS.some((rod) => rodItemId(rod) === id)
export const isBaitItem = (id: string) => FISHING_SHOP.some((offer) => offer.kind === 'bait' && offer.itemId === id)

// --- Piracema (real closed season, 1 Nov - 28 Feb) ---
// Native migratory fish still bite but go back to the water: a released fish gives XP, counts in the album and for
// records, and cannot be sold. Fish from elsewhere (tilápia, tucunaré) can be kept, as under the real law. The start
// follows the weather sim's first heavy rain after 1 November.
export const PIRACEMA_START = [11, 1] as const // [month, day], earliest
export const PIRACEMA_END = [2, 28] as const
export const PIRACEMA_FISH: ReadonlySet<string> = new Set([
  'piau',
  'dourado',
  'pacu',
  'pintado',
  'cascudo',
  'mandi',
  'piabanha',
  'piracanjuba',
])
export const EXOTIC_FISH: ReadonlySet<string> = new Set(['tilapia', 'tucunare', 'truta'])

// --- XP (#404: all of it goes to the Nível, as side work) ---
/** A landed fish adds this share of its cast's side XP on top, by difficulty. */
export const CATCH_BONUS_BY_DIFFICULTY: Readonly<Record<number, number>> = { 1: 0, 2: 0.1, 3: 0.3, 4: 0.5, 5: 0.8 }
/** The first of a species in the fisher's album gives the side XP of this much energy, once. */
export const FIRST_CATCH_ENERGY = 10

/** A landed fish's bag item: the species id with the icons' prefix (art/icons/peixe-<id>.json). */
export const FISH_ITEM_PREFIX = 'peixe-'
export const fishItemId = (fish: Fish): string => `${FISH_ITEM_PREFIX}${fish.id}`

const fishById = new Map<string, Fish>(FISH.map((f) => [f.id, f]))
export function fishOf(id: string): Fish | undefined {
  return fishById.get(id)
}
