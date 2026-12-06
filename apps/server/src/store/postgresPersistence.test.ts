import { PLAYER_DOC_VERSION } from '@ff2/shared'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Database } from '../db/database'
import { farms, playerDocs, players } from '../db/schema'
import { insertPlayerRows, samplePlayerDoc } from '../testing/fixtures'
import { createTestDatabase } from '../testing/testDatabase'
import { GameStore } from './GameStore'
import { createPostgresPersistence } from './postgresPersistence'

const VILLAGE_KEY = 'village'
const villageUpgraders = { [VILLAGE_KEY]: (raw: unknown) => raw as { v: number } }

describe('Postgres persistence', () => {
  let db: Database
  let close: () => Promise<void>

  beforeEach(async () => {
    ;({ db, close } = await createTestDatabase())
  })
  afterEach(async () => {
    await close()
  })

  it('flushes docs and mirror columns, and a new store loads them back', async () => {
    const doc = samplePlayerDoc('p1')
    await insertPlayerRows(db, doc)

    const store = new GameStore(createPostgresPersistence(db, villageUpgraders))
    await store.hydrate()
    store.addPlayer(doc)
    doc.progress.level = 7
    doc.reputation = -20
    doc.farm.name = 'Novo Nome'
    store.setWorldDoc(VILLAGE_KEY, { v: 1 })
    await store.flush()

    const [row] = await db.select().from(playerDocs).where(eq(playerDocs.playerId, 'p1'))
    expect(row?.version).toBe(PLAYER_DOC_VERSION)
    const [mirror] = await db.select().from(players).where(eq(players.id, 'p1'))
    expect([mirror?.level, mirror?.reputation]).toEqual([7, -20])
    const [farm] = await db.select().from(farms).where(eq(farms.ownerId, 'p1'))
    expect(farm?.name).toBe('Novo Nome')

    const reloaded = new GameStore(createPostgresPersistence(db, villageUpgraders))
    await reloaded.hydrate()
    expect(reloaded.getPlayer('p1')).toEqual(doc)
    expect(reloaded.getWorldDoc(VILLAGE_KEY)).toEqual({ v: 1 })
  })

  it('overwrites the stored doc on the next flush', async () => {
    const doc = samplePlayerDoc('p2')
    await insertPlayerRows(db, doc)
    const store = new GameStore(createPostgresPersistence(db))
    await store.hydrate()
    store.addPlayer(doc)
    await store.flush()
    doc.wallet.reis = 300
    store.markPlayerDirty('p2')
    await store.flush()

    const rows = await db.select().from(playerDocs)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.doc.wallet.reis).toBe(300)
  })

  it('refuses to boot with a world doc nobody knows how to read', async () => {
    const store = new GameStore(createPostgresPersistence(db, villageUpgraders))
    await store.hydrate()
    store.setWorldDoc('mystery', { v: 1 })
    await store.flush()
    await expect(new GameStore(createPostgresPersistence(db)).hydrate()).rejects.toThrow(/no upgrader/)
  })
})
