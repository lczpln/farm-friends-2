import type { WildState } from '../player/PlayerDoc'
import { DAY_MS } from '../constants/time'
import { brazilMonth } from '../time/brazilTime'

export const FRUIT_OFF_MULTIPLIER = 3

/** One identity per species across the fair, nursery, bag and grass. */
export const ORCHARD = [
  {
    tree: 'parreira',
    name: 'Uva',
    fruit: 'fruta-uva',
    sapling: 'muda-parreira',
    level: 12,
    fair: 2000,
    price: 130,
    units: 1,
    first: 3,
    interval: 1,
    months: [12, 1, 2, 7, 8],
  },
  {
    tree: 'jabuticabeira',
    name: 'Jabuticaba',
    fruit: 'fruta-jabuticaba',
    sapling: 'muda-jabuticabeira',
    level: 18,
    fair: 5000,
    price: 375,
    units: 2,
    first: 5,
    interval: 2,
    months: [9, 10, 11],
  },
  {
    tree: 'laranjeira',
    name: 'Laranja',
    fruit: 'fruta-laranja',
    sapling: 'muda-laranjeira',
    level: 22,
    fair: 12500,
    price: 520,
    units: 2,
    first: 6,
    interval: 2,
    months: [2, 3, 4, 5, 6, 9, 10, 11, 12],
  },
  {
    tree: 'mangueira',
    name: 'Manga',
    fruit: 'fruta-manga',
    sapling: 'muda-mangueira',
    level: 28,
    fair: 18500,
    price: 725,
    units: 4,
    first: 7,
    interval: 2,
    months: [10, 11, 12, 1],
  },
] as const
export type FruitTree = (typeof ORCHARD)[number]
export const treeForSapling = (id: unknown) => ORCHARD.find((t) => t.sapling === id)
export const treeForFruit = (id: unknown) => ORCHARD.find((t) => t.fruit === id)
const treeFrames = new Map<string, FruitTree>()
for (const t of ORCHARD) {
  for (const suffix of ['', '_muda', '_jovem', '_adulta', '_flor']) treeFrames.set(t.tree + suffix, t)
}
export const treeForFrame = (frame: string) => treeFrames.get(frame)
export function inFruitSeason(t: FruitTree, now: number) {
  const months: readonly number[] = t.months
  return months.includes(brazilMonth(now))
}

/** Store only the initial or harvested frame and a deadline. Visitors receive the resolved frame. */
export function orchardFrame(state: WildState, now: number): string | undefined {
  if (!state.stage || state.regrowAt === null) return
  const t = treeForFrame(state.stage)
  if (!t) return
  const left = state.regrowAt - now
  if (left <= 0) return t.tree
  const first = t.first * DAY_MS
  if (state.stage === t.tree + '_muda') {
    if (left > (first * 2) / 3) return state.stage
    if (left > first / 3) return t.tree + '_jovem'
  }
  if (t.tree !== 'parreira' && left <= DAY_MS) return t.tree + '_flor'
  return t.tree + '_adulta'
}
