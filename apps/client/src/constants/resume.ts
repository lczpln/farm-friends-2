/** Events that count as the player touching the game: each one may bring back what a phone suspended (#421, #427). */
export const RESUME_GESTURES = ['pointerdown', 'touchend', 'keydown'] as const

/** States of a Web Audio context that need a `resume()` (iOS reports `interrupted`, which the DOM typings lack). */
export const AUDIO_NEEDS_RESUME_STATES: readonly string[] = ['suspended', 'interrupted']
