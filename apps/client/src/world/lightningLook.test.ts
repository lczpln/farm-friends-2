import { describe, expect, it } from 'vitest'
import { LIGHTNING } from '../constants/weather'
import { boltLines, flashShareAt } from './lightningLook'

describe('lightning', () => {
  it('jumps, dips, jumps again and dies away', () => {
    const at = (ms: number) => flashShareAt(LIGHTNING.curve, ms)
    expect(at(0)).toBe(1)
    expect(at(120)).toBeLessThan(at(70))
    expect(at(170)).toBeGreaterThan(at(120))
    expect(at(10_000)).toBe(0)
  })

  it('draws a bolt from the sky to the point it strikes', () => {
    const [trunk] = boltLines(10, -50, 80, 300, () => 0.4)
    expect(trunk!.slice(0, 2)).toEqual([10, -50])
    expect(trunk!.slice(-2)).toEqual([80, 300])
  })
})
