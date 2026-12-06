import { upgradePlayerDoc, type PlayerDoc, type VersionedDoc } from '@ff2/shared'
import { sql } from 'drizzle-orm'
import { SAVE_CHUNK_SIZE } from '../config/constants'
import type { Database } from '../db/database'
import { playerDocs, worldDocs } from '../db/schema'
import type { StoreChanges, StorePersistence, StoreSnapshot } from './GameStore'

/** Reads a stored world doc of any known version as the current one (one upgrader per key). */
export type WorldDocUpgraders = Readonly<Record<string, (raw: unknown) => VersionedDoc>>

/**
 * Postgres storage for the GameStore.
 * - loadAll reads every doc once at boot and upgrades old versions in memory (they are saved upgraded on the
 *   player's next change).
 * - save writes one flush in a single transaction: doc upserts plus the mirror columns of players and farms.
 */
export function createPostgresPersistence(db: Database, worldUpgraders: WorldDocUpgraders = {}): StorePersistence {
  return {
    loadAll: () => loadAll(db, worldUpgraders),
    save: (changes) => save(db, changes),
  }
}

async function loadAll(db: Database, worldUpgraders: WorldDocUpgraders): Promise<StoreSnapshot> {
  const [playerRows, worldRows] = await Promise.all([
    db.select({ doc: playerDocs.doc }).from(playerDocs),
    db.select({ key: worldDocs.key, doc: worldDocs.doc }).from(worldDocs),
  ])

  const snapshot: StoreSnapshot = { players: playerRows.map((row) => upgradePlayerDoc(row.doc)), worldDocs: {} }
  for (const row of worldRows) {
    const upgrade = worldUpgraders[row.key]
    if (!upgrade) throw new Error(`world doc "${row.key}" has no upgrader registered`)
    snapshot.worldDocs[row.key] = upgrade(row.doc)
  }
  return snapshot
}

async function save(db: Database, changes: StoreChanges): Promise<void> {
  const worldEntries = Object.entries(changes.worldDocs)
  if (changes.players.length === 0 && worldEntries.length === 0) return

  const now = new Date()
  await db.transaction(async (tx) => {
    for (let start = 0; start < changes.players.length; start += SAVE_CHUNK_SIZE) {
      const chunk = changes.players.slice(start, start + SAVE_CHUNK_SIZE)
      await tx
        .insert(playerDocs)
        .values(chunk.map((doc) => ({ playerId: doc.id, version: doc.v, doc, updatedAt: now })))
        .onConflictDoUpdate({
          target: playerDocs.playerId,
          set: { version: sql`excluded.version`, doc: sql`excluded.doc`, updatedAt: sql`excluded.updated_at` },
        })
      await tx.execute(mirrorPlayers(chunk))
      await tx.execute(mirrorFarms(chunk))
    }

    if (worldEntries.length > 0) {
      await tx
        .insert(worldDocs)
        .values(worldEntries.map(([key, doc]) => ({ key, version: doc.v, doc, updatedAt: now })))
        .onConflictDoUpdate({
          target: worldDocs.key,
          set: { version: sql`excluded.version`, doc: sql`excluded.doc`, updatedAt: sql`excluded.updated_at` },
        })
    }
  })
}

/** Copies the doc fields that SQL reads use (rankings, profiles, admin) into players, one UPDATE per chunk. */
function mirrorPlayers(chunk: PlayerDoc[]) {
  const rows = chunk.map(
    (doc) =>
      sql`(${doc.id}::text, ${doc.progress.level}::int, ${doc.reputation}::int, ${JSON.stringify(doc.look)}::jsonb)`,
  )
  return sql`
    UPDATE players AS p
    SET level = v.level, reputation = v.reputation, look = v.look, updated_at = now()
    FROM (VALUES ${sql.join(rows, sql`, `)}) AS v(id, level, reputation, look)
    WHERE p.id = v.id`
}

/** Keeps farms.name in step with the doc (the farm name is the only mutable farm column). */
function mirrorFarms(chunk: PlayerDoc[]) {
  const rows = chunk.map((doc) => sql`(${doc.id}::text, ${doc.farm.name}::text)`)
  return sql`
    UPDATE farms AS f
    SET name = v.name
    FROM (VALUES ${sql.join(rows, sql`, `)}) AS v(id, name)
    WHERE f.owner_id = v.id AND f.name IS DISTINCT FROM v.name`
}
