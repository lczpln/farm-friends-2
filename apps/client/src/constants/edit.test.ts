import { atDensity } from '@ff2/shared'
import { expect, it } from 'vitest'
import { MOVE } from './edit'

it('times a lift, one snap, refusal, return and landing in art pixels and milliseconds', () => {
  expect(MOVE).toMatchObject({
    liftPx: 7,
    liftMs: 120,
    shadowScale: 0.8,
    snapMs: 60,
    edgePx: atDensity(24),
    tilesPerSecond: 6,
    faint: 0.55,
    bright: 0.8,
    pulseMs: 800,
    shakePx: 2,
    swings: 3,
    shakeMs: 240,
    returnMs: 250,
    dropMs: 120,
    squashMs: 80,
    scaleX: 1.1,
    scaleY: 0.9,
  })
})
