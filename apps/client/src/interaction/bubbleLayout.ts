import type { Vec2 } from '@ff2/shared'
import { BUBBLE_ARC_RADIUS, BUBBLE_ARC_STEP, BUBBLE_LIST } from '../constants/interaction'

/**
 * Centres of `count` bubbles around an anchor: one straight above it, several on an arc centred above it.
 * Writes into `out` (which must hold `count` points) and returns it.
 */
export function layoutBubbles(anchor: Vec2, count: number, out: Vec2[]): Vec2[] {
  for (let i = 0; i < count; i++) {
    const { x, y } = arcOffset(count, i)
    out[i]!.x = Math.round(anchor.x + x)
    out[i]!.y = Math.round(anchor.y + y)
  }
  return out
}

/** From the anchor to a place of an arc of `count`; `place` may lie between two places, or past the ends. */
function arcOffset(count: number, place: number): Vec2 {
  // Angle from straight up, clockwise.
  const angle = (place - (count - 1) / 2) * BUBBLE_ARC_STEP
  return { x: Math.sin(angle) * BUBBLE_ARC_RADIUS, y: -Math.cos(angle) * BUBBLE_ARC_RADIUS }
}

/**
 * A bubble riding an arc of `count` places as it turns: how far it is from its own place `home` when it stands at
 * `place`, and its size. It comes out from under the last place, and shrinks away past the first.
 */
export function wheelSeat(count: number, home: number, place: number): { dx: number; dy: number; scale: number } {
  const at = arcOffset(count, place)
  const rest = arcOffset(count, home)
  const scale = Math.max(0, Math.min(1, place + 1, count - 1 - place))
  return { dx: Math.round(at.x - rest.x), dy: Math.round(at.y - rest.y), scale }
}

/**
 * A list above the anchor (#649): the first bubble is a disc (walk) at its left, level with the lowest row; the others
 * are rows stacked upwards, read from top to bottom.
 */
export function layoutList(anchor: Vec2, count: number, out: Vec2[]): Vec2[] {
  const bottom = Math.round(anchor.y - BUBBLE_ARC_RADIUS)
  if (count > 0) {
    out[0]!.x = Math.round(anchor.x - BUBBLE_LIST.walkOffset)
    out[0]!.y = bottom
  }
  for (let i = 1; i < count; i++) {
    out[i]!.x = Math.round(anchor.x)
    out[i]!.y = bottom - (count - 1 - i) * BUBBLE_LIST.rowStep
  }
  return out
}
