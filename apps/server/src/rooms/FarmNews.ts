import type { PlayerId } from '@ff2/shared'

/** Tells the open rooms that show a farm, or its gate, that something of it changed somewhere else. */
export class FarmNews {
  private readonly listeners = new Set<(ownerId: PlayerId) => void>()

  /** The returned function stops listening (the room closed). */
  listen(listener: (ownerId: PlayerId) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  changed(ownerId: PlayerId): void {
    for (const listener of this.listeners) listener(ownerId)
  }
}
