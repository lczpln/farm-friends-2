/** Keyboard bindings on desktop. Phone taps: on the ground to walk, on a thing to open its action bubbles. */
export const MOVE_KEYS = {
  up: ['W', 'UP'],
  down: ['S', 'DOWN'],
  left: ['A', 'LEFT'],
  right: ['D', 'RIGHT'],
} as const
export const ACTION_KEYS = ['E', 'SPACE'] as const

/** A pointer that travels further than this (screen px) between down and up is not a tap. */
export const TAP_MAX_TRAVEL_PX = 12
