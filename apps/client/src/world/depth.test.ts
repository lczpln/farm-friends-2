import { tileToWorld, vec2, type MapPiece } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { depthOfFoot, pieceSortY, sortYOfDepth } from './depth'

const piece = (footprint: MapPiece['footprint']): MapPiece => ({
  id: 1,
  piece: 'forja',
  position: vec2(10, 10),
  footprint,
})

describe('piece depth', () => {
  it('sorts a piece without a footprint at its foot', () => {
    expect(pieceSortY(piece([]))).toBe(tileToWorld(10, 10, vec2()).y)
  })

  it('sorts a piece at the middle of its footprint, even when its foot is off the middle', () => {
    const footprint = [vec2(10, 10), vec2(13, 10), vec2(13, 11), vec2(10, 11)]
    expect(pieceSortY(piece(footprint))).toBe(tileToWorld(11.5, 10.5, vec2()).y)
    // A farmer just behind the lean-to (in front of the foot, behind the footprint's middle) draws behind it.
    const farmerY = tileToWorld(10.5, 10.2, vec2()).y
    expect(farmerY).toBeGreaterThan(tileToWorld(10, 10, vec2()).y)
    expect(farmerY).toBeLessThan(pieceSortY(piece(footprint)))
  })

  it('reads back the sort y from a depth', () => {
    expect(sortYOfDepth(depthOfFoot(123))).toBe(123)
  })
})
