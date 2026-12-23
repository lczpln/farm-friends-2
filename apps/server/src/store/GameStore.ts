import {
  MAIL_PAGE_SIZE,
  type MailPage,
  type ReadMail,
  type PlayerDoc,
  type PlayerId,
  type VersionedDoc,
} from '@ff2/shared'

/** What the store loads at boot. Docs are already upgraded to the current version. */
export interface StoreSnapshot {
  players: PlayerDoc[]
  worldDocs: Record<string, VersionedDoc>
}

/** What one flush writes: copies of every doc changed since the previous flush. */
export interface MailCursor {
  readAt: number
  id: string
}
export interface StoreChanges {
  mail?: { playerId: PlayerId; mail: ReadMail }[]
  players: PlayerDoc[]
  worldDocs: Record<string, VersionedDoc>
}

/** Durable storage behind the store. The store never talks to the database itself. */
export interface StorePersistence {
  loadAll: () => Promise<StoreSnapshot>
  readMail?: (id: PlayerId, before?: MailCursor) => Promise<ReadMail[]>
  save: (changes: StoreChanges) => Promise<void>
}

/**
 * The in-memory truth of the game. Actions (synchronous, from packages/shared) change docs in place and call
 * markPlayerDirty / markWorldDirty; flush() writes the dirty docs in one batch. Nothing writes through to the
 * database on an action, and rooms read and change docs only through this store.
 */
export class GameStore {
  private readonly pendingMail = new Map<PlayerId, ReadMail[]>()
  private readonly players = new Map<PlayerId, PlayerDoc>()
  private readonly worldDocs = new Map<string, VersionedDoc>()
  private readonly dirtyPlayers = new Set<PlayerId>()
  private readonly dirtyWorldDocs = new Set<string>()
  private readonly newPlayerListeners: ((doc: PlayerDoc) => void)[] = []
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
    for (const listener of this.newPlayerListeners) listener(doc)
  }

  /** Hears of every player whose farm was just made (never the ones loaded at boot). */
  onPlayerAdded(listener: (doc: PlayerDoc) => void): void {
    this.newPlayerListeners.push(listener)
  }

  markPlayerDirty(...ids: PlayerId[]): void {
    for (const id of ids) this.dirtyPlayers.add(id)
  }

  archive(id: PlayerId, entry: ReadMail): void {
    const waiting = this.pendingMail.get(id) ?? []
    waiting.push(entry)
    this.pendingMail.set(id, waiting)
    this.markPlayerDirty(id)
  }

  async readMail(id: PlayerId, before?: MailCursor): Promise<MailPage> {
    // Copy before awaiting SQL. A concurrent flush may remove these from memory or return them in both sets.
    const pending =
      this.pendingMail
        .get(id)
        ?.filter((m) => !before || m.readAt < before.readAt || (m.readAt === before.readAt && m.id < before.id)) ?? []
    const stored = (await this.persistence.readMail?.(id, before)) ?? []
    const unique = new Map([...pending, ...stored].map((m) => [m.id, m]))
    const sorted = [...unique.values()].sort((a, b) => b.readAt - a.readAt || (a.id < b.id ? 1 : -1))
    const entries = sorted.slice(0, MAIL_PAGE_SIZE)
    const last = entries.at(-1)
    return { entries, next: last && sorted.length > entries.length ? last.readAt + ':' + last.id : null }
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
    for (const doc of snapshot.players) {
      this.players.set(doc.id, doc)
      for (const letter of doc.mailbox) {
        if (letter.readAt !== null && !letter.attachments) this.archive(doc.id, { ...letter, readAt: letter.readAt })
      }
      doc.mailbox = doc.mailbox.filter((letter) => letter.readAt === null || !!letter.attachments)
    }
    if (this.pendingMail.size) await this.flush()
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

    const batch = new Map([...this.pendingMail].map(([id, mail]) => [id, mail.length]))
    if (batch.size)
      changes.mail = [...this.pendingMail].flatMap(([playerId, entries]) => entries.map((mail) => ({ playerId, mail })))
    try {
      await this.persistence.save(changes)
      for (const [id, count] of batch) {
        const entries = this.pendingMail.get(id)!
        entries.splice(0, count)
        if (!entries.length) this.pendingMail.delete(id)
      }
    } catch (error) {
      for (const id of playerIds) this.dirtyPlayers.add(id)
      for (const key of worldKeys) this.dirtyWorldDocs.add(key)
      throw error
    }
    return changes.players.length + Object.keys(changes.worldDocs).length
  }
}
