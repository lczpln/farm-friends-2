import { RESUME_GESTURES } from '../constants/resume'

/** Runs `resume` at every touch and whenever the page is seen again: how the game brings back what a phone suspended. */
export function resumeOnInteraction(resume: () => void, doc: Document = document): void {
  for (const gesture of RESUME_GESTURES) doc.addEventListener(gesture, resume, { capture: true, passive: true })
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'visible') resume()
  })
}
