/**
 * Fish of farm-friends-2: species, spots, rods, prices and XP (proposal, docs/design/fishing-balance.md).
 *
 * pnpm tsx tools/fish/fish-catalogue.ts          prints the tables of the doc
 * pnpm tsx tools/fish/fish-catalogue.ts --check  asserts the balance rules below
 *
 * Rules the numbers follow:
 * - Fishing is a side income: with the best rod a player owns, the best spot pays 15-35 % of what farming pays per
 *   energy at the level that rod unlocks (farming = newest crop's profit per energy, crops-balance.md table). Early
 *   on (bamboo rod, level 1) it may pay more than the first crops: that is the river biome's advantage (design 3).
 * - Every new rod tier raises the best spot's value per energy (a reason to buy it) through the fish it opens.
 * - Rarer and harder fish pay more, so a rare catch feels like a prize.
 */
import { isMain, reportCheck, scriptArgs } from '../lib/cli'
import { fixed, general, percent } from '../lib/pyFormat'

// --- Fixed inputs from the other design docs ---
export const CAST_ENERGY = 2 // economy-rules ENERGY.cast (PR 8)
export const CATCH_RATE = 0.7 // economy-rules FISH_CATCH_RATE: share of bites landed by a fair player
/** Farming réis per energy of the newest crop at a level: profit / (plant 2 + waterings), crops-balance.md section 3. */
export const FARM_REIS_PER_ENERGY: ReadonlyMap<number, number> = new Map([
  [1, 3],
  [8, 28],
  [18, 307],
  [30, 1370],
])

// --- Rods (Lucas 2026-12-06: a bamboo rod to start, no level needed; the rest are PR 7's tool tiers) ---
export type RodId = 'bambu' | 'ferro' | 'aco' | 'temperado'
/** [id, name, farm level, ring width factor] */
export const RODS: readonly (readonly [id: RodId, name: string, level: number, ring: number])[] = [
  ['bambu', 'Vara de bambu', 1, 1.0],
  ['ferro', 'Vara de ferro', 8, 1.15],
  ['aco', 'Vara de aço', 18, 1.3],
  ['temperado', 'Vara de aço temperado', 30, 1.45],
]
const ROD_RANK = new Map(RODS.map(([id], i) => [id, i]))
const rank = (rod: RodId): number => ROD_RANK.get(rod)!

// --- Spots: opened by the fishing craft (pesca 1-10, levels.md) ---
export type SpotId = 'rio' | 'corredeira' | 'lagoa' | 'barco'
/** [id, name, pesca level, where] */
export const SPOTS: readonly (readonly [id: SpotId, name: string, pesca: number, where: string])[] = [
  ['rio', 'Rio (quintal do rio ou ponte)', 1, 'rio farms from day 1; everyone after the bridge repair'],
  ['corredeira', 'Corredeira', 3, 'serra streams'],
  ['lagoa', 'Lagoa', 5, 'mata lagoon'],
  ['barco', 'Barco do Seu Zeca', 7, 'group boat on the big river, 2-4 players'],
]

/** Weight of a fish at a spot, by day and by night. */
type SpotWeights = readonly (readonly [spot: SpotId, day: number, night: number])[]

export interface Fish {
  id: string
  name: string
  /** Minigame kind from the prototype: calm, deep, jump, vanish, heavy, nibble (short steps), strike (bursts). */
  kind: string
  stars: number // difficulty 1-5
  rod: RodId // rod needed
  size: readonly [min: number, max: number] // cm
  price: number // réis, quality ★
  spots: SpotWeights
  rarity: string // as the player sees it
}

const fish = (
  id: string,
  name: string,
  kind: string,
  stars: number,
  rod: RodId,
  size: readonly [number, number],
  price: number,
  spots: SpotWeights,
  rarity: string,
): Fish => ({ id, name, kind, stars, rod, size, price, spots, rarity })

