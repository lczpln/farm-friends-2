import { RESUME_GESTURES } from '../constants/resume'

/** The few members of the game this module touches, so the test needs no Phaser. */
export interface FocusableGame {
  hasFocus: boolean
  loop: { inFocus: boolean; focus: () => void }
}

/**
 * On a phone, minimizing fires window `blur` but coming back often fires no `focus`, so Phaser's loop stays "out of
 * focus" for the session and clamps every frame to 16.67 ms: below 60 fps the whole game runs in slow motion (#427).
 * Give the loop its focus back when the page is visible again or the player touches it. Does not emit Phaser's FOCUS
 * event, which would also reach the sound manager (that is `audioResume`'s job).
 */
export function keepLoopFocused(game: FocusableGame, doc: Document = document): void {
  const refocus = () => {
    if (game.loop.inFocus) return
    game.loop.focus()
    game.hasFocus = true
  }
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'visible') refocus()
  })
  for (const gesture of RESUME_GESTURES) doc.addEventListener(gesture, refocus, { capture: true, passive: true })
}
