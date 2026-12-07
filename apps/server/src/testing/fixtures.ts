import { createPlayerDoc, defaultStarterLook, nameKey, type PlayerDoc } from '@ff2/shared'
import type { Database } from '../db/database'
import { farms, players, user } from '../db/schema'

export const FIXED_NOW = Date.UTC(2026, 11, 6, 12)

export function samplePlayerDoc(id: string): PlayerDoc {
  return createPlayerDoc({
    id,
    look: defaultStarterLook('homem'),
    farm: { name: `Sítio ${id}`, biome: 'rio', world: { x: 1, y: 2 } },
    spawn: { mapId: 'farm', x: 0, y: 0 },
    now: FIXED_NOW,
  })
}

/** Inserts the auth user, player and farm rows a player doc belongs to. */
export async function insertPlayerRows(db: Database, doc: PlayerDoc): Promise<void> {
  await db.insert(user).values({ id: doc.id, name: doc.id, email: `${doc.id}@example.test` })
  await db.insert(players).values({ id: doc.id, name: doc.id, nameKey: nameKey(doc.id), look: doc.look })
  await db.insert(farms).values({
    ownerId: doc.id,
    name: doc.farm.name,
    nameKey: nameKey(doc.farm.name),
    biome: doc.farm.biome,
    worldX: doc.farm.world.x,
    worldY: doc.farm.world.y,
  })
}