export const FISH: readonly Fish[] = [
  fish(
    'lambari',
    'Lambari',
    'calm',
    1,
    'bambu',
    [8, 15],
    8,
    [
      ['rio', 40, 10],
      ['corredeira', 30, 20],
    ],
    'comum',
  ),
  fish(
    'tilapia',
    'Tilápia',
    'calm',
    1,
    'bambu',
    [20, 35],
    14,
    [
      ['rio', 30, 10],
      ['lagoa', 30, 15],
    ],
    'comum',
  ),
  fish(
    'cara',
    'Cará',
    'nibble',
    1,
    'bambu',
    [10, 20],
    12,
    [
      ['rio', 10, 5],
      ['lagoa', 30, 20],
    ],
    'comum',
  ),
  fish(
    'piau',
    'Piau',
    'nibble',
    2,
    'bambu',
    [20, 40],
    18,
    [
      ['rio', 20, 15],
      ['corredeira', 15, 10],
      ['barco', 25, 15],
    ],
    'comum',
  ),
  fish('cascudo', 'Cascudo', 'deep', 2, 'bambu', [15, 30], 20, [['corredeira', 35, 35]], 'comum'),
  fish(
    'bagre',
    'Bagre',
    'deep',
    2,
    'bambu',
    [30, 60],
    24,
    [
      ['rio', 0, 35],
      ['barco', 0, 30],
    ],
    'comum',
  ),
  fish('mandi', 'Mandi', 'nibble', 2, 'bambu', [15, 30], 22, [['rio', 0, 25]], 'comum'),
  fish(
    'traira',
    'Traíra',
    'strike',
    3,
    'ferro',
    [30, 60],
    40,
    [
      ['rio', 3, 12],
      ['lagoa', 15, 25],
    ],
    'incomum',
  ),
  fish(
    'dourado',
    'Dourado',
    'jump',
    4,
    'ferro',
    [50, 100],
    50,
    [
      ['rio', 2, 0],
      ['corredeira', 8, 3],
      ['barco', 8, 5],
    ],
    'raro',
  ),
  fish('pacu', 'Pacu', 'heavy', 3, 'aco', [30, 60], 260, [['lagoa', 6, 6]], 'raro'),
  fish('tucunare', 'Tucunaré', 'strike', 4, 'aco', [30, 70], 380, [['lagoa', 5, 2]], 'raro'),
  fish('pintado', 'Pintado', 'heavy', 4, 'aco', [80, 150], 650, [['barco', 8, 12]], 'raro'),
  fish('arraia', 'Arraia', 'vanish', 5, 'aco', [50, 100], 1100, [['barco', 3, 5]], 'muito raro'),
  fish('pirarucu', 'Pirarucu', 'heavy', 5, 'temperado', [150, 300], 9000, [['barco', 2, 2]], 'lendário'),
]
/** A better rod draws big fish (80 cm or more) more often: "peixe grande" of PR 7's rod tiers. */
export const BIG_FISH_CM = 80
export const BIG_FISH_FACTOR: Readonly<Record<RodId, number>> = { bambu: 1.0, ferro: 1.0, aco: 1.0, temperado: 2.0 }

/** Pesca XP: per energy as in levels.md (0.35) plus a bonus per catch by difficulty, so hard fish train the craft. */
export const PESCA_XP_PER_ENERGY = 0.35
export const CATCH_BONUS_BY_STARS: Readonly<Record<number, number>> = { 1: 0.0, 2: 0.1, 3: 0.3, 4: 0.5, 5: 0.8 }
/** levels.md's economy-sim --check still passes with pesca at 0.50 XP per energy (rio non-stop: pesca 10 on day 10,
 * its floor), so the average with catch bonuses must stay at or under it. */
export const PESCA_XP_MAX = 0.5
export const FIRST_CATCH_BONUS = 10 // pesca XP the first time a species is caught (fisher's album)
/** Bait (design 8: bait comes from the farm): multiplies weights of the fish it attracts. */
export const BAITS: readonly (readonly [
  id: string,
  name: string,
  source: string,
  factors: Readonly<Record<string, number>>,
])[] = [
  ['minhoca', 'Minhoca', 'found when tilling', {}],
  ['massa', 'Massa de fubá', 'fubá from the monjolo', { tilapia: 1.5, piau: 1.5, pacu: 1.5 }],
  ['fruta', 'Isca de fruta', 'any fruit', { pacu: 3.0, piau: 1.5 }],
  [
    'isca-boa',
    'Isca boa',
    'fair, 40 réis x rod tier',
    { traira: 1.5, dourado: 1.5, tucunare: 1.5, pintado: 1.5, arraia: 1.5, pirarucu: 1.5 },
  ],
]
/** The farming share a rod's best spot must pay (above level 1). */
export const FARM_SHARE_RANGE = [0.15, 0.35] as const

function farmReisPerEnergy(level: number): number {
  const value = FARM_REIS_PER_ENERGY.get(level)
  if (value === undefined) throw new Error(`no farming réis per energy at level ${level}`)
  return value
}

/** Fish that bite at a spot with a rod, as [fish, share]. */
export function pool(spot: SpotId, rod: RodId, night = false): [Fish, number][] {
  const weighted: [Fish, number][] = []
  for (const f of FISH) {
    const at = f.spots.find(([s]) => s === spot)
    if (!at || rank(f.rod) > rank(rod)) continue
    const bigFactor = f.size[1] >= BIG_FISH_CM ? BIG_FISH_FACTOR[rod] : 1
    weighted.push([f, (night ? at[2] : at[1]) * bigFactor])
  }
  const total = weighted.reduce((s, [, w]) => s + w, 0)
  return weighted.filter(([, w]) => w).map(([f, w]) => [f, w / total])
}

