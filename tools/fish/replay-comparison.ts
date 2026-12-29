/** pnpm exec tsx tools/fish/replay-comparison.ts [--brejo] */
import {
  CAST_ENERGY,
  FISH,
  bitePool,
  newestSeedReisPerEnergy,
  priceAtQuality,
  rodOf,
  fishQuality,
  seededRandom,
} from '@ff2/shared'
import { simulateFights } from '../../packages/shared/src/fishing/fairPlayer'
import { isMain, scriptArgs } from '../lib/cli'
import { marshComparison, type BiteOutcome } from './fish-catalogue'

// Fixed replay of c5930d684. Same fight, seeds and tap profile, using that commit's
// bite pools without weather filtering. Only spots open at the rod unlock.
const BEFORE = [
  ['bambu', 'rio', [6.285722178101995, 8.923389991654178]],
  ['bronze', 'rio', [23.477806612095126, 22.982537532071287]],
  ['prata', 'rio', [124.00586420792081, 122.0670087719298]],
  ['prata', 'estrada', [99.65281911023054, 84.7081160763889]],
] as const

const FIGHTS = 40_000

const replay: BiteOutcome = (fish, id, level) => {
  const rod = rodOf(id)
  const rolls = seededRandom(100)
  let sale = 0
  const landed = simulateFights(fish, rod, FIGHTS, (fight) => {
    const quality = fishQuality(fish, level, fight.care, rolls())
    sale += priceAtQuality(fish.price, quality)
  })
  return { landed, sale: sale / FIGHTS }
}

/** A bait changes the pool, but the same species, rod and level replay the same fight. */
function replayMarsh() {
  const cache = new Map<string, ReturnType<BiteOutcome>>()
  return marshComparison((fish, rod, level) => {
    const key = [fish.id, rod, level].join('/')
    if (!cache.has(key)) cache.set(key, replay(fish, rod, level))
    return cache.get(key)!
  }).join('\n')
}

export function comparison() {
  const result = [
    '| Rod | Spot | Time | Prior | Now | Δ | Change | Crop | Prior / crop | Now / crop |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ]
  for (const id of ['bambu', 'bronze', 'prata'] as const) {
    const farm = newestSeedReisPerEnergy(rodOf(id).nivel)
    const income = new Map(
      FISH.filter((f) => f.spots.estrada).map((f) => [f, replay(f, id, rodOf(id).nivel).sale / CAST_ENERGY]),
    )
    for (const [rod, spot, prior] of BEFORE) {
      if (rod !== id) continue
      for (const rain of [false, true])
        for (const night of [false, true]) {
          const old = prior[Number(night)]!
          const current = bitePool(spot, id, night, undefined, rain).reduce(
            (sum, [f, w]) => sum + w * income.get(f)!,
            0,
          )
          const pct = (fraction: number) => (100 * fraction).toFixed(2) + '%'
          result.push(
            '| ' +
              [
                id,
                spot,
                (night ? 'night' : 'day') + (rain ? ' rain' : ' dry'),
                old.toFixed(2),
                current.toFixed(2),
                (current - old).toFixed(2),
                pct(current / old - 1),
                farm.toFixed(2),
                pct(old / farm),
                pct(current / farm),
              ].join(' | ') +
              ' |',
          )
        }
    }
  }
  return result.join('\n')
}

if (isMain(import.meta.url)) console.log(scriptArgs().includes('--brejo') ? replayMarsh() : comparison())
