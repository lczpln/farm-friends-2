import { DAY_MS, FRUIT_OFF_MULTIPLIER, ORCHARD, type FruitTree } from '@ff2/shared'

/** Months in a row, from the first to the last (1 = January); a run may go over the new year. */
export interface MonthRun {
  from: number
  to: number
}

export interface OrchardRow {
  tree: FruitTree
  firstMs: number
  /** From one picking to the next fruit, picked in season and out of it. */
  nextMs: number
  nextOffSeasonMs: number
  season: MonthRun[]
}

/** The months of a season as runs, in the order the tree lists them. */
export function monthRuns(months: readonly number[], monthsInYear: number): MonthRun[] {
  const after = (month: number): number => (month % monthsInYear) + 1
  const runs: MonthRun[] = []
  for (const month of months) {
    const last = runs.at(-1)
    if (last && after(last.to) === month) last.to = month
    else runs.push({ from: month, to: month })
  }
  return runs
}

export function orchardRows(monthsInYear: number): OrchardRow[] {
  return ORCHARD.map((tree) => ({
    tree,
    firstMs: tree.first * DAY_MS,
    nextMs: tree.interval * DAY_MS,
    nextOffSeasonMs: tree.interval * FRUIT_OFF_MULTIPLIER * DAY_MS,
    season: monthRuns(tree.months, monthsInYear),
  }))
}
