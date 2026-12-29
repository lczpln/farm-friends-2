/**
 * Fish of farm-friends-2: species, spots, rods, quality, baits, prices and XP (docs/design/fishing-balance.md).
 *
 * pnpm tsx tools/fish/fish-catalogue.ts          prints the tables of the doc
 * pnpm tsx tools/fish/replay-comparison.ts --brejo  replays the same comparison with seeded taps
 * pnpm tsx tools/fish/fish-catalogue.ts --check  asserts the balance rules below (also a Vitest test)
 *
 * Rules the numbers follow (decided by Lucas, 2026-12-06):
 * - Fishing is a side income: with the best rod a player owns, the best spot open at that rod's Nível (spots open by
 *   Nível since #404) pays 15-35 % of what farming pays per energy (farming = newest crop's profit per energy,
 *   crops-balance.md). Early on (bamboo rod, level 1) it may pay more than the first crops: the river farm's start.
 * - Every new rod tier raises the best spot's value per energy (a reason to buy it) through the bite weights and fights.
 * - Harder fish escape more often and pay more, so a rare catch feels like a prize.
 * - The harvest roll uses fight care and levels above the species. Quality determines the length band.
 * - One Nível (#404): fishing XP is side work, and the garden gives at least GARDEN_XP_LEAD times its XP per energy.
 * - At the same level and rod, mean unbaited income rises from home to Rio da Estrada to Brejo.
 *   The home river still filters the pool in favor of its prize fish.
 * - Compare the net income from targeted baits against no bait, including the post-beta boat.
 * - Piracema: native migratory fish are released (no sale), yet fishing still pays the rule's floor.
 */
