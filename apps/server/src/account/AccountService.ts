import {
  createPlayerDoc,
  isStarterLook,
  rollBiome,
  validateFarmName,
  type Biome,
  type CharacterLook,
  type FarmNameProblem,
  type Location,
} from '@ff2/shared'
import { eq } from 'drizzle-orm'
import type { Database } from '../db/database'
import { farms, playerDocs, players } from '../db/schema'
import type { GameStore } from '../store/GameStore'
import { placeFarm } from './worldPlacement'

export interface Profile {
  character: CharacterLook | null
  farm: { name: string; biome: Biome } | null
}

/** Why an account request was refused; the HTTP layer turns each into a status code. */
export type AccountRefusal =
  | { refused: 'personagem-invalido' }
  | { refused: 'nome-invalido'; problem: FarmNameProblem }
  | { refused: 'sem-personagem' }
  | { refused: 'fazenda-existe' }

export type AccountResult<T> = { ok: true; value: T } | { ok: false; refusal: AccountRefusal }

export interface AccountServiceDeps {
  db: Database
  store: GameStore
  /** Where a new farmer wakes up (the farm map's start spawn). */
  spawn: Location
  random01?: () => number
  now?: () => number
}

/**
 * Onboarding: save the character, then create the farm (the biome is rolled here, never by the client).
 * These are account operations, not game actions: the player row and the farm row are written once when they
 * are created. From farm creation on, the PlayerDoc in the GameStore is the truth and later look changes go to
 * the doc (flushed like any change).
 */
export class AccountService {
  private readonly creating = new Set<string>()
  private readonly random01: () => number
  private readonly now: () => number

  constructor(private readonly deps: AccountServiceDeps) {
    this.random01 = deps.random01 ?? Math.random
    this.now = deps.now ?? Date.now
  }

  async getProfile(userId: string): Promise<Profile> {
    const doc = this.deps.store.getPlayer(userId)
    if (doc) return { character: doc.look, farm: { name: doc.farm.name, biome: doc.farm.biome } }
    const [row] = await this.deps.db.select({ look: players.look }).from(players).where(eq(players.id, userId))
    return { character: row?.look ?? null, farm: null }
  }

  async saveCharacter(userId: string, look: unknown): Promise<AccountResult<CharacterLook>> {
    if (!isStarterLook(look)) return { ok: false, refusal: { refused: 'personagem-invalido' } }
    const doc = this.deps.store.getPlayer(userId)
    if (doc) {
      doc.look = look
      this.deps.store.markPlayerDirty(userId)
    } else {
      await this.deps.db
        .insert(players)
        .values({ id: userId, look })
        .onConflictDoUpdate({ target: players.id, set: { look, updatedAt: new Date() } })
    }
    return { ok: true, value: look }
  }

  async createFarm(userId: string, rawName: unknown): Promise<AccountResult<{ name: string; biome: Biome }>> {
    const check = validateFarmName(typeof rawName === 'string' ? rawName : '')
    if (!check.ok) return { ok: false, refusal: { refused: 'nome-invalido', problem: check.problem } }
    if (this.deps.store.getPlayer(userId) || this.creating.has(userId))
      return { ok: false, refusal: { refused: 'fazenda-existe' } }

    this.creating.add(userId)
    try {
      const [row] = await this.deps.db.select({ look: players.look }).from(players).where(eq(players.id, userId))
      if (!row) return { ok: false, refusal: { refused: 'sem-personagem' } }

      const biome = rollBiome(this.random01())
      const doc = createPlayerDoc({
        id: userId,
        look: row.look,
        farm: { name: check.name, biome, world: placeFarm(biome, this.random01) },
        spawn: this.deps.spawn,
        now: this.now(),
      })
      const inserted = await this.deps.db.transaction(async (tx) => {
        const created = await tx
          .insert(farms)
          .values({ ownerId: userId, name: doc.farm.name, biome, worldX: doc.farm.world.x, worldY: doc.farm.world.y })
          .onConflictDoNothing()
          .returning({ ownerId: farms.ownerId })
        if (created.length === 0) return false
        await tx.insert(playerDocs).values({ playerId: userId, version: doc.v, doc })
        return true
      })
      if (!inserted) return { ok: false, refusal: { refused: 'fazenda-existe' } }

      this.deps.store.addPlayer(doc)
      return { ok: true, value: { name: doc.farm.name, biome } }
    } finally {
      this.creating.delete(userId)
    }
  }
}
