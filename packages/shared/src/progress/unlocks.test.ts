import { describe, expect, it } from 'vitest'
import { ENERGY_MAX_STEP, ENERGY_MAX_STEP_AFTER_CAP } from '../energy/energy'
import { GARDEN_STEPS } from '../farming/garden'
import { levelUnlocks } from './unlocks'

describe('level unlocks', () => {
  it('lists seeds, fishing, energy growth and the garden in order', () => {
    expect(levelUnlocks(4, 5)).toEqual([
      { kind: 'seed', seedId: 'semente-melancia' },
      { kind: 'bait', baitId: 'massa' },
      { kind: 'spot', spotId: 'corredeira' },
      { kind: 'energy', amount: ENERGY_MAX_STEP },
      { kind: 'plot', steps: 1 },
    ])
  })

  it('opens fishing gear and water once, skipping starting items, letters and post-beta gear', () => {
    const fishing = (from: number, to: number) =>
      levelUnlocks(from, to).filter((u) => u.kind === 'rod' || u.kind === 'bait' || u.kind === 'spot')
    const bronze = { kind: 'rod', rodId: 'bronze' }
    const silver = { kind: 'rod', rodId: 'prata' }
    const dough = { kind: 'bait', baitId: 'massa' }
    const goodBait = { kind: 'bait', baitId: 'isca-boa' }
    const rapids = { kind: 'spot', spotId: 'corredeira' }
    const pond = { kind: 'spot', spotId: 'lagoa' }
    expect(fishing(7, 8)).toEqual([])
    expect(fishing(11, 12)).toEqual([bronze, pond])
    expect(fishing(17, 18)).toEqual([goodBait])
    expect(fishing(23, 24)).toEqual([silver])
    expect(fishing(1, 24)).toEqual([bronze, silver, dough, goodBait, rapids, pond])
    expect(fishing(0, 60)).toEqual([bronze, silver, dough, goodBait, rapids, pond])
  })

  it('is empty for a level that opens nothing', () => {
    expect(levelUnlocks(5, 6)).toEqual([])
  })

  it('opens the garden at every fence step level and nowhere else', () => {
    for (let level = 2; level <= 40; level++) {
      const opens = levelUnlocks(level - 1, level).some((u) => u.kind === 'plot')
      expect(opens, `Nível ${level}`).toBe(GARDEN_STEPS.some((step) => step.level === level))
    }
    expect(GARDEN_STEPS.map((step) => step.level)).toEqual([5, 12, 22, 35])
  })

  it('shows the energy step shrinking past the soft cap', () => {
    expect(levelUnlocks(49, 50)).toContainEqual({ kind: 'energy', amount: ENERGY_MAX_STEP })
    expect(levelUnlocks(54, 55)).toContainEqual({ kind: 'energy', amount: ENERGY_MAX_STEP_AFTER_CAP })
  })

  it('adds up several levels at once', () => {
    const unlocked = levelUnlocks(4, 11)
    expect(unlocked.filter((u) => u.kind === 'seed').map((u) => u.kind === 'seed' && u.seedId)).toEqual([
      'semente-melancia',
      'semente-cenoura',
      'semente-amendoim',
      'semente-girassol',
    ])
    expect(unlocked.at(-2)).toEqual({ kind: 'energy', amount: 2 * ENERGY_MAX_STEP })
    expect(unlocked.at(-1)).toEqual({ kind: 'plot', steps: 1 })
  })
})
