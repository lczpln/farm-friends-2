import { atDensity } from '@ff2/shared'
/** Keyboard bindings on desktop. Phone taps: on the ground to walk, on a thing to open its action bubbles. */
export const MOVE_KEYS = {
  up: ['W', 'UP'],
  down: ['S', 'DOWN'],
  left: ['A', 'LEFT'],
  right: ['D', 'RIGHT'],
} as const
export const ACTION_KEYS = ['E', 'SPACE'] as const

/** A pointer that travels further than this (art px, about 2 mm on a phone) is a drag, not a tap. */
export const TAP_MAX_TRAVEL_ART_PX = atDensity(4)
