import { isInBlock, WORLD_VERSION } from '@ff2/shared'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Database } from '../db/database'
import { farms } from '../db/schema'
import { GameStore } from '../store/GameStore'
import { createPostgresPersistence } from '../store/postgresPersistence'
import { insertPlayerRows, samplePlayerDoc } from '../testing/fixtures'
import { createTestDatabase } from '../testing/testDatabase'
import { relocateFarmsAtBoot } from './worldPlacement'

describe('relocateFarmsAtBoot', () => {
  let db: Database
  let close: () => Promise<void>

  beforeEach(async () => {
    ;({ db, close } = await createTestDatabase())
  })
  afterEach(async () => {
    await close()
  })

  async function bootedStore(): Promise<GameStore> {
    const store = new GameStore(createPostgresPersistence(db))
    await store.hydrate()
    return store
  }

  it('moves a farm placed before the world map into its block once, in the doc and the farms row', async () => {
    const doc = samplePlayerDoc('p1')
    await insertPlayerRows(db, doc)
    const first = await bootedStore()
    first.addPlayer(doc)
    await first.flush()

    const store = await bootedStore()
    expect(await relocateFarmsAtBoot(db, store)).toBe(1)
    const farm = store.getPlayer('p1')?.farm
    expect(farm && isInBlock(farm.world, farm.biome)).toBe(true)
    expect(farm?.worldVersion).toBe(WORLD_VERSION)
    const [row] = await db.select().from(farms).where(eq(farms.ownerId, 'p1'))
    expect({ x: row?.worldX, y: row?.worldY }).toEqual(farm?.world)
    await store.flush()

    const again = await bootedStore()
    expect(await relocateFarmsAtBoot(db, again)).toBe(0)
    expect(again.getPlayer('p1')?.farm).toEqual(farm)
  })
})
