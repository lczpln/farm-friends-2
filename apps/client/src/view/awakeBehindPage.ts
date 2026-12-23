import Phaser from 'phaser'

/** The members of the game this module touches, so the test needs no canvas. */
export interface SleepyGame {
  events: { emit: (event: string) => unknown }
  sound: { pauseOnBlur: boolean }
}

/**
 * A page shown inside the game (the wiki) takes the window's focus with the first touch. Phaser reads that as the
 * player leaving: the music stops and the loop counts every frame as 1/60 s. While such a page is open the game stays
 * awake, and still goes quiet when the whole page is hidden (another tab, another app). Returns what ends it.
 */
export function keepAwakeBehindPage(game: SleepyGame, win: Window = window): () => void {
  const { BLUR, FOCUS } = Phaser.Core.Events
  const doc = win.document
  const stay = () => {
    if (doc.visibilityState === 'visible') game.events.emit(FOCUS)
  }
  const follow = () => {
    const hidden = doc.visibilityState === 'hidden'
    // The sound manager pauses and resumes only while this is on.
    game.sound.pauseOnBlur = true
    game.events.emit(hidden ? BLUR : FOCUS)
    game.sound.pauseOnBlur = hidden
  }
  game.sound.pauseOnBlur = false
  win.addEventListener('blur', stay)
  doc.addEventListener('visibilitychange', follow)
  return () => {
    win.removeEventListener('blur', stay)
    doc.removeEventListener('visibilitychange', follow)
    game.sound.pauseOnBlur = true
    // The keys and the wheel come back to the game.
    win.focus()
  }
}
