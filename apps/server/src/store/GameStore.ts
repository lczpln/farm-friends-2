import type { PlayerDoc, PlayerId, VersionedDoc } from '@ff2/shared'

/** What the store loads at boot. Docs are already upgraded to the current version. */
export interface StoreSnapshot {
  players: PlayerDoc[]
  worldDocs: Record<string, VersionedDoc>
}

/** What one flush writes: copies of every doc changed since the previous flush. */
export interface StoreChanges {
  players: PlayerDoc[]
  worldDocs: Record<string, VersionedDoc>
}

/** Durable storage behind the store. The store never talks to the database itself. */
export interface StorePersistence {
  loadAll: () => Promise<StoreSnapshot>
  save: (changes: StoreChanges) => Promise<void>
}

/**
 * The in-memory truth of the game. Actions (synchronous, from packages/shared) change docs in place and call
 * markPlayerDirty / markWorldDirty; flush() writes the dirty docs in one batch. Nothing writes through to the
 * database on an action, and rooms read and change docs only through this store.
 */
export class GameStore {
  private readonly players = new Map<PlayerId, PlayerDoc>()
  private readonly worldDocs = new Map<string, VersionedDoc>()
  private readonly dirtyPlayers = new Set<PlayerId>()
  private readonly dirtyWorldDocs = new Set<string>()
  private hydrating: Promise<void> | null = null
  private flushing: Promise<number> | null = null

  constructor(private readonly persistence: StorePersistence) {}

  /** Loads every doc into memory. Safe to call again; loads once. */
  hydrate(): Promise<void> {
    this.hydrating ??= this.load().catch((error: unknown) => {
      this.hydrating = null
      throw error
    })
    return this.hydrating
  }

  getPlayer(id: PlayerId): PlayerDoc | undefined {
    return this.players.get(id)
  }

  /** Every player's doc in memory (boot-time passes such as the world move of #299). */
  allPlayers(): IterableIterator<PlayerDoc> {
    return this.players.values()
  }

  /** Adds a new player's doc and schedules it for the next flush. */
  addPlayer(doc: PlayerDoc): void {
    this.players.set(doc.id, doc)
    this.dirtyPlayers.add(doc.id)
  }

  markPlayerDirty(...ids: PlayerId[]): void {
    for (const id of ids) this.dirtyPlayers.add(id)
  }

  getWorldDoc<Doc extends VersionedDoc>(key: string): Doc | undefined {
    return this.worldDocs.get(key) as Doc | undefined
  }

  setWorldDoc(key: string, doc: VersionedDoc): void {
    this.worldDocs.set(key, doc)
    this.dirtyWorldDocs.add(key)
  }

  markWorldDirty(key: string): void {
    this.dirtyWorldDocs.add(key)
  }

  get playerCount(): number {
    return this.players.size
  }

  get dirtyCount(): number {
    return this.dirtyPlayers.size + this.dirtyWorldDocs.size
  }

  /**
   * Saves every dirty doc. Never runs two saves at once; a failed save puts its docs back in the dirty sets.
   * Resolves with the number of docs written.
   */
  async flush(): Promise<number> {
    while (this.flushing) await this.flushing.catch(() => undefined)
    if (this.dirtyCount === 0) return 0
    this.flushing = this.saveDirty().finally(() => {
      this.flushing = null
    })
    return this.flushing
  }

  private async load(): Promise<void> {
    const snapshot = await this.persistence.loadAll()
    for (const doc of snapshot.players) this.players.set(doc.id, doc)
    for (const [key, doc] of Object.entries(snapshot.worldDocs)) this.worldDocs.set(key, doc)
  }

  private async saveDirty(): Promise<number> {
    const playerIds = [...this.dirtyPlayers]
    const worldKeys = [...this.dirtyWorldDocs]
    this.dirtyPlayers.clear()
    this.dirtyWorldDocs.clear()

    // Copied synchronously: no action runs between these lines, so every doc is consistent, and changes made
    // while the save is in flight go to the next flush.
    const changes: StoreChanges = { players: [], worldDocs: {} }
    for (const id of playerIds) {
      const doc = this.players.get(id)
      if (doc) changes.players.push(structuredClone(doc))
    }
    for (const key of worldKeys) {
      const doc = this.worldDocs.get(key)
      if (doc) changes.worldDocs[key] = structuredClone(doc)
    }

    try {
      await this.persistence.save(changes)
    } catch (error) {
      for (const id of playerIds) this.dirtyPlayers.add(id)
      for (const key of worldKeys) this.dirtyWorldDocs.add(key)
      throw error
    }
    return changes.players.length + Object.keys(changes.worldDocs).length
  }
}
