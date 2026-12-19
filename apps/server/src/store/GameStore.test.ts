import { describe, expect, it, vi } from 'vitest'
import { samplePlayerDoc } from '../testing/fixtures'
import { GameStore, type StoreChanges, type StorePersistence } from './GameStore'

function fakePersistence(overrides: Partial<StorePersistence> = {}) {
  const saved: StoreChanges[] = []
  const persistence: StorePersistence = {
    loadAll: async () => ({ players: [samplePlayerDoc('a')], worldDocs: { village: { v: 1 } } }),
    save: async (changes) => {
      saved.push(changes)
    },
    ...overrides,
  }
  return { persistence, saved }
}

describe('GameStore', () => {
  it('loads every doc once, however many times hydrate is called', async () => {
    const loadAll = vi.fn(async () => ({ players: [samplePlayerDoc('a')], worldDocs: {} }))
    const { persistence } = fakePersistence({ loadAll })
    const store = new GameStore(persistence)
    await Promise.all([store.hydrate(), store.hydrate()])
    expect(loadAll).toHaveBeenCalledTimes(1)
    expect(store.getPlayer('a')?.farm.name).toBe('Sítio a')
  })

  it('keeps read letters with unclaimed orders in the inbox across a server restart', async () => {
    const doc = samplePlayerDoc('a')
    doc.mailbox.push({
      kind: 'order',
      id: 'ana-1-isca-boa',
      from: 'ana',
      attachments: [
        { itemId: 'isca-boa', day: 1, qty: 2, claimedAt: 3 },
        { itemId: 'isca-minhoca', day: 1, qty: 3 },
      ],
      readAt: 3,
      receivedAt: 2,
      unlocks: [],
    })
    const { persistence } = fakePersistence({
      loadAll: async () => ({ players: [structuredClone(doc)], worldDocs: {} }),
    })
    const store = new GameStore(persistence)
    await store.hydrate()
    expect(store.getPlayer('a')!.mailbox).toEqual(doc.mailbox)
    expect((await store.readMail('a')).entries).toEqual([])
  })

  it('writes nothing on a change, only on flush, and only dirty docs', async () => {
    const { persistence, saved } = fakePersistence()
    const store = new GameStore(persistence)
    await store.hydrate()
    store.addPlayer(samplePlayerDoc('b'))
    const doc = store.getPlayer('a')
    if (!doc) throw new Error('missing doc')
    doc.wallet.reis = 50
    store.markPlayerDirty('a')
    expect(saved).toHaveLength(0)

    expect(await store.flush()).toBe(2)
    expect(saved[0]?.players.map((p) => p.id).sort()).toEqual(['a', 'b'])
    expect(await store.flush()).toBe(0)
  })

  it('saves a copy taken at flush time, so later changes wait for the next flush', async () => {
    const { persistence, saved } = fakePersistence()
    const store = new GameStore(persistence)
    await store.hydrate()
    store.markPlayerDirty('a')
    const flushing = store.flush()
    const doc = store.getPlayer('a')
    if (!doc) throw new Error('missing doc')
    const before = doc.wallet.reis
    doc.wallet.reis = 99
    await flushing
    expect(saved[0]?.players[0]?.wallet.reis).toBe(before)
    expect(store.dirtyCount).toBe(0)
  })

  it('puts docs back in the dirty set when a save fails', async () => {
    const { persistence } = fakePersistence({ save: () => Promise.reject(new Error('db down')) })
    const store = new GameStore(persistence)
    await store.hydrate()
    store.markPlayerDirty('a')
    store.markWorldDirty('village')
    await expect(store.flush()).rejects.toThrow('db down')
    expect(store.dirtyCount).toBe(2)
  })

  it('retries pending mail with its doc and keeps a later read for the next flush', async () => {
    const { persistence, saved } = fakePersistence()
    const store = new GameStore(persistence)
    await store.hydrate()
    vi.spyOn(persistence, 'save').mockRejectedValueOnce(new Error('offline'))
    const letter = { kind: 'unlock' as const, id: 'a', from: 'cida' as const, unlocks: [], receivedAt: 0, readAt: 1 }
    store.archive('a', letter)
    await expect(store.flush()).rejects.toThrow('offline')
    expect((await store.readMail('a')).entries).toEqual([letter])
    const retry = store.flush()
    const later = { ...letter, id: 'b', readAt: 2 }
    store.archive('a', later)
    await retry
    expect(saved[0]).toMatchObject({ players: [{ id: 'a' }], mail: [{ playerId: 'a', mail: letter }] })
    expect((await store.readMail('a')).entries).toEqual([later])
    await store.flush()
    expect(saved[1]?.mail).toEqual([{ playerId: 'a', mail: later }])
  })

  it('never runs two saves at once', async () => {
    let running = 0
    let maxRunning = 0
    const { persistence } = fakePersistence({
      save: async () => {
        running += 1
        maxRunning = Math.max(maxRunning, running)
        await new Promise((resolve) => setTimeout(resolve, 5))
        running -= 1
      },
    })
    const store = new GameStore(persistence)
    await store.hydrate()
    store.markPlayerDirty('a')
    const first = store.flush()
    store.markWorldDirty('village')
    await Promise.all([first, store.flush()])
    expect(maxRunning).toBe(1)
  })
})
