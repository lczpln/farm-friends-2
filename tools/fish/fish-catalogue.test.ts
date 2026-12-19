import { describe, expect, it } from 'vitest'
import { baitOf } from '@ff2/shared'
import { check, reisPerEnergy } from './fish-catalogue'

describe('fishing balance', () => {
  it('charges a bait only when a target can bite in that pool', () => {
    const lure = baitOf('isca-tucunare')
    expect(reisPerEnergy('rio', 'bambu', false, lure)).toBe(reisPerEnergy('rio', 'bambu'))
    expect(reisPerEnergy('lagoa', 'prata', false, lure)).toBeGreaterThan(reisPerEnergy('lagoa', 'prata'))
  })
  it('keeps fishing a side income that grows with each rod (fish-catalogue --check)', () => expect(check()).toEqual([]))
})
