/** Real farm maps, real planting and harvest rules. pnpm exec tsx tools/crops/fruit-sim.ts */
import assert from 'node:assert/strict'
import {
  addItem,
  BIOMES,
  checkPlantTree,
  createPlayerDoc,
  defaultStarterLook,
  ORCHARD,
  plantTree,
  fruitTreesTooClose,
  FRUIT_TREE_SPACING,
  TREE_PLANT_ENERGY,
  freeGrassNow,
  isTreeStage,
  DAY_MS,
  FRUIT_OFF_MULTIPLIER,
  REPAIRS,
  NURSERY_BATCH_MS,
  dayIncomeAt,
  rollQuality,
  priceAtQuality,
  inFruitSeason,
  SEASON_STAR_CAP,
  ENERGY_COST,
  WET_FLOOR_MS,
  seedsUnlockedAt,
  maxEnergyForLevel,
  RODS,
  FISH,
  SPOTS,
  NO_BAIT,
  CAST_ENERGY,
  MATERIAL_ID,
  itemInfo,
  REPUTATION_PERKS,
  type Biome,
  type Cell,
  type FruitTree,
  type FarmContext,
} from '@ff2/shared'
import { loadFarmWorlds, type FarmWorld } from '../../apps/server/src/rooms/farmWorld'
import { reisPerEnergy, WINDOWS } from '../fish/fish-catalogue'
import { isMain } from '../lib/cli'

const repair = REPAIRS.viveiro[0]!
const now = Date.UTC(2027, 0, 1, 15)
type Layout = { trees: FruitTree[]; offset: string }

/** Keep buildings, fences and scenery in both cases. In the second, remove only harvestable wilds. */
function groundFor(world: FarmWorld, biome: Biome, clear: boolean) {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome, world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now,
  })
  doc.progress.level = repair.nivel
  const { wilds } = world
  if (clear) for (const spot of wilds.all()) doc.wilds[spot.id] = { stage: null, hits: 0, regrowAt: null, at: null }
  return { doc, wilds, ground: world.newGround(), now }
}

function possibleCells(ctx: ReturnType<typeof groundFor>) {
  const { wilds, doc } = ctx
  const { grass } = freeGrassNow(
    ctx,
    wilds,
    wilds.growth!,
    [],
    undefined,
    (thing) => !thing.solid || isTreeStage(thing.stage),
  )
  for (const tree of ORCHARD) addItem(doc.inventory, tree.sapling, 1)
  const candidates: (Cell & { fits: FruitTree[] })[] = []
  for (let v = 0; v < grass.map.height; v++)
    for (let u = 0; u < grass.map.width; u++) {
      if (!grass.isFree(u, v)) continue
      const fits = ORCHARD.filter((t) => !checkPlantTree(ctx, u, v, [], t.sapling))
      if (fits.length) candidates.push({ u, v, fits })
    }
  return candidates
}

/** Try each translation of the regular grid first, then fill remaining holes in row order. Every tree
 * actually planted must pass plantTree. Restock seeds and energy to isolate space from time and money. */
function* layouts(
  ctx: FarmContext,
  candidates: ReturnType<typeof possibleCells>,
  species: readonly FruitTree[],
): Generator<Layout> {
  const step = FRUIT_TREE_SPACING
  for (let i = -1; i < step * step; i++) {
    const state = { ...ctx, doc: structuredClone(ctx.doc) }
    const trees: FruitTree[] = []
    const planted: Cell[] = []
    const priority = (p: Cell) => (p.v % step) * step + (p.u % step) === i
    const order = i < 0 ? candidates : [...candidates.filter(priority), ...candidates.filter((p) => !priority(p))]
    for (const cell of order) {
      const tree = species[trees.length % species.length]!
      if (!cell.fits.includes(tree) || planted.some((at) => fruitTreesTooClose(at, cell))) continue
      state.doc.energy.current = state.doc.energy.max
      const id = plantTree(state, cell.u, cell.v, tree.sapling)
      if (typeof id !== 'number') continue
      planted.push(cell)
      trees.push(tree)
      addItem(state.doc.inventory, tree.sapling, 1)
    }
    yield { trees, offset: i < 0 ? 'rows' : (i % step) + ',' + Math.floor(i / step) }
  }
}