import {
  AVAILABLE_BAITS,
  BAITS,
  BREJO_GATHER_ENERGY,
  BREJO_LARVAE_QTY,
  BREJO_SPOT,
  CAST_ENERGY,
  CATCH_BONUS_BY_DIFFICULTY,
  EXOTIC_FISH,
  FISH,
  NO_BAIT,
  priceAtQuality,
  starChance,
  rollQuality,
  catchXp,
  newestSeedReisPerEnergy,
  newestSeedXpPerEnergy,
  sideWorkXp,
  PIRACEMA_FISH,
  PUBLIC_SPOT,
  RODS,
  SPOTS,
  STAR_CHANCE_LEVEL_CAP,
  STAR_CHANCE_PER_LEVEL,
  baitOf,
  bitePool,
  rodOf,
  rodRank as rank,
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

// --- Landing: share of bites a fair player (40+, Normal) lands, by the fish's difficulty ---
export const LAND_RATE_BY_DIFFICULTY: Readonly<Record<number, number>> = { 1: 0.95, 2: 0.9, 3: 0.8, 4: 0.65, 5: 0.5 }
/** Share of landed fish a fair player lands without the fish leaving the ring. */
export const PERFECT_SHARE = 0.3

// Rods, spots, species, baits, size cuts, piracema lists and XP numbers are the game's (@ff2/shared fishing/).
export { BAITS, CAST_ENERGY, FISH, NO_BAIT, RODS, SPOTS }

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
// Public river's best unbaited window with the vara de prata, Nível 24
export const PUBLIC_SHARE = [0.14, 0.22] as const
export const HOME_FILTER = 2 // a home spot's own prize fish bites at least 2x as often as at the public river
export const FARM_BAIT_MAX_GAIN = 1.34 // a farm-made bait never adds more than a third at the best spot

/** Everything a value calculation depends on; the piracema check swaps the fish list. */
interface Ctx {
  rain?: boolean
  level?: number
  fish: readonly Fish[]
}
const CATALOGUE: Ctx = { fish: FISH }

// Integrate the crop roll across twenty equal parts of its starred interval (tiers at 10% and 35%).
export function qualityOdds(level: number, fish: Fish): number[] {
  const odds = [0, 0, 0, 0]
  for (const [care, weight] of [
    [1, PERFECT_SHARE],
    [0.7, 1 - PERFECT_SHARE],
  ] as const) {
    const inputs = { care, levelsAbove: level - fish.refLevel }
    const chance = starChance(inputs)
    odds[0]! += weight * (1 - chance)
    for (let i = 0; i < 20; i++) {
      const tier = rollQuality(inputs, () => (chance * (i + 0.5)) / 20)
      odds[tier]! += (weight * chance) / 20
    }
  }
  return odds
}

/** Share of this fish's bites landed with this rod: a wider ring divides the escapes. */
export function landRate(f: Fish, rod: RodId): number {
  const gap = rank(f.rod) - rank(rod)
  // Reference targets, independently checked against actual RhythmFight replays.
  if (gap > 0) return gap === 1 ? 0.3 : 0.13
  return 1 - (1 - LAND_RATE_BY_DIFFICULTY[f.difficulty]!) / rodOf(rod).ring
}

/** Fish that bite at a spot, as [fish, share of bites]. */
export function pool(
  spot: SpotId,
  rod: RodId,
  night = false,
  bait: Bait = NO_BAIT,
  ctx: Ctx = CATALOGUE,
): [Fish, number][] {
  return bitePool(spot, rod, night, bait, ctx.rain, ctx.fish)
}

/** Expected proceeds of one bite, counting zero on an escape. The replay supplies measured values. */
export type BiteOutcome = (fish: Fish, rod: RodId, level: number) => { landed: number; sale: number }

const referenceBite: BiteOutcome = (fish, rod, level) => {
  const landed = landRate(fish, rod)
  const sale = qualityOdds(level, fish).reduce((sum, p, tier) => sum + p * priceAtQuality(fish.price, tier), 0)
  return { landed, sale: landed * sale }
}

/** Net rate in a repeatable session. One-time album XP is excluded. Only a landed catch spends an active bait. */
export function castEstimate(
  spot: SpotId,
  rod: RodId,
  night: boolean,
  bait: Bait,
  ctx: Ctx,
  outcome: BiteOutcome = referenceBite,
) {
  const level = ctx.level ?? rodOf(rod).nivel
  const bites = pool(spot, rod, night, bait, ctx)
  let landed = 0
  let gross = 0
  let bonus = 0
  for (const [fish, share] of bites) {
    const bite = outcome(fish, rod, level)
    landed += share * bite.landed
    gross += share * bite.sale
    bonus += share * bite.landed * catchXp(level, fish.difficulty, false)
  }
  const spent = usesBait(bait, bites) ? landed : 0
  const gathering = bait.gatheredAt === BREJO_SPOT ? (spent * BREJO_GATHER_ENERGY) / BREJO_LARVAE_QTY : 0
  const energy = CAST_ENERGY + gathering
  const xp = (sideWorkXp(level, energy) + bonus) / energy
  return {
    reis: (gross - spent * bait.price) / energy,
    xpShare: xp / newestSeedXpPerEnergy(level),
    landed,
    gathering,
  }
}

export function reisPerEnergy(
  spot: SpotId,
  rod: RodId,
  night = false,
  bait: Bait = NO_BAIT,
  ctx: Ctx = CATALOGUE,
): number {
  return castEstimate(spot, rod, night, bait, ctx).reis
}

export function xpShareOfGarden(spot: SpotId, rod: RodId, night = false, rain = false): number {
  return castEstimate(spot, rod, night, NO_BAIT, { fish: FISH, rain }).xpShare
}

export function castsPerCatch(f: Fish, spot: SpotId, rod: RodId, night = false): number | undefined {
  const share = pool(spot, rod, night, NO_BAIT, { fish: FISH, rain: f.rain }).find(([g]) => g.id === f.id)?.[1] ?? 0
  return share ? 1 / (share * landRate(f, rod)) : undefined
}

export const WINDOWS = [false, true].flatMap((rain) => [false, true].map((night) => ({ night, rain })))

/** Best of all four windows at a spot. */
export function best(spot: SpotId, rod: RodId, bait: Bait = NO_BAIT): number {
  return Math.max(...WINDOWS.map(({ night, rain }) => reisPerEnergy(spot, rod, night, bait, { fish: FISH, rain })))
}

/** Best spot open at a Nível (any farm: a friend's or the public one counts), with day or night. */
export function bestSpot(rod: RodId, nivel: number, ctx: Ctx = CATALOGUE): [SpotId, boolean, boolean] {
  let found: [SpotId, boolean, boolean] | undefined
  let bestValue = -Infinity
  for (const s of SPOTS) {
    if (s.level > nivel) continue
    for (const { night, rain } of WINDOWS) {
      if (!pool(s.id, rod, night, NO_BAIT, { ...ctx, rain }).length) continue
      const value = reisPerEnergy(s.id, rod, night, NO_BAIT, { ...ctx, rain })
      if (value > bestValue) {
        found = [s.id, night, rain]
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
    '| Peixe | Raridade | Clima nos rios | Onde (dia / noite) | Briga | Dificuldade | Grupo da vara | Tamanho | Preço Comum | XP extra ao pescar (× do lance) |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ]
  for (const f of FISH) {
    const where = Object.entries(f.spots)
      .map(([s, [d, n]]) => `${s} ${general(d)}/${general(n)}`)
      .join(', ')
    lines.push(
      `| ${f.name} | ${f.rarity} | ${f.spots.estrada || f.spots.brejo ? (f.rain ? 'chuva' : 'seco') : '—'} | ${where} | ${f.kind} | ${f.difficulty} | ${f.rod} | ${f.size[0]}–` +
        `${f.size[1]} cm | ${f.price} | +${general(CATCH_BONUS_BY_DIFFICULTY[f.difficulty]!)} |`,
    )
  }
  return lines
}

function qualityTable(): string[] {
  const lines = ['| Referência | Comum | Bom | Ótimo | Perfeito |', '|---|---|---|---|---|']
  for (const extra of [0, 5, 10]) {
    const odds = qualityOdds(FISH[0]!.refLevel + extra, FISH[0]!)
    lines.push('| Nível do peixe +' + extra + ' | ' + odds.map((p) => percent(p, 1)).join(' | ') + ' |')
  }
  return lines
}

function spotMatrix(): string[] {
  const lines = [
    `| Lugar (Nível) | ${RODS.map((r) => `${r.name} (Nível ${r.nivel})`).join(' | ')} |`,
    `|---|${'---|'.repeat(RODS.length)}`,
  ]
  for (const s of SPOTS) {
    const cells = RODS.map((r) =>
      WINDOWS.map(({ night, rain }) => fixed(reisPerEnergy(s.id, r.id, night, NO_BAIT, { fish: FISH, rain }), 1)).join(
        ' / ',
      ),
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
    const [spot, night, rain] = bestSpot(r.id, r.nivel)
    const value = reisPerEnergy(spot, r.id, night, NO_BAIT, { fish: FISH, rain })
    lines.push(
      `| ${r.name} | ${r.nivel} | ${spotOf(spot).name}${night ? ' (noite)' : ''}${rain ? ' (chuva)' : ''} | ${fixed(value, 1)} | ` +
        `${percent(value / farmAt(r.nivel))} | ${percent(xpShareOfGarden(spot, r.id, night, rain))} |`,
    )
  }
  return lines
}

/**
 * The home spots' prize fish that also bite at the public river (once gated there by pesca 3 and 5): the home spot
 * filters the pool, so they bite far more often at home.
 */
export const HOME_PRIZE_FISH: Readonly<Record<string, SpotId>> = {
  dourado: 'rio',
  pacu: 'rio',
  pintado: 'rio',
  jau: 'rio',
}
const groupHomeOf = (f: Fish): SpotId | undefined => (f.spots[PUBLIC_SPOT] ? HOME_PRIZE_FISH[f.id] : undefined)

function homeVsPublic(): string[] {
  const lines = [
    '| Peixe | Período | Pesqueiro de casa: 1 em N lances | Rio da estrada: 1 em N lances |',
    '|---|---|---|---|',
  ]
  for (const f of FISH) {
    const home = groupHomeOf(f)
    if (!home) continue
    for (const night of [false, true])
      lines.push(
        `| ${f.name} | ${night ? 'noite' : 'dia'} | ${spotOf(home).name}: ${fixed(castsPerCatch(f, home, f.rod, night)!, 0)} | ` +
          `${fixed(castsPerCatch(f, PUBLIC_SPOT, f.rod, night)!, 0)} |`,
      )
  }
  return lines
}

/** At the first level both the rod and water are available. The fruit lure is a design-only scenario. */
function liveBaitTable(): string[] {
  const lines = [
    '| Ponto | Vara | Nível | Sem isca | Melhor opção disponível | Isca de fruta (simulação) |',
    '|---|---|---|---|---|---|',
  ]
  for (const spot of SPOTS.filter((s) => !s.afterBeta)) {
    for (const rod of RODS.filter((r) => !r.afterBeta)) {
      const level = Math.max(spot.level, rod.nivel)
      const value = (bait: Bait) =>
        Math.max(
          ...WINDOWS.map(({ night, rain }) => reisPerEnergy(spot.id, rod.id, night, bait, { fish: FISH, level, rain })),
        )
      const active = [
        NO_BAIT,
        ...AVAILABLE_BAITS.filter((b) => (b.gatheredAt ? b.gatheredAt === spot.id : (b.nivel ?? Infinity) <= level)),
      ]
      const winner = active.map((b) => ({ name: b.name, rate: value(b) })).sort((a, b) => b.rate - a.rate)[0]!
      lines.push(
        '| ' +
          [
            spot.name,
            rod.name,
            level,
            fixed(value(NO_BAIT), 2),
            winner.name + ' ' + fixed(winner.rate, 2),
            fixed(value(baitOf('fruta')), 2),
          ].join(' | ') +
          ' |',
      )
    }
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

/** Compare at the same player level, with each weather/time window weighted equally (#877). */
export function marshComparison(outcome: BiteOutcome = referenceBite): string[] {
  const lines = [
    '| Vara / nível | Lugar | Dia seco | Noite seca | Dia chuva | Noite chuva | Média | Sem exclusivos | Pico com larvas | Melhor opção e pico | Fugas | XP da horta | Lavoura |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ]
  const returning = FISH.filter((fish) => fish.spots[PUBLIC_SPOT])
  const bridge = spotOf(BREJO_SPOT).level
  const examples = [
    ['bambu', bridge],
    ['bronze', bridge],
    ['bronze', 22],
    ['prata', 24],
    ['ouro', 30],
  ] as const
  const mean = (values: number[]) => values.reduce((sum, n) => sum + n, 0) / values.length
  for (const [rod, level] of examples) {
    for (const spot of ['rio', PUBLIC_SPOT, BREJO_SPOT] as const) {
      const cases = [NO_BAIT, ...AVAILABLE_BAITS].flatMap((bait) =>
        WINDOWS.map(({ night, rain }) => ({
          bait,
          ...castEstimate(spot, rod, night, bait, { fish: FISH, rain, level }, outcome),
        })),
      )
      const bare = cases.filter((row) => row.bait === NO_BAIT)
      const values = bare.map((row) => row.reis)
      const winner = cases.reduce((a, b) => (a.reis >= b.reis ? a : b))
      const control =
        spot === BREJO_SPOT
          ? mean(
              WINDOWS.map(
                ({ night, rain }) =>
                  castEstimate(spot, rod, night, NO_BAIT, { fish: returning, rain, level }, outcome).reis,
              ),
            )
          : undefined
      const larvae = cases.filter((row) => row.bait.gatheredAt === spot)
      const cells = [
        rod + ' / ' + level,
        spot,
        ...values.map((n) => fixed(n, 2)),
        fixed(mean(values), 2),
        control === undefined ? '—' : fixed(control, 2),
        larvae.length ? fixed(Math.max(...larvae.map((row) => row.reis)), 2) : '—',
        winner.bait.name + ' ' + fixed(winner.reis, 2),
        percent(1 - mean(bare.map((row) => row.landed)), 1),
        percent(mean(bare.map((row) => row.xpShare)), 1),
        fixed(newestSeedReisPerEnergy(level), 2),
      ]
      lines.push('| ' + cells.join(' | ') + ' |')
    }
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
    if (f.difficulty < 3) continue
    const nivel = rodOf(f.rod).nivel
    // Compare each prize in its original water. Raw weights are relative to each pool.
    const spot = (['rio', PUBLIC_SPOT, BREJO_SPOT, 'barco'] as const).find((id) => f.spots[id])!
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
  const parts = [
    speciesTable,
    qualityTable,
    spotMatrix,
    ruleTable,
    homeVsPublic,
    liveBaitTable,
    marshComparison,
    baitTable,
    prizes,
    seasonsTable,
  ]
  return parts.flatMap((table) => [...table(), ''])
}

// --- Check ---

export function check(): string[] {
  const errors: string[] = []
  const [minShare, maxShare] = FARM_SHARE
  let prev = 0
  for (const r of RODS) {
    const [spot, night, rain] = bestSpot(r.id, r.nivel)
    const value = reisPerEnergy(spot, r.id, night, NO_BAIT, { fish: FISH, rain })
    const share = value / farmAt(r.nivel)
    if (r.nivel > 1 && !(minShare <= share && share <= maxShare))
      errors.push(`${r.name}: best open spot pays ${percent(share)} of farming (want 15-35 %)`)
    if (value <= prev) errors.push(`${r.name}: does not raise the best spot's value`)
    prev = value
  }

  // One Nível (#404): at every spot and rod the garden gives GARDEN_XP_LEAD times fishing's XP per energy.
  for (const s of SPOTS) {
    for (const r of RODS) {
      for (const { night, rain } of WINDOWS) {
        if (!pool(s.id, r.id, night, NO_BAIT, { fish: FISH, rain }).length) continue
        const share = xpShareOfGarden(s.id, r.id, night, rain)
        if (share * GARDEN_XP_LEAD > 1)
          errors.push(`${s.name}, ${r.name}: fishing gives ${percent(share)} of the garden's XP per energy`)
      }
    }
  }

  // Compare at each reachable level until quality stops changing in all three waters.
  const prata = rodOf('prata')
  const publicShare = best(PUBLIC_SPOT, prata.id) / farmAt(prata.nivel)
  if (!(PUBLIC_SHARE[0] <= publicShare && publicShare <= PUBLIC_SHARE[1]))
    errors.push(`public river with ${prata.name} pays ${percent(publicShare)} of farming (want 14-22 %)`)
  const bridge = spotOf(BREJO_SPOT).level
  const highestRef = Math.max(
    ...FISH.filter((f) => f.spots.rio || f.spots.estrada || f.spots.brejo).map((f) => f.refLevel),
  )
  const plateau = highestRef + Math.ceil(STAR_CHANCE_LEVEL_CAP / STAR_CHANCE_PER_LEVEL)
  for (const r of RODS) {
    for (let level = Math.max(bridge, r.nivel); level <= plateau; level++) {
      const mean = (spot: SpotId) =>
        WINDOWS.reduce(
          (sum, { night, rain }) => sum + reisPerEnergy(spot, r.id, night, NO_BAIT, { fish: FISH, rain, level }),
          0,
        ) / WINDOWS.length
      const road = mean(PUBLIC_SPOT)
      if (!(mean('rio') < road && road < mean(BREJO_SPOT)))
        errors.push(`${r.name}, level ${level}: expected mean income to rise from home to Estrada to Brejo`)
    }
  }
  for (const f of FISH) {
    const home = groupHomeOf(f)
    if (!home) continue
    for (const night of [false, true]) {
      const atHome = castsPerCatch(f, home, f.rod, night)
      const atPublic = castsPerCatch(f, PUBLIC_SPOT, f.rod, night)
      if (!atHome || !atPublic || atHome * HOME_FILTER > atPublic)
        errors.push(`${f.name}: below ${HOME_FILTER}x home advantage by ${night ? 'night' : 'day'}`)
    }
  }

  // Harder pays more.
  for (const f of FISH) {
    const harder = FISH.filter((g) => g.difficulty > f.difficulty && rank(g.rod) >= rank(f.rod))
    // Keep #406's premium pacu price even though #399's two new difficulty-four fish pay less.
    if (harder.some((g) => g.price <= f.price && !(f.id === 'pacu' && (g.id === 'truta' || g.id === 'piracanjuba'))))
      errors.push(`${f.name}: a harder fish pays less or the same`)
  }

  // Compare targeted bait with the same spot without it.
  for (const [id, rod, shouldPay] of [
    ['isca-viva', 'bronze', true],
    ['isca-tucunare', 'prata', true],
    ['isca-boa', 'bronze', false],
    ['isca-boa', 'prata', true],
    ['isca-boa', 'ouro', false],
  ] as const) {
    const spot = id === 'isca-tucunare' ? PUBLIC_SPOT : bestSpot(rod, rodOf(rod).nivel)[0]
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
    const [spot, night, rain] = bestSpot(r.id, r.nivel, piracema)
    const share = reisPerEnergy(spot, r.id, night, NO_BAIT, { ...piracema, rain }) / farmAt(r.nivel)
    if (share < minShare) errors.push(`piracema: ${r.name} pays ${percent(share)} of farming (floor 15 %)`)
  }
  if (contestSpecies().some((f) => f.rarity === 'lendário'))
    errors.push('the contest can draw a fish only the boat reaches')

  return errors
}

if (isMain(import.meta.url)) {
  if (scriptArgs().includes('--check')) reportCheck(check(), 'ok')
  else console.log(tables().join('\n'))
}
