import type { Vec2 } from '@ff2/shared'
import { BUBBLE_ARC_RADIUS, BUBBLE_ARC_STEP } from '../constants/interaction'

/**
 * Centres of `count` bubbles around an anchor: one straight above it, several on an arc centred above it.
 * Writes into `out` (which must hold `count` points) and returns it.
 */
export function layoutBubbles(anchor: Vec2, count: number, out: Vec2[]): Vec2[] {
  const firstAngle = -((count - 1) * BUBBLE_ARC_STEP) / 2
  for (let i = 0; i < count; i++) {
    // Angle from straight up, clockwise.
    const angle = firstAngle + i * BUBBLE_ARC_STEP
    out[i]!.x = Math.round(anchor.x + Math.sin(angle) * BUBBLE_ARC_RADIUS)
    out[i]!.y = Math.round(anchor.y - Math.cos(angle) * BUBBLE_ARC_RADIUS)
  }
  return out
}
