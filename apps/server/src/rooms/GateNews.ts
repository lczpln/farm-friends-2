import type { PlayerId } from '@ff2/shared'

/**
 * Tells every open trail that what stands at a farm's gate changed, its stall or what is tied to the gate: a farm has
 * its gate on each of them.
 */
export class GateNews {
  private readonly listeners = new Set<(ownerId: PlayerId) => void>()

  /** The returned function stops listening (the trail closed). */
  listen(listener: (ownerId: PlayerId) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  changed(ownerId: PlayerId): void {
    for (const listener of this.listeners) listener(ownerId)
  }
}
