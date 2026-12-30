import { describe, expect, it } from 'vitest'
import { FISH } from './catalogue'
import { sizeCm } from './bitePool'
import { cmWords } from './fishLength'

describe('a fish is measured with one decimal', () => {
  it('says the decimal in Portuguese, and none on a whole number', () => {
    expect([14.7, 15, 15.04, 102.96].map(cmWords)).toEqual(['14,7 cm', '15 cm', '15 cm', '103 cm'])
  })

  it('gives sizes between whole centimetres, never finer than a tenth', () => {
    const lambari = FISH.find((fish) => fish.id === 'lambari')!
    expect(sizeCm(lambari, 0.5)).toBe(11.5)
    expect(sizeCm(lambari, 1 / 3)).toBe(10.3)
  })
})
