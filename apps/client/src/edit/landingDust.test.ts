import { vec2, type MapPiece } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { LANDING_DUST } from '../constants/edit'
import { landingPuffs } from './landingDust'

const square = (tiles: number): MapPiece => ({
  id: 1,
  piece: 'any',
  position: vec2(10, 20),
  footprint: [vec2(10, 20), vec2(10 + tiles, 20), vec2(10 + tiles, 20 + tiles), vec2(10, 20 + tiles)],
})

describe('dust of what lands', () => {
  it('comes out along the two front edges, one for each square, never from behind', () => {
    const puffs = landingPuffs(square(2))
    expect(puffs).toHaveLength(4)
    expect(puffs.every(({ x, y }) => x === 12 || y === 22)).toBe(true)
  })

  it('comes out from under something smaller than a square too', () => {
    expect(landingPuffs(square(0.5))).toHaveLength(1)
  })

  it('spreads a few puffs along a wide thing', () => {
    const puffs = landingPuffs(square(12))
    expect(puffs.length).toBeLessThanOrEqual(LANDING_DUST.most)
    expect(puffs.some(({ x }) => x < 12)).toBe(true)
    expect(puffs.some(({ y }) => y < 23)).toBe(true)
  })
})
