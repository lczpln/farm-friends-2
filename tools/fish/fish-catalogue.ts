/**
 * Fish of farm-friends-2: species, spots, rods, quality, baits, prices and XP (docs/design/fishing-balance.md).
 *
 * pnpm tsx tools/fish/fish-catalogue.ts          prints the tables of the doc
 * pnpm tsx tools/fish/fish-catalogue.ts --check  asserts the balance rules below (also a Vitest test)
 *
 * Rules the numbers follow (decided by Lucas, 2026-12-06):
 * - Fishing is a side income: with the best rod a player owns, the best spot open at that rod's Nível (spots open by
 *   Nível since #404) pays 15-35 % of what farming pays per energy (farming = newest crop's profit per energy,
 *   crops-balance.md). Early on (bamboo rod, level 1) it may pay more than the first crops: the river farm's start.
 * - Every new rod tier raises the best spot's value per energy (a reason to buy it) through the fish it opens.
 * - Harder fish escape more often and pay more, so a rare catch feels like a prize.
 * - Size determines the base quality. A perfect catch raises it one step. Bait changes bites only.
 * - One Nível (#404): fishing XP is side work, and the garden gives at least GARDEN_XP_LEAD times its XP per energy.
 * - The public river (Rio da estrada) mixes the fish of the river, the corredeira and the lagoa, so a home spot's
 *   advantage is that it filters the pool: the public river pays less than the home spot of the same group.
 * - Compare the net income from targeted baits against no bait, including the post-beta boat.
 * - Piracema: native migratory fish are released (no sale), yet fishing still pays the rule's floor.
 */
import {
  BAITS,
  CAST_ENERGY,
  CATCH_BONUS_BY_STARS,
  EXOTIC_FISH,
  FISH,
  NO_BAIT,
  PERFECT_CATCH_STEPS,
  SIDE_XP_SHARE,
  PIRACEMA_FISH,
  PUBLIC_SPOT,
  QUALITY_CUTS,
  RODS,
  SPOTS,
  baitOf,
  bitePool,
  rodOf,
  rodRank as rank,
  sizeBonus,
  usesBait,
  spotOf,
  type Bait,
  type Fish,
  type RodId,
  type SpotId,
} from '@ff2/shared'
import { day } from '../crops/items-catalogue'
import { isMain, reportCheck, scriptArgs } from '../lib/cli'
import { fixed, general, percent } from '../lib/pyFormat'

// --- Fixed inputs from the other design docs ---
/** Farming réis per energy of the newest crop at a level: profit / (plant 2 + waterings), crops-balance.md 3. */
// energy-sim.ts --table: at 12 girassol (220 / 3), at 24 morango (1640 / 3). Gold is post-beta.
export const FARM_REIS_PER_ENERGY: Readonly<Record<number, number>> = { 1: 3, 12: 73, 24: 547, 30: 1370 }
/** Casual player's income per day at a Nível ("DAY", economy-balance.md; items catalogue's day interpolation). */
export const CASUAL_DAY: Readonly<Record<number, number>> = Object.fromEntries(
  RODS.map(({ nivel }) => [nivel, day(nivel)]),
)

// --- Landing: share of bites a fair player (40+, Normal) lands, by the fish's difficulty stars ---
export const LAND_RATE_BY_STARS: Readonly<Record<number, number>> = { 1: 0.95, 2: 0.9, 3: 0.8, 4: 0.65, 5: 0.5 }
/** Share of landed fish a fair player lands without the fish leaving the ring. */
export const PERFECT_SHARE = 0.3

// Rods, spots, species, baits, size cuts, piracema lists and XP numbers are the game's (@ff2/shared fishing/).
export { BAITS, CAST_ENERGY, FISH, NO_BAIT, RODS, SPOTS }

// --- Quality = size (the old game's 4 qualities and price multipliers, shared/constants/quality.ts) ---
export const QUALITIES = ['Comum', 'Bom', 'Ótimo', 'Perfeito'] as const
export const QUALITY_PRICE = [1.0, 1.25, 1.75, 2.5] as const

// --- Records and the weekly contest (Concurso da Ana) ---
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

// --- XP (#404: one Nível) ---
/**
 * The garden gives at least this many times fishing's Nível XP per energy, so it stays the heart: "about 2.5x" (#404);
 * the boat's hard fish with the gold rod sit at 2.38x.
 */
export const GARDEN_XP_LEAD = 2.35

// --- Targets the check asserts ---
export const FARM_SHARE = [0.15, 0.35] as const // best open spot vs farming, at the rod's Nível
// Public river with the vara de prata, Nível 24; 14.04 % once the pesca size bonus went (#404)
export const PUBLIC_SHARE = [0.14, 0.22] as const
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

export function qualityFactor(bait: Bait = NO_BAIT): number {
  return qualityOdds(sizeBonus(bait)).reduce((s, p, q) => s + p * QUALITY_PRICE[q]!, 0)
}

/** Share of this fish's bites landed with this rod: a wider ring divides the escapes. */
export function landRate(f: Fish, rod: RodId): number {
  return 1 - (1 - LAND_RATE_BY_STARS[f.stars]!) / rodOf(rod).ring
}

