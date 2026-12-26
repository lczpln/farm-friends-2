import { describe, expect, it } from 'vitest'
import { check as economyCheck } from './economy-sim'
import { check as energyCheck } from './energy-sim'
import { checkOrchard } from './fruit-sim'
import { check as seasonCheck } from './season-sim'
import { check as simCheck } from './sim'
import { check as spendingCheck, longestGap } from './spending-sim'

// The balance rules of docs/design (each tool's --check). A failure lists the broken rules.
/** The sims run months of play; a slow CI runner needs more than vitest's 5 s (season-sim takes 5.4 s there). */
const SIM_TIMEOUT_MS = 30_000

describe('crop and economy balance', { timeout: SIM_TIMEOUT_MS }, () => {
  it('keeps dense orchards a side income and repays fair prices in three to five weeks', async () =>
    expect(await checkOrchard()).toEqual([]))
  it('climbs the crop ladder for every player type (sim)', () => expect(simCheck()).toEqual([]))
  it('keeps seasons within the allowed delay and loss (season-sim)', () => expect(seasonCheck()).toEqual([]))
  it('paces energy without starving the casual player (energy-sim)', () => expect(energyCheck()).toEqual([]))
  it('keeps the non-stop player within 2x of the casual one (economy-sim)', () => expect(economyCheck()).toEqual([]))
  it('counts only purchase-free days at the start, middle and end', () => {
    const gap = (...counts: number[]) =>
      longestGap(
        counts.map((buysToday) => ({ buysToday })),
        counts.length,
      )
    expect(gap(1, 1, 1)).toBe(0)
    expect(gap(0, 0, 1)).toBe(2)
    expect(gap(1, 0, 0, 1)).toBe(2)
    expect(gap(1, 0, 0, 0, 0)).toBe(4)
    expect(gap(0, 0, 0, 0, 0)).toBe(5)
  })
  it('leaves something to buy and little idle money (spending-sim)', () => expect(spendingCheck()).toEqual([]))
})
