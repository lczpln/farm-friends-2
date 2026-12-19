import { MAIL_PAGE_SIZE, type ReadMail, upgradePlayerDoc, type PlayerDoc, type VersionedDoc } from '@ff2/shared'
import { and, desc, eq, sql } from 'drizzle-orm'
import { SAVE_CHUNK_SIZE } from '../config/constants'
import type { Database } from '../db/database'
import { playerDocs, readMail, worldDocs } from '../db/schema'
import type { StoreChanges, StorePersistence, StoreSnapshot } from './GameStore'

/** Reads a stored world doc of any known version as the current one (one upgrader per key). */
export type WorldDocUpgraders = Readonly<Record<string, (raw: unknown) => VersionedDoc>>

/**
 * Postgres storage for the GameStore.
 * - loadAll reads every doc once at boot and upgrades old versions in memory (they are saved upgraded on the
 *   player's next change).
 * - save writes one flush in a single transaction: doc upserts plus the mirror columns of players. Names are not
 *   mirrored: they are unique, so they change only through account operations that check the constraint.
 */
export function createPostgresPersistence(db: Database, worldUpgraders: WorldDocUpgraders = {}): StorePersistence {
  return {
    loadAll: () => loadAll(db, worldUpgraders),
    save: (changes) => save(db, changes),
    readMail: async (playerId, before) => {
      // Millisecond ties are common in old saves. Order ASCII ids the same way as the pending list.
      const key = sql`${readMail.id} collate "C"`
      const older = before
        ? sql`(${readMail.readAt}, ${key}) < (${new Date(before.readAt).toISOString()}::timestamptz, ${before.id})`
        : undefined
      const rows = await db
        .select()
        .from(readMail)
        .where(and(eq(readMail.playerId, playerId), older))
        .orderBy(desc(readMail.readAt), desc(key))
        .limit(MAIL_PAGE_SIZE + 1)
      return rows.map(
        (row) =>
          ({
            ...row.entry,
            id: row.id,
            kind: row.kind,
            receivedAt: row.receivedAt.getTime(),
            readAt: row.readAt.getTime(),
          }) as ReadMail,
      )
    },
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
    }

    const archive = changes.mail ?? []
    for (let start = 0; start < archive.length; start += SAVE_CHUNK_SIZE) {
      await tx
        .insert(readMail)
        .values(
          archive.slice(start, start + SAVE_CHUNK_SIZE).map(({ playerId, mail }) => {
            const { id, kind, receivedAt, readAt, ...entry } = mail
            return { playerId, id, kind, receivedAt: new Date(receivedAt), readAt: new Date(readAt), entry }
          }),
        )
        .onConflictDoNothing()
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
