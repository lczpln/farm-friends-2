import { describe, expect, it } from 'vitest'
import { shadowBoundsOf } from './PieceLayer'

describe('shadowBoundsOf', () => {
  it('returns undefined when there are no shadows', () => {
    expect(shadowBoundsOf([])).toBeUndefined()
  })

  it('computes the tight integer bounding box around stamped shadows', () => {
    const bounds = shadowBoundsOf([
      { frame: 'a_sombra', x: 100.2, y: 50.4, width: 40, height: 20, originX: 0.5, originY: 1 },
      { frame: 'b_sombra', x: -10.3, y: 80.6, width: 30, height: 10, originX: 0.5, originY: 0.5 },
    ])
    // a: x in [80.2, 120.2], y in [30.4, 50.4]
    // b: x in [-25.3, 4.7],  y in [75.6, 85.6]
    // union: x in [-26, 121] -> width 147; y in [30, 86] -> height 56
    expect(bounds).toEqual({ x: -26, y: 30, width: 147, height: 56 })
  })
})
