import { resumeOnInteraction } from './resumeOnInteraction'

/** The browser's screen lock members this module touches. */
export interface AwakeLock {
  released: boolean
}
export interface AwakeLocks {
  request: (type: 'screen') => Promise<AwakeLock>
}

/**
 * Keeps the phone's screen on while the game is in view, on every screen of it (Lucas 2026-12-31). The browser lets go
 * of the lock by itself when the page is hidden, and may refuse it (battery saver, or an iPhone waiting for a touch),
 * so it is asked for again as the page comes back and at every touch while it is not held. A browser without the API
 * leaves the screen as the phone has it.
 */
export function keepScreenAwake(locks: AwakeLocks | undefined = navigator.wakeLock, doc: Document = document): void {
  if (!locks) return
  let lock: AwakeLock | null = null
  let isAsking = false
  const ask = async () => {
    if (isAsking || (lock && !lock.released)) return
    isAsking = true
    try {
      lock = await locks.request('screen')
    } catch {
      // Refused for now: the next touch asks again.
    } finally {
      isAsking = false
    }
  }
  resumeOnInteraction(() => void ask(), doc)
  void ask()
}
