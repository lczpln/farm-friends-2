import { describe, expect, it } from 'vitest'
import { check } from './fish-catalogue'

describe('fishing balance', () => {
  it('keeps fishing a side income that grows with each rod (fish-catalogue --check)', () => expect(check()).toEqual([]))
})
