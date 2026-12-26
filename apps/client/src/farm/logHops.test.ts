import { vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { LOG_SPREAD } from '../constants/wilds'
import { logHops } from './logHops'

const TRUNK = { base: vec2(100, 200), crown: vec2(300, 200) }

describe('logHops', () => {
  it('brings a big trunk apart into logs all along it, never in one heap', () => {
    const hops = logHops(TRUNK, 9, LOG_SPREAD.bigTree)
    const landings = hops.map(({ to }) => to.x).sort((a, b) => a - b)
    const gaps = landings.slice(1).map((x, i) => x - landings[i]!)
    expect(hops).toHaveLength(9)
    expect(Math.min(...gaps)).toBeGreaterThan(10)
    const reachOfFirst = Math.abs(hops[1]!.from.x - hops[0]!.from.x)
    expect(reachOfFirst).toBeGreaterThan((TRUNK.crown.x - TRUNK.base.x) / 4)
  })

  it('takes a lone log out of the middle', () => {
    const [hop] = logHops(TRUNK, 1, LOG_SPREAD.stormTrunk)
    expect(hop!.from.x).toBeGreaterThan(TRUNK.base.x)
    expect(hop!.from.x).toBeLessThan(TRUNK.crown.x)
  })
})
