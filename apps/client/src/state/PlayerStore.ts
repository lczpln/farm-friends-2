import type { PlayerDoc } from '@ff2/shared'
import type { KeyValueStore } from '../account/LocalAccountGateway'
import { saveLocalPlayer } from './localPlayerSave'
import type { GameClock } from './GameClock'

type Listener = () => void

/**
 * Holds the player doc the farm plays on (the truth while offline), tells the HUD when it changes and saves it:
 * at most every SAVE_INTERVAL_MS while dirty (the caller's timer calls flush) and when the page hides.
 */
export class PlayerStore {
  private dirty = false
  private readonly listeners = new Set<Listener>()

  constructor(
    readonly doc: PlayerDoc,
    readonly clock: GameClock,
    private readonly storage: KeyValueStore,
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

  get isDirty(): boolean {
    return this.dirty
  }

  /** Saves if anything changed since the last save. */
  flush(): void {
    if (!this.dirty) return
    saveLocalPlayer(this.storage, this.doc)
    this.dirty = false
  }
}
