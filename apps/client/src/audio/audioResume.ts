import { AUDIO_NEEDS_RESUME_STATES, RESUME_GESTURES } from '../constants/resume'

/** The Web Audio context members this module touches. */
export interface ResumableContext {
  state: string
  resume: () => Promise<void>
  addEventListener: (type: 'statechange', listener: () => void) => void
}

/**
 * Phaser resumes a suspended context only on its first touch and on window `focus`, which phones often never send
 * (#421). Resume it on every touch for the whole game, and once when the system suspends or interrupts it while the
 * page is visible. A refused `resume()` is ignored: the next touch tries again.
 */
export function keepAudioRunning(context: ResumableContext, doc: Document = document): void {
  const resume = () => {
    if (!AUDIO_NEEDS_RESUME_STATES.includes(context.state)) return
    context.resume().catch(() => undefined)
  }
  resumeOnInteraction(resume, doc)
  context.addEventListener('statechange', () => {
    if (doc.visibilityState === 'visible') resume()
  })
}

/** The gesture that lets the game play audio can also unblock an incoming voice. */
export function resumeOnInteraction(resume: () => void, doc: Document = document): void {
  for (const gesture of RESUME_GESTURES) doc.addEventListener(gesture, resume, { capture: true, passive: true })
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'visible') resume()
  })
}
