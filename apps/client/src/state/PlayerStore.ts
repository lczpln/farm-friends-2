import type { PlayerDoc } from '@ff2/shared'
import type { GameClock } from './GameClock'

type Listener = () => void

/** Writes the doc somewhere durable (the browser offline); online the server keeps the truth and nothing is saved. */
export type SaveDoc = (doc: PlayerDoc) => void

/**
 * Holds the player doc the farm plays on (the truth while offline, the prediction online), tells the HUD when it
 * changes and saves it: at most every SAVE_INTERVAL_MS while dirty (the caller's timer calls flush) and when the
 * page hides.
 */
export class PlayerStore {
  private dirty = false
  private readonly listeners = new Set<Listener>()

  constructor(
    readonly doc: PlayerDoc,
    readonly clock: GameClock,
    private readonly save: SaveDoc | null,
  ) {}

  now(): number {
    return this.clock.now()
  }

  /** Call after any change to the doc. */
  changed(): void {
    this.dirty = true
    for (const listener of this.listeners) listener()
  }

  /** Marks the doc for saving without telling listeners (bookkeeping the HUD does not show). */
  touch(): void {
    this.dirty = true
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

  get isDirty(): boolean {
    return this.dirty
  }

  /** Saves if anything changed since the last save. */
  flush(): void {
    if (!this.dirty) return
    this.save?.(this.doc)
    this.dirty = false
  }
}
