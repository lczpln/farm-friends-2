/** pnpm exec tsx tools/fish/replay-comparison.ts */
import {
  CAST_ENERGY,
  FISH,
  bitePool,
  newestSeedReisPerEnergy,
  priceAtQuality,
  rodOf,
  fishQuality,
  seededRandom,
  type Fish,
} from '@ff2/shared'
import { simulateFights } from '../../packages/shared/src/fishing/fairPlayer'
import { isMain } from '../lib/cli'

// Fixed replay of da09f072. Same seeds and tap profile, using that commit's fight,
// bitePool and sizeQuality(rolls(), fight.clean). Only spots open at the rod unlock.
const BEFORE = [
  ['bambu', 'rio', [6.42990875, 9.81388875]],
  ['bronze', 'rio', [7.9399, 10.74417609223301]],
  ['bronze', 'corredeira', [10.957863855421687, 9.675267424242426]],
  ['bronze', 'lagoa', [12.795608333333334, 19.314630681818183]],
  ['prata', 'rio', [7.975339684466019, 10.7846177184466]],
  ['prata', 'corredeira', [11.023907680722893, 9.71794678030303]],
  ['prata', 'lagoa', [183.65797800925924, 170.125453125]],
  ['prata', 'estrada', [84.69900357142856, 63.57241981653404]],
] as const

const FIGHTS = 40_000

function replay(fish: Fish, id: (typeof BEFORE)[number][0]) {
  const rod = rodOf(id)
  const rolls = seededRandom(100)
  let sale = 0
  simulateFights(fish, rod, FIGHTS, (fight) => {
    const quality = fishQuality(fish, rod.nivel, fight.care, rolls())
    sale += priceAtQuality(fish.price, quality)
  })
  return sale / FIGHTS / CAST_ENERGY
}

export function comparison() {
  const result = [
    '| Rod | Spot | Time | Prior | Now | Δ | Change | Crop | Prior / crop | Now / crop |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ]
  for (const id of ['bambu', 'bronze', 'prata'] as const) {
    const farm = newestSeedReisPerEnergy(rodOf(id).nivel)
    const income = new Map(FISH.filter((f) => f.spots.estrada).map((f) => [f, replay(f, id)]))
    for (const [rod, spot, prior] of BEFORE) {
      if (rod !== id) continue
      for (const night of [false, true]) {
        const old = prior[Number(night)]!
        const current = bitePool(spot, id, night).reduce((sum, [f, w]) => sum + w * income.get(f)!, 0)
        const pct = (fraction: number) => (100 * fraction).toFixed(2) + '%'
        result.push(
          '| ' +
            [
              id,
              spot,
              night ? 'night' : 'day',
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

if (isMain(import.meta.url)) console.log(comparison())
