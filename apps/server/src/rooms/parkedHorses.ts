import { goesHomeAlone, stableHorse, waitingPlace, type EpochMs, type PlayerId } from '@ff2/shared'
import type { GameStore } from '../store/GameStore'

/**
 * Where every player's horse waits in the whole world (#888), their owner playing or not. A map has many copies, and a
 * horse called or ridden away on one map must leave the others at once, so every room hears of each change here.
 */
export class ParkedHorses {
  private readonly mapOf = new Map<PlayerId, string>()
  private readonly byMap = new Map<string, Set<PlayerId>>()
  private readonly listeners = new Set<(ownerId: PlayerId) => void>()

  constructor(private readonly store: GameStore) {
    for (const { id } of store.allPlayers()) this.keep(id)
  }

  /** The returned function stops listening (the room closed). */
  listen(listener: (ownerId: PlayerId) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Whose horses wait on a map. */
  on(map: string): ReadonlySet<PlayerId> {
    return this.byMap.get(map) ?? new Set()
  }

  /** The player's horses changed in their doc: saves it and tells every room. */
  changed(ownerId: PlayerId): void {
    this.store.markPlayerDirty(ownerId)
    this.keep(ownerId)
    for (const listener of this.listeners) listener(ownerId)
  }

  /** The horses of who stopped playing go back to the stable, so the maps do not fill up with them. */
  sendHome(now: EpochMs): void {
    for (const ownerId of [...this.mapOf.keys()]) {
      const doc = this.store.getPlayer(ownerId)
      if (!doc || !goesHomeAlone(doc, now)) continue
      stableHorse(doc)
      this.changed(ownerId)
    }
  }

  private keep(ownerId: PlayerId): void {
    const doc = this.store.getPlayer(ownerId)
    const map = doc && waitingPlace(doc)?.mapId
    const before = this.mapOf.get(ownerId)
    if (map === before) return
    if (before !== undefined) this.byMap.get(before)?.delete(ownerId)
    if (map === undefined) {
      this.mapOf.delete(ownerId)
      return
    }
    this.mapOf.set(ownerId, map)
    const waiting = this.byMap.get(map) ?? new Set()
    this.byMap.set(map, waiting.add(ownerId))
  }
}

const parkedOf = new WeakMap<GameStore, ParkedHorses>()

/** The one of this server, made from the store the first time a room asks. */
export function parkedHorsesOf(store: GameStore): ParkedHorses {
  const known = parkedOf.get(store)
  if (known) return known
  const parked = new ParkedHorses(store)
  parkedOf.set(store, parked)
  return parked
}