export function reisPerEnergy(spot: SpotId, rod: RodId, night = false): number {
  return (pool(spot, rod, night).reduce((s, [f, share]) => s + share * f.price, 0) * CATCH_RATE) / CAST_ENERGY
}

export function xpPerEnergy(spot: SpotId, rod: RodId, night = false): number {
  const bonus = pool(spot, rod, night).reduce((s, [f, share]) => s + share * CATCH_BONUS_BY_STARS[f.stars]!, 0)
  return PESCA_XP_PER_ENERGY + (bonus * CATCH_RATE) / CAST_ENERGY
}

/** The spot and time of day that pay most per energy with a rod. */
export function bestSpot(rod: RodId): [SpotId, boolean] {
  let best: [SpotId, boolean] | undefined
  let bestValue = -Infinity
  for (const [spot] of SPOTS) {
    for (const night of [false, true]) {
      if (!pool(spot, rod, night).length) continue
      const value = reisPerEnergy(spot, rod, night)
      if (value > bestValue) {
        best = [spot, night]
        bestValue = value
      }
    }
  }
  if (!best) throw new Error(`no spot bites with rod ${rod}`)
  return best
}

export function tables(): string[] {
  const lines = [
    '| Peixe | Raridade | Onde (dia / noite) | Briga | Dificuldade | Vara mínima | Tamanho | Preço ★ | Pesca XP extra |',
    '|---|---|---|---|---|---|---|---|---|',
  ]
  for (const f of FISH) {
    const where = f.spots.map(([s, d, n]) => `${s} ${d}/${n}`).join(', ')
    lines.push(
      `| ${f.name} | ${f.rarity} | ${where} | ${f.kind} | ${'★'.repeat(f.stars)} | ${f.rod} | ${f.size[0]}–${f.size[1]} cm ` +
        `| ${f.price} | +${general(CATCH_BONUS_BY_STARS[f.stars]!)} |`,
    )
  }
  lines.push(
    '',
    '| Vara | Nível | Melhor lugar | Réis por energia | % da lavoura no nível | Pesca XP por energia |',
    '|---|---|---|---|---|---|',
  )
  for (const [rid, name, lvl] of RODS) {
    const [spot, night] = bestSpot(rid)
    const r = reisPerEnergy(spot, rid, night)
    lines.push(
      `| ${name} | ${lvl} | ${spot}${night ? ' (noite)' : ''} | ${fixed(r, 1)} | ` +
        `${fixed((100 * r) / farmReisPerEnergy(lvl), 0)} % | ${fixed(xpPerEnergy(spot, rid, night), 2)} |`,
    )
  }
  lines.push('', ...spotMatrix())
  return lines
}

export function spotMatrix(): string[] {
  const lines = [
    `| Lugar (pesca) | ${RODS.map(([, name, level]) => `${name} (Nível ${level})`).join(' | ')} |`,
    `|---|${'---|'.repeat(RODS.length)}`,
  ]
  for (const [sid, name, lvl] of SPOTS) {
    const cells = RODS.map(
      ([rid]) => `${fixed(reisPerEnergy(sid, rid), 0)} / ${fixed(reisPerEnergy(sid, rid, true), 0)}`,
    )
    lines.push(`| ${name} (${lvl}) | ${cells.join(' | ')} |`)
  }
  lines.push(
    `| Lavoura no Nível da vara | ${RODS.map(([, , level]) => String(farmReisPerEnergy(level))).join(' | ')} |`,
  )
  return lines
}

export function check(): string[] {
  const errors: string[] = []
  const [minShare, maxShare] = FARM_SHARE_RANGE
  let prev = 0
  for (const [rid, name, lvl] of RODS) {
    const [spot, night] = bestSpot(rid)
    const r = reisPerEnergy(spot, rid, night)
    const share = r / farmReisPerEnergy(lvl)
    if (lvl > 1 && !(minShare <= share && share <= maxShare))
      errors.push(`${name}: best spot pays ${percent(share)} of farming (want 15-35 %)`)
    if (r <= prev) errors.push(`${name}: does not raise the best spot's value`)
    prev = r
    const xp = xpPerEnergy(spot, rid, night)
    if (xp > PESCA_XP_MAX)
      errors.push(`${name}: pesca XP ${fixed(xp, 2)}/energy is over ${PESCA_XP_MAX} (re-run levels.md's sim)`)
  }
  for (const f of FISH) {
    const harder = FISH.filter((g) => g.stars > f.stars && rank(g.rod) >= rank(f.rod))
    if (harder.some((g) => g.price <= f.price)) errors.push(`${f.name}: a harder fish pays less or the same`)
  }
  return errors
}

if (isMain(import.meta.url)) {
  if (scriptArgs().includes('--check')) reportCheck(check(), 'ok')
  else console.log(tables().join('\n'))
}
