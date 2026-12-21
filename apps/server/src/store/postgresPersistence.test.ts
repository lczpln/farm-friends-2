import { buyDecoration, PLAYER_DOC_VERSION } from '@ff2/shared'
import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Database } from '../db/database'
import { playerDocs, players } from '../db/schema'
import { FIXED_NOW, insertPlayerRows, samplePlayerDoc } from '../testing/fixtures'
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
    doc.repairs.estufa = 2
    doc.tiles['1,1'] = { tilled: true, wetUntil: 0, crop: null }
    doc.estufa = {
      '1,1': {
        tilled: true,
        wetUntil: FIXED_NOW + 10000,
        crop: { cropId: 'alface', plantedAt: FIXED_NOW - 5000, grownMs: 5000, checkedAt: FIXED_NOW },
      },
    }
    doc.progress.level = 7
    doc.reputation = -20
    store.setWorldDoc(VILLAGE_KEY, { v: 1 })
    await store.flush()

    const [row] = await db.select().from(playerDocs).where(eq(playerDocs.playerId, 'p1'))
    expect(row?.version).toBe(PLAYER_DOC_VERSION)
    const [mirror] = await db.select().from(players).where(eq(players.id, 'p1'))
    expect([mirror?.level, mirror?.reputation]).toEqual([7, -20])

    const reloaded = new GameStore(createPostgresPersistence(db, villageUpgraders))
    await reloaded.hydrate()
    expect(reloaded.getPlayer('p1')).toEqual(doc)
    expect(reloaded.getWorldDoc(VILLAGE_KEY)).toEqual({ v: 1 })
  })

  it('materialises a legacy rod once across boot, flush and reload, even with a full bag', async () => {
    const old = samplePlayerDoc('fisher')
    old.tools.tiers.vara = 1
    old.inventory = Array.from({ length: 20 }, (_, i) => ({ itemId: 'item-' + i, qty: 1, quality: 0 }))
    await insertPlayerRows(db, old)
    await db
      .insert(playerDocs)
      .values({ playerId: old.id, version: 28, doc: { ...old, v: 28 } as unknown as typeof old })
    const store = new GameStore(createPostgresPersistence(db))
    await store.hydrate()
    const doc = store.getPlayer(old.id)!
    expect(doc.inventory).toEqual([
      ...old.inventory,
      { itemId: 'ferramenta-vara', qty: 1, quality: 0 },
      { itemId: 'ferramenta-vara-bronze', qty: 1, quality: 0 },
    ])
    expect(doc.tools.tiers.vara).toBe(1)
    store.markPlayerDirty(old.id)
    await store.flush()
    const reloaded = new GameStore(createPostgresPersistence(db))
    await reloaded.hydrate()
    expect(reloaded.getPlayer(old.id)).toEqual(doc)
  })

  it('reloads purchased decoration stacks and the exact balance after a flush (#280)', async () => {
    const doc = samplePlayerDoc('decor')
    await insertPlayerRows(db, doc)
    const store = new GameStore(createPostgresPersistence(db))
    await store.hydrate()
    doc.progress.level = 2
    doc.wallet.reis = 45
    store.addPlayer(doc)
    await store.flush()

    const id = 'canteiro-de-margaridas'
    expect(buyDecoration(doc, id, FIXED_NOW, true)).toBeNull()
    expect(buyDecoration(doc, id, FIXED_NOW, true)).toBeNull()
    store.markPlayerDirty(doc.id)
    await store.flush()

    const reloaded = new GameStore(createPostgresPersistence(db))
    await reloaded.hydrate()
    const saved = reloaded.getPlayer(doc.id)!
    expect(saved.inventory).toEqual([
      { itemId: 'ferramenta-vara', quality: 0, qty: 1 },
      { itemId: id, quality: 0, qty: 2 },
    ])
    expect(saved.wallet.reis).toBe(5)
  })

  it('moves old read mail at boot and pages tied timestamps across pending and flushed entries', async () => {
    const doc = samplePlayerDoc('mail')
    const other = samplePlayerDoc('other')
    await insertPlayerRows(db, doc)
    await insertPlayerRows(db, other)
    const first = new GameStore(createPostgresPersistence(db))
    await first.hydrate()
    doc.mailbox = Array.from({ length: 42 }, (_, i) => ({
      kind: 'unlock',
      id: 'letter' + i,
      from: 'cida',
      unlocks: ['mina'],
      receivedAt: 100,
      readAt: i === 0 ? null : 200,
    }))
    first.addPlayer(doc)
    await first.flush()
    const store = new GameStore(createPostgresPersistence(db))
    await store.hydrate()
    expect(store.getPlayer(doc.id)!.mailbox.map((m) => m.id)).toEqual(['letter0'])
    const gift = {
      kind: 'gift' as const,
      id: 'gift',
      fromId: other.id,
      fromName: 'Iara',
      itemId: 'tomate',
      qty: 3,
      quality: 2,
      receivedAt: 110,
      readAt: 202,
    }
    const [letter] = store.getPlayer(doc.id)!.mailbox.splice(0, 1)
    store.archive(doc.id, { ...letter!, readAt: 201 })
    store.archive(doc.id, gift)
    const page = await store.readMail(doc.id)
    expect(page.entries).toHaveLength(20)
    expect(page.entries[0]).toEqual(gift)
    expect(page.entries[1]).toEqual({ ...letter, readAt: 201 })
    await store.flush()
    const reloaded = new GameStore(createPostgresPersistence(db))
    await reloaded.hydrate()
    expect(reloaded.getPlayer(doc.id)!.mailbox).toEqual([])
    expect(await reloaded.readMail(doc.id)).toEqual(page)
    expect(await reloaded.readMail(other.id)).toEqual({ entries: [], next: null })
    const next = async (cursor: string) => {
      const [at, id] = cursor.split(':')
      return reloaded.readMail(doc.id, { readAt: Number(at), id: id! })
    }
    const second = await next(page.next!)
    const last = await next(second.next!)
    expect(last.next).toBeNull()
    expect(last.entries).toHaveLength(3)
    expect(new Set([...page.entries, ...second.entries, ...last.entries].map((m) => m.id)).size).toBe(43)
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
