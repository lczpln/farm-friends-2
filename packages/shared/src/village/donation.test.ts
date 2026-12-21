import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { FARM_REFUSAL } from '../farming/plots'
import { createPlayerDoc } from '../player/createPlayerDoc'
import {
  claimRestorations,
  donate,
  emptyVillageDoc,
  isDonationAmount,
  upgradeVillageDoc,
  villageGoalProgress,
} from './donation'

function doc(reis: number) {
  const d = createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'mata', world: { x: 0, y: 0 } },
    spawn: { mapId: 'village', x: 10, y: 10 },
    now: Date.UTC(2026, 11, 17, 3),
  })
  d.wallet.reis = reis
  return d
}

describe("the chapel's donation box", () => {
  it('takes only its three amounts', () => {
    expect([100, 1_000, 10_000].every(isDonationAmount)).toBe(true)
    expect([0, 50, 500, -100, '100', 100.5].some(isDonationAmount)).toBe(false)
  })

  it("moves the réis from the purse into the player's total and the village's", () => {
    const player = doc(1_500)
    const village = emptyVillageDoc()
    expect(donate(player, village, 1_000)).toBeNull()
    expect(donate(player, village, 100)).toBeNull()
    expect(player.wallet.reis).toBe(400)
    expect(player.donated).toBe(1_100)
    expect(village.donated).toBe(1_100)
  })

  it('refuses a short purse and changes nothing', () => {
    const player = doc(999)
    const village = emptyVillageDoc()
    expect(donate(player, village, 1_000)).toBe(FARM_REFUSAL.notEnoughMoney)
    expect(player.wallet.reis).toBe(999)
    expect(player.donated).toBe(0)
    expect(village.donated).toBe(0)
  })

  it('fills the goals in order: chapel 25,000, bell tower 50,000 more, bandstand 100,000 more', () => {
    expect(villageGoalProgress(0)).toEqual({ goal: 'capela', given: 0, needed: 25_000 })
    expect(villageGoalProgress(24_900)).toEqual({ goal: 'capela', given: 24_900, needed: 25_000 })
    expect(villageGoalProgress(25_000)).toEqual({ goal: 'torre', given: 0, needed: 50_000 })
    expect(villageGoalProgress(100_000)).toEqual({ goal: 'coreto', given: 25_000, needed: 100_000 })
    expect(villageGoalProgress(175_000)).toBeNull()
  })

  it('reads a stored village doc, giving one from before the Golden Book an empty book', () => {
    expect(upgradeVillageDoc({ v: 1, donated: 300 })).toEqual({ v: 3, donated: 300, goldenBook: [], unveiled: 0 })
    const prior = { v: 2, donated: 24900, goldenBook: [{ name: 'Lia', tier: 2, playerId: 'u' }] }
    expect(upgradeVillageDoc(prior)).toEqual({ ...prior, v: 3, unveiled: 0 })
    expect(upgradeVillageDoc(emptyVillageDoc())).toEqual(emptyVillageDoc())
    expect(() => upgradeVillageDoc({ v: 4, donated: 0, goldenBook: [] })).toThrow()
  })
})

it('awards each restoration to one witness across saves and notifies every other farmer only once', () => {
  let village = emptyVillageDoc()
  const donor = doc(175_000)
  const visitor = doc(0)
  for (const [total, goal] of [
    [25_000, 'capela'],
    [75_000, 'torre'],
    [175_000, 'coreto'],
  ] as const) {
    village.donated = total - 100
    expect(claimRestorations(village, donor).unveil).toEqual([])
    donate(donor, village, 100)
    expect(claimRestorations(village, donor)).toMatchObject({ announce: [goal], unveil: [goal] })
    village = upgradeVillageDoc(JSON.parse(JSON.stringify(village)))
    expect(claimRestorations(village, { ...donor })).toMatchObject({ announce: [], unveil: [] })
  }
  const all = ['capela', 'torre', 'coreto']
  expect(claimRestorations(village, visitor)).toEqual({ restored: all, announce: all, unveil: [] })
  expect(claimRestorations(village, visitor)).toEqual({ restored: all, announce: [], unveil: [] })
})