/** Fish that bite at a spot, as [fish, share of bites]. */
export function pool(
  spot: SpotId,
  rod: RodId,
  night = false,
  bait: Bait = NO_BAIT,
  ctx: Ctx = CATALOGUE,
): [Fish, number][] {
  return bitePool(spot, rod, night, bait, ctx.fish)
}

/** Average réis per energy: price x quality x landing, minus the bait spent on each landed fish. */
export function reisPerEnergy(
  spot: SpotId,
  rod: RodId,
  night = false,
  bait: Bait = NO_BAIT,
  ctx: Ctx = CATALOGUE,
): number {
  const q = qualityFactor(bait)
  const bites = pool(spot, rod, night, bait, ctx)
  const spent = usesBait(bait, bites) ? bait.price : 0
  const perCast = bites.reduce((s, [f, share]) => s + share * landRate(f, rod) * (f.price * q - spent), 0)
  return perCast / CAST_ENERGY
}

/**
 * Fishing's Nível XP per energy as a share of the garden's (the newest seed's XP per energy): each cast's side share,
 * plus each landed fish's difficulty bonus on its cast (#404). First catches are left out: once per species.
 */
export function xpShareOfGarden(spot: SpotId, rod: RodId, night = false): number {
  const bonus = pool(spot, rod, night).reduce(
    (s, [f, share]) => s + share * CATCH_BONUS_BY_STARS[f.stars]! * landRate(f, rod),
    0,
  )
  return SIDE_XP_SHARE * (1 + bonus)
}

export function castsPerCatch(f: Fish, spot: SpotId, rod: RodId, night = false): number | undefined {
  const share = pool(spot, rod, night).find(([g]) => g.id === f.id)?.[1] ?? 0
  return share ? 1 / (share * landRate(f, rod)) : undefined
}

/** Better of day and night at a spot. */
export function best(spot: SpotId, rod: RodId, bait: Bait = NO_BAIT): number {
  return Math.max(reisPerEnergy(spot, rod, false, bait), reisPerEnergy(spot, rod, true, bait))
}

/** Best spot open at a Nível (any farm: a friend's or the public one counts), with day or night. */
export function bestSpot(rod: RodId, nivel: number, ctx: Ctx = CATALOGUE): [SpotId, boolean] {
  let found: [SpotId, boolean] | undefined
  let bestValue = -Infinity
  for (const s of SPOTS) {
    if (s.level > nivel) continue
    for (const night of [false, true]) {
      if (!pool(s.id, rod, night, NO_BAIT, ctx).length) continue
      const value = reisPerEnergy(s.id, rod, night, NO_BAIT, ctx)
      if (value > bestValue) {
        found = [s.id, night]
        bestValue = value
      }
    }
  }
  if (!found) throw new Error(`no spot bites with rod ${rod} at Nível ${nivel}`)
  return found
}

export const farmAt = (nivel: number): number => FARM_REIS_PER_ENERGY[nivel]!

// --- Tables ---

function speciesTable(): string[] {
  const lines = [
    '| Peixe | Raridade | Onde (dia / noite) | Briga | Dificuldade | Vara mínima | Tamanho | Preço Comum | XP extra ao pescar (× do lance) |',
    '|---|---|---|---|---|---|---|---|---|',
  ]
  for (const f of FISH) {
    const where = Object.entries(f.spots)
      .map(([s, [d, n]]) => `${s} ${general(d)}/${general(n)}`)
      .join(', ')
    lines.push(
      `| ${f.name} | ${f.rarity} | ${where} | ${f.kind} | ${'★'.repeat(f.stars)} | ${f.rod} | ${f.size[0]}–` +
        `${f.size[1]} cm | ${f.price} | +${general(CATCH_BONUS_BY_STARS[f.stars]!)} |`,
    )
  }
  return lines
}

function qualityTable(): string[] {
  const lines = ['| Isca | Comum | Bom | Ótimo | Perfeito | Preço médio |', '|---|---|---|---|---|---|']
  for (const bait of [NO_BAIT, ...BAITS]) {
    const odds = qualityOdds(sizeBonus(bait))
    lines.push(`| ${bait.name} | ${odds.map((p) => percent(p)).join(' | ')} | ×${fixed(qualityFactor(bait), 2)} |`)
  }
  return lines
}

function spotMatrix(): string[] {
  const lines = [
    `| Lugar (Nível) | ${RODS.map((r) => `${r.name} (Nível ${r.nivel})`).join(' | ')} |`,
    `|---|${'---|'.repeat(RODS.length)}`,
  ]
  for (const s of SPOTS) {
    const cells = RODS.map(
      (r) => `${fixed(reisPerEnergy(s.id, r.id, false), 0)} / ${fixed(reisPerEnergy(s.id, r.id, true), 0)}`,
    )
    lines.push(`| ${s.name} (${s.level}) | ${cells.join(' | ')} |`)
  }
  lines.push(`| Lavoura no Nível da vara | ${RODS.map((r) => String(farmAt(r.nivel))).join(' | ')} |`)
  return lines
}

