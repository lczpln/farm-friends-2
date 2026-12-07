import { describe, expect, it, vi } from 'vitest'
import { defaultStarterLook, PLAYER_DOC_VERSION, STARTER_SEEDS } from '@ff2/shared'
import type { KeyValueStore } from '../account/LocalAccountGateway'
import { LOCAL_SAVE_STORAGE_KEY } from '../constants/save'
import { GameClock } from './GameClock'
import { loadLocalPlayer, saveLocalPlayer } from './localPlayerSave'
import { PlayerStore } from './PlayerStore'
import { startPlayer } from './startPlayer'

const memory = (): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>()
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) }
}
const newDoc = () =>
  startPlayer({
    look: defaultStarterLook('homem'),
    farm: { name: 'Sítio', biome: 'rio' },
    spawn: { x: 3, y: 4 },
    now: 1000,
  })

describe('local save', () => {
  it('starts a new player with the farm from the entry screens and the starter seeds', () => {
    const doc = newDoc()
    expect(doc.farm).toMatchObject({ name: 'Sítio', biome: 'rio' })
    expect(doc.location).toMatchObject({ x: 3, y: 4 })
    for (const [seedId, qty] of Object.entries(STARTER_SEEDS)) {
      expect(doc.inventory).toContainEqual({ itemId: seedId, quality: 0, qty })
    }
  })

  it('reads back what it saved', () => {
    const store = memory()
    const doc = newDoc()
    saveLocalPlayer(store, doc)
    expect(loadLocalPlayer(store)).toEqual(doc)
  })

  it('returns null with no save, or a save it cannot read', () => {
    const store = memory()
    expect(loadLocalPlayer(store)).toBeNull()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    store.setItem(LOCAL_SAVE_STORAGE_KEY, '{"v":' + (PLAYER_DOC_VERSION + 1) + '}')
    expect(loadLocalPlayer(store)).toBeNull()
    store.setItem(LOCAL_SAVE_STORAGE_KEY, 'not json')
    expect(loadLocalPlayer(store)).toBeNull()
  })
})

describe('PlayerStore', () => {
  it('saves only after a change, and tells listeners', () => {
    const storage = memory()
    const store = new PlayerStore(newDoc(), new GameClock(), (doc) => saveLocalPlayer(storage, doc))
    const heard = vi.fn()
    store.onChange(heard)
    store.flush()
    expect(storage.data.size).toBe(0)
    store.doc.wallet.reis = 7
    store.changed()
    expect(heard).toHaveBeenCalledOnce()
    store.flush()
    expect(loadLocalPlayer(storage)?.wallet.reis).toBe(7)
    expect(store.isDirty).toBe(false)
  })

  it('lets debug move the clock forward only', () => {
    const clock = new GameClock()
    const before = clock.now()
    clock.advance(60_000)
    clock.advance(-1e9)
    expect(clock.now() - before).toBeGreaterThanOrEqual(60_000)
  })

  it('follows the server clock online', () => {
    const clock = new GameClock()
    clock.syncTo(3_600_000)
    expect(clock.now() - Date.now()).toBeGreaterThanOrEqual(3_600_000 - 50)
    expect(clock.now() - Date.now()).toBeLessThanOrEqual(3_600_000 + 50)
  })
})

describe('store watch', () => {
  it('tells a watcher only when its value changes, with the value before', () => {
    const store = new PlayerStore(newDoc(), new GameClock(), null)
    const seen: [number, number][] = []
    store.watch(
      (doc) => doc.wallet.reis,
      (reis, before) => seen.push([reis, before]),
    )
    store.changed()
    store.doc.wallet.reis = 40
    store.changed()
    store.touch()
    expect(seen).toEqual([[40, 0]])
    expect(store.isDirty).toBe(true)
  })
})
