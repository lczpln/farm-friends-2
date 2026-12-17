import { relocateOldFarms, type PlayerDoc, type WorldPoint } from '@ff2/shared'
import { eq } from 'drizzle-orm'
import type { Database } from '../db/database'
import { farms } from '../db/schema'
import type { GameStore } from '../store/GameStore'

/** Every farm's world point (the farms table mirrors `doc.farm.world`), for placing a new farm around them. */
export async function takenFarmPoints(db: Database): Promise<WorldPoint[]> {
  const rows = await db.select({ x: farms.worldX, y: farms.worldY }).from(farms)
  return rows.map((row) => ({ x: row.x, y: row.y }))
}

/**
 * The one-time move of #299, at boot after the store loads: farms placed before the drawn world map and outside
 * their biome's block get a new point (doc and farms row); every old farm is stamped with the current world
 * version, so it never moves again. Returns how many docs it touched.
 */
export async function relocateFarmsAtBoot(db: Database, store: GameStore): Promise<number> {
  const docs = new Map<string, PlayerDoc>()
  for (const doc of store.allPlayers()) docs.set(doc.id, doc)
  const touched = relocateOldFarms([...docs.values()].map((doc) => ({ key: doc.id, farm: doc.farm })))
  if (touched.length === 0) return 0

  await db.transaction(async (tx) => {
    for (const id of touched) {
      const world = docs.get(id)?.farm.world
      if (world) await tx.update(farms).set({ worldX: world.x, worldY: world.y }).where(eq(farms.ownerId, id))
    }
  })
  store.markPlayerDirty(...touched)
  return touched.length
}
