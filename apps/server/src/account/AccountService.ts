import {
  createPlayerDoc,
  giveStarterKit,
  isStarterLook,
  nameKey,
  rollBiome,
  validateCharacterName,
  validateFarmName,
  placeFarm,
  WORLD_VERSION,
  type Biome,
  type CharacterLook,
  type FarmNameProblem,
  type Location,
  type PlayerDoc,
  type WorldPoint,
} from '@ff2/shared'
import { eq } from 'drizzle-orm'
import type { Database } from '../db/database'
import { farms, playerDocs, players } from '../db/schema'
import { isUniqueViolation } from '../db/uniqueViolation'
import type { GameStore } from '../store/GameStore'
import { takenFarmPoints } from './worldPlacement'

export interface Profile {
  character: CharacterLook | null
  characterName: string | null
  farm: { name: string; biome: Biome } | null
}

/** Why an account request was refused; the HTTP layer turns each into a status code. */
export type AccountRefusal =
  | { refused: 'personagem-invalido' }
  | { refused: 'nome-em-uso' }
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
  /** Points of farms being created right now (not in the farms table yet), so two new farms never share one. */
  private readonly placing: WorldPoint[] = []
  private readonly random01: () => number
  private readonly now: () => number

  constructor(private readonly deps: AccountServiceDeps) {
    this.random01 = deps.random01 ?? Math.random
    this.now = deps.now ?? Date.now
  }

  async getProfile(userId: string): Promise<Profile> {
    const [row] = await this.deps.db
      .select({ name: players.name, look: players.look })
      .from(players)
      .where(eq(players.id, userId))
    const doc = this.deps.store.getPlayer(userId)
    return {
      character: doc?.look ?? row?.look ?? null,
      characterName: row?.name ?? null,
      farm: doc ? { name: doc.farm.name, biome: doc.farm.biome } : null,
    }
  }

  /** Saves the name and look. The name is the player's identity (relational, unique); the look goes to the doc. */
  async saveCharacter(userId: string, rawName: unknown, look: unknown): Promise<AccountResult<CharacterLook>> {
    const check = validateCharacterName(typeof rawName === 'string' ? rawName : '')
    if (!check.ok) return { ok: false, refusal: { refused: 'nome-invalido', problem: check.problem } }
    if (!isStarterLook(look)) return { ok: false, refusal: { refused: 'personagem-invalido' } }

    const name = check.name
    const key = nameKey(name)
    try {
      await this.deps.db
        .insert(players)
        .values({ id: userId, name, nameKey: key, look })
        .onConflictDoUpdate({ target: players.id, set: { name, nameKey: key, look, updatedAt: new Date() } })
    } catch (error) {
      if (isUniqueViolation(error)) return { ok: false, refusal: { refused: 'nome-em-uso' } }
      throw error
    }
    const doc = this.deps.store.getPlayer(userId)
    if (doc) {
      doc.look = look
      this.deps.store.markPlayerDirty(userId)
    }
    return { ok: true, value: look }
  }

  async createFarm(userId: string, rawName: unknown): Promise<AccountResult<{ name: string; biome: Biome }>> {
    const check = validateFarmName(typeof rawName === 'string' ? rawName : '')
    if (!check.ok) return { ok: false, refusal: { refused: 'nome-invalido', problem: check.problem } }
    if (this.deps.store.getPlayer(userId) || this.creating.has(userId))
      return { ok: false, refusal: { refused: 'fazenda-existe' } }

    this.creating.add(userId)
    let placed: WorldPoint | undefined
    try {
      const [row] = await this.deps.db.select({ look: players.look }).from(players).where(eq(players.id, userId))
      if (!row) return { ok: false, refusal: { refused: 'sem-personagem' } }

      const biome = rollBiome(this.random01())
      const taken = [...(await takenFarmPoints(this.deps.db)), ...this.placing]
      const world = placeFarm(biome, taken)
      this.placing.push(world)
      placed = world
      const doc = createPlayerDoc({
        id: userId,
        look: row.look,
        farm: { name: check.name, biome, world, worldVersion: WORLD_VERSION },
        spawn: this.deps.spawn,
        now: this.now(),
      })
      giveStarterKit(doc)
      const refusal = await this.insertFarm(userId, doc)
      if (refusal) return { ok: false, refusal }

      this.deps.store.addPlayer(doc)
      return { ok: true, value: { name: doc.farm.name, biome } }
    } finally {
      this.creating.delete(userId)
      if (placed) this.placing.splice(this.placing.indexOf(placed), 1)
    }
  }

  /** Writes the farm row and the first doc together; refuses a second farm or a name already taken. */
  private async insertFarm(userId: string, doc: PlayerDoc): Promise<AccountRefusal | null> {
    const { name, biome, world } = doc.farm
    return this.deps.db.transaction(async (tx) => {
      const created = await tx
        .insert(farms)
        .values({ ownerId: userId, name, nameKey: nameKey(name), biome, worldX: world.x, worldY: world.y })
        .onConflictDoNothing()
        .returning({ ownerId: farms.ownerId })
      if (created.length === 0) {
        const [own] = await tx.select({ ownerId: farms.ownerId }).from(farms).where(eq(farms.ownerId, userId))
        return own ? { refused: 'fazenda-existe' } : { refused: 'nome-em-uso' }
      }
      await tx.insert(playerDocs).values({ playerId: userId, version: doc.v, doc })
      return null
    })
  }
}