const repairCost =
  repair.reis +
  repair.wood * itemInfo(MATERIAL_ID.lenha)!.sellPrice +
  repair.stone * itemInfo(MATERIAL_ID.pedra)!.sellPrice
const batchDays = NURSERY_BATCH_MS / DAY_MS
const calendar = Array.from({ length: 365 }, (_, d) => now + d * DAY_MS)
const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0)
const mean = (numbers: number[]) => sum(numbers) / numbers.length
const round = (n: number) => Math.round(n * 100) / 100
const pct = (income: number, level: number) => round((income / dayIncomeAt(level)) * 100)

/** The live quality thresholds with full care and no luck are exact multiples of 1/1000. */
function lot(t: FruitTree, level: number, season: boolean) {
  const inputs = { care: 1, levelsAbove: level - t.level, maxStars: season ? undefined : SEASON_STAR_CAP }
  return (
    mean(
      Array.from({ length: 1000 }, (_, i) =>
        priceAtQuality(
          t.price,
          rollQuality(inputs, () => (i + 0.5) / 1000),
        ),
      ),
    ) * t.units
  )
}

/** Model punctual collection, one start on each Brasília date of a repeating non-leap year. */
function simulate(t: FruitTree, level: number) {
  const fast = lot(t, level, true)
  const slow = lot(t, level, false)
  const season = calendar.map((at) => inFruitSeason(t, at))
  const runs = calendar.map((_, start) => {
    let paid = 0,
      gross = 0
    for (let d = start + t.first; d < start + t.first + calendar.length;) {
      const inSeason = season[d % calendar.length]!
      gross += inSeason ? fast : slow
      if (!paid && gross >= t.fair) paid = d - start
      d += t.interval * (inSeason ? 1 : FRUIT_OFF_MULTIPLIER)
    }
    assert(paid)
    return { paid, daily: gross / calendar.length }
  })
  const times = runs.map((r) => r.paid)
  return {
    daily: mean(runs.map((r) => r.daily)),
    rates: season.map((f) => (f ? fast / t.interval : slow / (t.interval * FRUIT_OFF_MULTIPLIER))),
    payback: mean(times),
    worst: Math.max(...times),
    best: Math.min(...times),
  }
}

function revenue(trees: readonly FruitTree[], level: number) {
  const species = ORCHARD.map((t) => ({ count: trees.filter((tree) => tree === t).length, ...simulate(t, level) }))
  const daily = sum(species.map((s) => s.daily * s.count))
  const peak = Math.max(...calendar.map((_, d) => sum(species.map((s) => s.rates[d]! * s.count))))
  const fair = sum(trees.map((t) => t.fair))
  const first = new Set<FruitTree>()
  let propagated = 0
  for (const t of trees) {
    propagated += first.has(t) ? t.price : t.fair
    first.add(t)
  }
  return {
    daily: round(daily),
    share: pct(daily, level),
    peak: round(peak),
    peakShare: pct(peak, level),
    energy: trees.length * TREE_PLANT_ENERGY,
    fair,
    propagated: propagated + repairCost,
    saved: fair - propagated - repairCost,
    batches: trees.length - first.size,
  }
}

