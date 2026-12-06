import { describe, expect, it } from 'vitest'
import { fixed, general, grouped, percent, pyRound, pyRoundTo, signedFixed } from './pyFormat'
import { PyRandom } from './pyRandom'

// Reference values printed by CPython 3.13, so the balance tables keep the numbers they had as Python scripts.
describe('PyRandom', () => {
  it('draws what random.Random(seed) draws', () => {
    const r = new PyRandom(1)
    expect(r.random()).toBe(0.13436424411240122)
    expect(r.uniform(6, 36)).toBe(31.42301210811698)
    expect(r.randrange(1, 10)).toBe(2)
    expect(r.randint(1, 3)).toBe(2)
    expect(r.choice([-1, 1])).toBe(-1)
    expect(r.randrange(0, 1000)).toBe(507)
  })

  it('seeds with numbers wider than 32 bits', () => {
    expect(new PyRandom(123456789012).random()).toBe(0.37701448538609916)
  })
})

describe('Python number formatting', () => {
  it('rounds ties to even', () => {
    expect([pyRound(2.5), pyRound(3.5), pyRound(-2.5)]).toEqual([2, 4, -2])
    expect(pyRoundTo(0.125, 2)).toBe(0.12)
    expect(fixed(0.375, 2)).toBe('0.38')
    expect(fixed(2.675, 2)).toBe('2.67') // the binary value is below the tie
  })

  it('formats like f-strings', () => {
    expect(general(1.5)).toBe('1.5')
    expect(general(18)).toBe('18')
    expect(general(1e-5)).toBe('1e-05')
    expect(grouped(1234567.5)).toBe('1,234,568')
    expect(percent(0.045)).toBe('4%')
    expect(signedFixed(0.04, 1)).toBe('+0.0')
    expect(signedFixed(-0.04, 1)).toBe('-0.0')
  })
})
