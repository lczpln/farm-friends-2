import type { Vec2 } from '@ff2/shared'
import { BUBBLE_ARC_RADIUS, BUBBLE_ARC_STEP, BUBBLE_LIST, BUBBLE_ROW_SPACING } from '../constants/interaction'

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

/** A level row centred above the anchor, its bubbles far enough apart that no badge reaches a neighbour (#649). */
export function layoutRow(anchor: Vec2, count: number, out: Vec2[]): Vec2[] {
  for (let i = 0; i < count; i++) {
    out[i]!.x = Math.round(anchor.x + (i - (count - 1) / 2) * BUBBLE_ROW_SPACING)
    out[i]!.y = Math.round(anchor.y - BUBBLE_ARC_RADIUS)
  }
  return out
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
