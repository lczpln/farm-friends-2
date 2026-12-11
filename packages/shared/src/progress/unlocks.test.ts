import { describe, expect, it } from 'vitest'
import { ENERGY_MAX_STEP } from '../energy/energy'
import { levelUnlocks } from './unlocks'

describe('level unlocks', () => {
  it('lists the seeds of the levels crossed, then the energy bar growing', () => {
    expect(levelUnlocks(4, 5)).toEqual([
      { kind: 'seed', seedId: 'semente-melancia' },
      { kind: 'energy', amount: ENERGY_MAX_STEP },
    ])
  })

  it('is empty for a level that opens nothing', () => {
    expect(levelUnlocks(5, 6)).toEqual([])
  })

  it('adds up several levels at once', () => {
    const unlocked = levelUnlocks(4, 11)
    expect(unlocked.filter((u) => u.kind === 'seed').map((u) => u.kind === 'seed' && u.seedId)).toEqual([
      'semente-melancia',
      'semente-cenoura',
      'semente-amendoim',
      'semente-girassol',
    ])
    expect(unlocked.at(-1)).toEqual({ kind: 'energy', amount: 2 * ENERGY_MAX_STEP })
  })
})