function activity(level: number) {
  const rod = RODS.filter((r) => !r.afterBeta && r.nivel <= level).at(-1)!
  const crop = seedsUnlockedAt(level).at(-1)!
  const energy = ENERGY_COST.plant + ENERGY_COST.harvest + Math.ceil(crop.growMs / WET_FLOOR_MS) * ENERGY_COST.water
  const garden = crop.sellPrice * crop.units - crop.seedPrice
  const catches = SPOTS.filter((s) => !s.afterBeta && s.level <= level).flatMap((s) =>
    WINDOWS.map(({ night, rain }) => ({
      spot: s.id,
      night,
      rain,
      rate: reisPerEnergy(s.id, rod.id, night, NO_BAIT, { fish: FISH, level, rain }),
    })),
  )
  const best = catches.reduce((a, b) => (a.rate >= b.rate ? a : b))
  return {
    level,
    DAY: Math.round(dayIncomeAt(level)),
    bar: maxEnergyForLevel(level),
    crop: crop.name,
    garden,
    energy,
    gardenPerEnergy: round(garden / energy),
    rod: rod.id,
    spot: best.spot,
    night: best.night,
    rain: best.rain,
    cast: round(best.rate * CAST_ENERGY),
    fishPerEnergy: round(best.rate),
  }
}

/** Exercise the dense Campo case with the same live validator in Vitest, without the translation search. */
export async function checkOrchard() {
  const world = (await loadFarmWorlds()).of('campo')
  const ctx = groundFor(world, 'campo', true)
  const candidates = possibleCells(ctx)
  const failures: string[] = []
  for (const t of ORCHARD) {
    const { trees } = layouts(ctx, candidates, [t]).next().value as Layout
    const { share, peakShare } = revenue(trees, t.level)
    const { payback } = simulate(t, t.level)
    if (payback < 21 || payback > 35) failures.push(t.name + ' fair return ' + round(payback) + ' d')
    if (share < 20 || share > 30 || peakShare > 50)
      failures.push(t.name + ' Campo ' + trees.length + ' trees at ' + share + '% / ' + peakShare + '%')
  }
  return failures
}

async function report() {
  console.log({ repairCost, batchDays })
  console.table(
    ORCHARD.map((t) => {
      const { daily, payback, best, worst, rates } = simulate(t, t.level)
      const margin = t.fair - t.price
      return {
        fruit: t.name,
        unit: t.price,
        fair: t.fair,
        first: t.first,
        daily: round(daily),
        inSeason: round(Math.max(...rates)),
        off: round(Math.min(...rates)),
        payback: round(payback),
        best,
        worst,
        nursery: t.first + batchDays,
        margin,
        breakEven: Math.ceil(repairCost / margin),
        discounted: Math.ceil(repairCost / (Math.round(t.fair * (1 - REPUTATION_PERKS.shopDiscount)) - t.price)),
      }
    }),
  )
  console.table([...ORCHARD.map((t) => t.level), repair.nivel].map(activity))
  console.table(
    [1, 3, 5].map((n) => ({
      size: ORCHARD.length * n,
      ...revenue(Array.from({ length: n }, () => ORCHARD).flat(), repair.nivel),
    })),
  )
  const worlds = await loadFarmWorlds()
  const result = []
  for (const biome of BIOMES)
    for (const clear of [false, true]) {
      const ctx = groundFor(worlds.of(biome), biome, clear)
      const candidates = possibleCells(ctx)
      for (const mix of [...ORCHARD.map((t) => [t]), ORCHARD]) {
        const choices = [...layouts(ctx, candidates, mix)]
        const best = choices.reduce((a, b) => (a.trees.length >= b.trees.length ? a : b))
        const level = mix.length === 1 ? mix[0]!.level : repair.nivel
        const mature = revenue(best.trees, repair.nivel)
        result.push({
          biome,
          clear,
          fruit: mix.length === 1 ? mix[0]!.name : 'mix',
          level,
          rows: choices[0]!.trees.length,
          offset: best.offset,
          n: best.trees.length,
          ...revenue(best.trees, level),
          nurseryLevelShare: mature.share,
          nurseryLevelPeak: mature.peakShare,
        })
      }
    }
  console.table(result)
}
if (isMain(import.meta.url)) await report()
