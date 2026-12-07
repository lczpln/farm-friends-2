import type { PlayerDoc } from '@ff2/shared'
import type { GameClock } from './GameClock'

type Listener = () => void

/**
 * Holds the player doc the farm shows (the prediction of the server's doc; the server keeps the truth and nothing is
 * saved in the browser) and tells the HUD when it changes.
 */
export class PlayerStore {
  private readonly listeners = new Set<Listener>()

  constructor(
    readonly doc: PlayerDoc,
    readonly clock: GameClock,
  ) {}

  now(): number {
    return this.clock.now()
  }

  /** Call after any change to the doc. */
  changed(): void {
    for (const listener of this.listeners) listener()
  }

  onChange(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /**
   * Calls `listener` with a value picked from the doc whenever it changes (compared with ===), so a widget redraws
   * only for its own value. Returns the way to stop watching.
   */
  watch<T>(select: (doc: PlayerDoc) => T, listener: (value: T, previous: T) => void): () => void {
    let previous = select(this.doc)
    return this.onChange(() => {
      const value = select(this.doc)
      if (value === previous) return
      const before = previous
      previous = value
      listener(value, before)
    })
  }
}
