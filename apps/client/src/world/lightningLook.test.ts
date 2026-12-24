import { describe, expect, it } from 'vitest'
import { LIGHTNING } from '../constants/weather'
import { boltLines, crossesPeople, flashShareAt, isOpenSpot } from './lightningLook'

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

  it('strikes only open ground in sight, away from pieces and people', () => {
    const spot = { x: 0, y: 0 }
    const tree = { x: 0, y: 200, left: -60, right: 60, top: -20, bottom: 210 }
    expect(isOpenSpot(spot, [], [])).toBe(true)
    expect(isOpenSpot(spot, [tree], [])).toBe(false)
    expect(isOpenSpot(spot, [{ ...tree, top: 60 }], [])).toBe(true)
    expect(isOpenSpot(spot, [{ x: 30, y: 10, left: 20, right: 40, top: 0, bottom: 10 }], [])).toBe(false)
    expect(isOpenSpot(spot, [], [{ x: 60, y: 30 }])).toBe(false)
    expect(isOpenSpot(spot, [], [{ x: 0, y: 160 }])).toBe(true)
  })

  it('knows a bolt that passes over somebody, however far apart its breaks', () => {
    const line = [0, -400, 0, 400]
    expect(crossesPeople([line], [{ x: 10, y: 50 }])).toBe(true)
    expect(crossesPeople([line], [{ x: 120, y: 50 }])).toBe(false)
  })
})