function ruleTable(): string[] {
  const lines = [
    '| Vara | Nível | Melhor lugar aberto | Réis por energia | % da lavoura no nível | XP por energia (% da horta) |',
    '|---|---|---|---|---|---|',
  ]
  for (const r of RODS) {
    const [spot, night] = bestSpot(r.id, r.nivel)
    const value = reisPerEnergy(spot, r.id, night)
    lines.push(
      `| ${r.name} | ${r.nivel} | ${spotOf(spot).name}${night ? ' (noite)' : ''} | ${fixed(value, 1)} | ` +
        `${percent(value / farmAt(r.nivel))} | ${percent(xpShareOfGarden(spot, r.id, night))} |`,
    )
  }
  return lines
}

/**
 * The home spots' prize fish that also bite at the public river (once gated there by pesca 3 and 5): the home spot
 * filters the pool, so they bite far more often at home.
 */
export const HOME_PRIZE_FISH: Readonly<Record<string, SpotId>> = {
  cascudo: 'corredeira',
  dourado: 'corredeira',
  pacu: 'lagoa',
  tucunare: 'lagoa',
}
const groupHomeOf = (f: Fish): SpotId | undefined => (f.spots[PUBLIC_SPOT] ? HOME_PRIZE_FISH[f.id] : undefined)

function homeVsPublic(): string[] {
  const lines = ['| Peixe | Pesqueiro de casa: 1 em N lances | Rio da estrada: 1 em N lances |', '|---|---|---|']
  for (const f of FISH) {
    const home = groupHomeOf(f)
    if (!home) continue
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
  for (const b of [NO_BAIT, ...BAITS]) {
    const cells = RODS.map((r) => {
      const [spot] = bestSpot(r.id, r.nivel)
      const base = best(spot, r.id)
      const withBait = best(spot, r.id, b)
      const change = withBait / base - 1
      return `${fixed(withBait, 0)} (${change >= 0 ? '+' : ''}${percent(change, 1)})`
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
    const [spot, night] = bestSpot(r.id, r.nivel)
    const value = reisPerEnergy(spot, r.id, night)
    const share = value / farmAt(r.nivel)
    if (r.nivel > 1 && !(minShare <= share && share <= maxShare))
      errors.push(`${r.name}: best open spot pays ${percent(share)} of farming (want 15-35 %)`)
    if (value <= prev) errors.push(`${r.name}: does not raise the best spot's value`)
    prev = value
  }

  // One Nível (#404): at every spot and rod the garden gives GARDEN_XP_LEAD times fishing's XP per energy.
  for (const s of SPOTS) {
    for (const r of RODS) {
      for (const night of [false, true]) {
        if (!pool(s.id, r.id, night).length) continue
        const share = xpShareOfGarden(s.id, r.id, night)
        if (share * GARDEN_XP_LEAD > 1)
          errors.push(`${s.name}, ${r.name}: fishing gives ${percent(share)} of the garden's XP per energy`)
      }
    }
  }

  // Public river: worth going to, but a home spot of the same group pays more and filters the pool.
  const prata = rodOf('prata')
  const publicShare = best(PUBLIC_SPOT, prata.id) / farmAt(prata.nivel)
  if (!(PUBLIC_SHARE[0] <= publicShare && publicShare <= PUBLIC_SHARE[1]))
    errors.push(`public river with ${prata.name} pays ${percent(publicShare)} of farming (want 14-22 %)`)
  for (const r of RODS.slice(rank('prata'))) {
    if (best(PUBLIC_SPOT, r.id) >= best('lagoa', r.id))
      errors.push(`public river pays as much as the lagoa with the ${r.name}`)
  }
  for (const f of FISH) {
    const home = groupHomeOf(f)
    if (!home) continue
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

  // Current minimum rods still gate species (#399). Check a targeted bait at the same spot without it.
  for (const [id, rod, shouldPay] of [
    ['isca-viva', 'bronze', true],
    ['isca-tucunare', 'prata', true],
    ['isca-boa', 'bronze', false],
    ['isca-boa', 'prata', true],
    ['isca-boa', 'ouro', false],
  ] as const) {
    const [spot] = bestSpot(rod, rodOf(rod).nivel)
    const bait = baitOf(id)
    const pays = best(spot, rod, bait) > best(spot, rod)
    if (pays !== shouldPay)
      errors.push(bait.name + (shouldPay ? ' does not pay' : ' pays') + ' with the ' + rodOf(rod).name)
  }
  // Farm-made bait never adds more than a third.
  for (const b of BAITS.filter((bait) => !bait.price)) {
    for (const r of RODS) {
      const [spot] = bestSpot(r.id, r.nivel)
      if (best(spot, r.id, b) > best(spot, r.id) * FARM_BAIT_MAX_GAIN)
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
    const [spot, night] = bestSpot(r.id, r.nivel, piracema)
    const share = reisPerEnergy(spot, r.id, night, NO_BAIT, piracema) / farmAt(r.nivel)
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
