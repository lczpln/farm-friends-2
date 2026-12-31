import {
  addItem,
  canGoOnStall,
  isSellableItem,
  catalogueItems,
  createPlayerDoc,
  DECORATION,
  defaultStarterLook,
  dishOf,
  giveStarterKit,
  HORSE_REFUSAL,
  HORSE_WHISTLE,
  decorationName,
} from '@ff2/shared'
import { describe, expect, it, vi } from 'vitest'
import type { FarmSession } from './FarmSession'
import { SALE_LOCK } from '../constants/saleLock'
import { decorationWords, DECORATION_TEXT } from '../constants/decoration'
import { WHISTLE_TEXT } from '../constants/horses'
import {
  createBagView,
  createFarmBagViews,
  giftEntries,
  giftLock,
  lockedAction,
  spotLock,
  outgoingEntries,
  saleList,
  saleLock,
  stallLock,
  gearLock,
  stackEntries,
} from './bagViews'

describe('Decoração in the Bolsa (#280)', () => {
  it('mixes regular items with every owned decoration, even seasonal and fair pieces', () => {
    const doc = createPlayerDoc({
      id: 'owner',
      look: defaultStarterLook('mulher'),
      farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
      spawn: { mapId: 'farm', x: 1, y: 1 },
      now: Date.UTC(2026, 3, 20),
    })
    giveStarterKit(doc)
    const items = createBagView(doc)
    expect(items.entries()).toHaveLength(doc.inventory.length)
    expect(items.entries().filter((e) => e.itemId === 'ferramenta-vara')).toEqual([
      { itemId: 'ferramenta-vara', quality: 0, qty: 1, label: '1' },
    ])
    doc.inventory = []
    addItem(doc.inventory, 'milho', 5)
    expect(items.entries().map((e) => e.itemId)).toEqual(['milho'])
    for (const piece of DECORATION) {
      addItem(doc.inventory, piece.id, 2)
      expect(items.entries().map((stack) => stack.itemId)).toEqual(['milho', piece.id])
      const entries = items.entries().slice(1)
      expect(entries).toEqual([{ itemId: piece.id, qty: 2, label: '2', quality: 0 }])
      expect(items.dealOf(entries[0]!)).toEqual({ kind: 'note', words: decorationWords(piece) })
      expect(items.actionOf?.(entries[0]!)).toMatchObject({ disabled: true, locked: true, label: 'Colocar' })
      // The Baú still displays both kinds in its transfer list.
      expect(stackEntries(doc.inventory)).toHaveLength(2)
      doc.inventory.pop()
    }
  })
  it.each(['canteiro-de-margaridas', 'moedor', 'prensa'])(
    'enables Colocar for %s only where that item may stand',
    (id) => {
      const doc = createPlayerDoc({
        id: 'owner',
        look: defaultStarterLook('mulher'),
        farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
        spawn: { mapId: 'farm', x: 1, y: 1 },
        now: Date.UTC(2026, 3, 20),
      })
      addItem(doc.inventory, id, 1)
      const entry = stackEntries(doc.inventory).find((item) => item.itemId === id)!
      const bag = createBagView(doc, { place: () => ({ label: 'Colocar', run: () => {} }) })
      for (const area of ['trilha', 'vila'] as const) {
        doc.location.mapId = area
        expect(bag.actionOf?.(entry)).toMatchObject({ locked: true, disabled: true })
      }
      doc.location.mapId = 'casa-quarto'
      expect(!!bag.actionOf?.(entry)?.run).toBe(id !== 'canteiro-de-margaridas')
      doc.location.mapId = 'farm'
      expect(bag.actionOf?.(entry)?.run).toBeTypeOf('function')
      expect(createBagView(doc).actionOf?.(entry)).toMatchObject({ locked: true, disabled: true })
    },
  )
  it('describes all effects in the receipt font and retains complete names', () => {
    for (const piece of DECORATION) {
      if (piece.effects.length) expect(decorationWords(piece)).not.toBe(DECORATION_TEXT.plain)
      expect(decorationName(piece).toLowerCase()).toBe(piece.name.toLowerCase())
    }
  })
})

it('keeps planting one tap away while offering catalogue facts only for crop seeds', () => {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: 0,
  })
  giveStarterKit(doc)
  const held: string[] = []
  const bag = createBagView(doc, { holdSeed: (id) => held.push(id) })
  expect(bag.cropOfSeed?.('semente-rabanete')).toMatchObject({
    growMs: 120000,
    climate: { minC: 12, maxC: 26 },
    water: 'medium',
  })
  expect(bag.cropOfSeed?.('semente-alface')).toMatchObject({
    growMs: 300000,
    climate: { minC: 12, maxC: 21 },
    water: 'high',
  })
  expect(bag.cropOfSeed?.('ferramenta-vara')).toBeUndefined()
  expect(bag.cropOfSeed?.('rabanete')).toBeUndefined()
  expect(held).toEqual([])
  bag.actionOf?.(bag.entries().find((e) => e.itemId === 'semente-alface')!)?.run?.(1, { x: 0, y: 0 })
  expect(held).toEqual(['semente-alface'])
})

it('shows masked loot separately and excludes it from sale and gift choices', () => {
  const doc = createPlayerDoc({
    id: 'visitor',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: Date.UTC(2026, 3, 20),
  })
  const crop = { itemId: 'rabanete', quality: 0, qty: 10 }
  doc.inventory = [crop]
  doc.steal.visit = {
    ownerId: 'host',
    farm: 'Rio',
    caught: false,
    thefts: 1,
    x: 0,
    y: 0,
    last: { ...crop, qty: 1, u: 1, v: 1, reported: false },
  }
  const bag = createBagView(doc)
  const [normal, held] = bag.entries()
  expect(normal).toMatchObject(crop)
  expect(held).toMatchObject({ ...crop, qty: 1, pendingLoot: true })
  expect(bag.actionOf?.(held!)).toEqual({ disabled: true, label: 'Roubado' })
  expect(bag.dealOf(normal!).kind).toBe('price')
  expect(giftEntries(doc)).toEqual([normal])
  expect(outgoingEntries(doc)).toEqual([normal])
})

it('fades every decoration on the gift tab, after what can be given, and says why (Lucas 2026-12-26)', () => {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: 0,
  })
  doc.inventory = []
  for (const { id } of DECORATION) addItem(doc.inventory, id, 1)
  addItem(doc.inventory, 'lenha', 3)
  const [first, ...rest] = giftEntries(doc)
  expect(first).toMatchObject({ itemId: 'lenha' })
  expect(first!.dimmed).toBeUndefined()
  expect(giftLock(doc, 'lenha')).toBeUndefined()
  expect(rest).toHaveLength(DECORATION.length)
  for (const entry of rest) {
    expect(entry.dimmed).toBe(true)
    expect(giftLock(doc, entry.itemId)).toBe('Enfeite não pode ser dado de presente')
  }
})

it('blows the whistle only where its horse may come, and says why not anywhere else (#888)', () => {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: 0,
  })
  doc.inventory = []
  addItem(doc.inventory, HORSE_WHISTLE.itemId, 1)
  const [whistle] = createBagView(doc).entries()
  const lockedPlank = { label: WHISTLE_TEXT.blow, locked: true, disabled: true }

  let blown = 0
  const outside = createBagView(doc, { whistle: { block: () => null, blow: () => blown++ } })
  const plank = outside.actionOf?.(whistle!)
  expect(plank).not.toHaveProperty('locked')
  plank!.run!(1, { x: 0, y: 0 })
  expect(blown).toBe(1)

  // The mine gives its Bolsa no whistle at all.
  const underground = createBagView(doc)
  expect(underground.actionOf?.(whistle!)).toEqual(lockedPlank)
  const inStable = createBagView(doc, { whistle: { block: () => HORSE_REFUSAL.horseInStable, blow: () => blown++ } })
  expect(inStable.actionOf?.(whistle!)).toEqual(lockedPlank)
  expect(inStable.detailsOf?.(whistle!, 1)).not.toEqual(underground.detailsOf?.(whistle!, 1))
  expect(giftLock(doc, HORSE_WHISTLE.itemId)).toBe(WHISTLE_TEXT.notAGift)
})

it('shows padlock and required level for gifted seeds above player level, then unlocks on level-up (#636)', () => {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: 0,
  })
  doc.inventory = []
  doc.progress.level = 4
  addItem(doc.inventory, 'semente-melancia', 2)
  addItem(doc.inventory, 'semente-cenoura', 1)
  const held: string[] = []
  const lockedTaps: Array<[number, string]> = []
  const bag = createBagView(doc, {
    holdSeed: (id) => held.push(id),
    onLockedSeed: (level, seedId) => lockedTaps.push([level, seedId]),
  })

  const melon = bag.entries().find((e) => e.itemId === 'semente-melancia')!
  const carrot = bag.entries().find((e) => e.itemId === 'semente-cenoura')!
  expect(melon).toMatchObject({ itemId: 'semente-melancia', qty: 2, label: '2' })
  expect(melon.locked).toBeUndefined()
  expect(melon.dimmed).toBeUndefined()
  expect(bag.cropOfSeed?.('semente-melancia')?.unlockLevel).toBe(5)

  const melonLocked = bag.actionOf?.(melon)
  expect(melonLocked).toMatchObject({ label: 'Nível 5', locked: true, disabled: true })
  melonLocked?.onDisabled?.()
  expect(lockedTaps).toEqual([[5, 'semente-melancia']])
  expect(held).toEqual([])
  expect(doc.inventory.find((s) => s.itemId === 'semente-melancia')?.qty).toBe(2)

  // Reads unlock level from the shared crop catalogue, not a hardcoded watermelon rule.
  const carrotLevel = bag.cropOfSeed?.('semente-cenoura')?.unlockLevel
  expect(carrotLevel).toBeGreaterThan(5)
  const carrotLocked = bag.actionOf?.(carrot)
  expect(carrotLocked).toMatchObject({ label: `Nível ${carrotLevel}`, locked: true, disabled: true })
  carrotLocked?.onDisabled?.()
  expect(lockedTaps).toEqual([
    [5, 'semente-melancia'],
    [carrotLevel, 'semente-cenoura'],
  ])

  // Reaching Level 5 unlocks watermelon on the same open view while keeping carrot locked.
  doc.progress.level = 5
  const melonUnlocked = bag.actionOf?.(melon)
  expect(melonUnlocked).toMatchObject({ label: 'Plantar' })
  expect(melonUnlocked?.disabled).toBeUndefined()
  expect(melonUnlocked?.locked).toBeUndefined()
  melonUnlocked?.run?.(1, { x: 0, y: 0 })
  expect(held).toEqual(['semente-melancia'])
  expect(bag.actionOf?.(carrot)).toMatchObject({ label: `Nível ${carrotLevel}`, locked: true, disabled: true })
})

it('shows everything in the Bolsa where things are sold, fading with a reason just what nobody buys (Lucas 2026-12-27)', () => {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: 0,
  })
  const ids = catalogueItems().map(({ id }) => id)
  doc.inventory = ids.map((itemId) => ({ itemId, quality: 0, qty: 2 }))
  const list = saleList(doc, () => ({ kind: 'note', words: '' }))
  const entries = list.entries()
  expect(entries).toHaveLength(ids.length)
  const firstLocked = entries.findIndex((entry) => entry.dimmed)
  entries.forEach((entry, index) => {
    const sold = isSellableItem(entry.itemId) && !gearLock(doc, entry.itemId)
    expect(!entry.dimmed, entry.itemId).toBe(sold)
    expect(index < firstLocked, entry.itemId).toBe(sold)
    expect(lockedAction(doc, entry.itemId) === undefined, entry.itemId).toBe(sold)
    expect(saleLock(doc, entry.itemId), entry.itemId).not.toEqual([SALE_LOCK.label])
  })
  const seed = entries.find((entry) => entry.itemId === 'semente-milho')!
  expect(lockedAction(doc, seed.itemId)).toEqual({ disabled: true, locked: true, label: 'Não se vende' })
  expect(list.detailsOf?.(seed, 1)).toEqual([['Plante na horta']])
  // The stall takes all that sells but decorations, and says who buys those.
  const onStall = saleList(doc, () => ({ kind: 'note', words: '' }), stallLock).entries()
  for (const entry of onStall) expect(!entry.dimmed, entry.itemId).toBe(canGoOnStall(doc, entry.itemId))
  expect(lockedAction(doc, 'banco', stallLock, SALE_LOCK.notOnStall)?.label).toBe('Não vai na banca')
  expect(stallLock(doc, 'banco')).toEqual(['Venda para', 'o Danilo'])
  // Tia Lurdinha takes only what is planted or picked, and says who takes the rest.
  const atLurdinha = saleList(doc, () => ({ kind: 'note', words: '' }), spotLock('lurdinha'))
  const bar = atLurdinha.entries().find((entry) => entry.itemId === 'barra-cobre')!
  expect(bar.dimmed).toBe(true)
  expect(lockedAction(doc, bar.itemId, spotLock('lurdinha'))?.label).toBe('Ela não compra')
  expect(lockedAction(doc, seed.itemId, spotLock('lurdinha'))?.label).toBe('Não se vende')
  expect(atLurdinha.detailsOf?.(bar, 1)).toEqual([['Venda para'], ['o Danilo']])
  // What the other one buys on the spot says so, for who is in a hurry.
  expect(spotLock('lurdinha')(doc, 'peixe-tilapia')).toEqual(['Venda para a Ana', 'ou o Danilo'])
  expect(spotLock('ana')(doc, 'melancia')).toEqual(['Venda para a tia', 'ou o Danilo'])
  expect(spotLock('ana')(doc, 'peixe-tilapia')).toBeUndefined()
})

it('offers "Comer" for a dish on any map, a friend\'s farm too, where nothing can be placed (Lucas 2026-12-29)', () => {
  const dish = 'pamonha'
  const doc = createPlayerDoc({
    id: 'visitor',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: 0,
  })
  Object.assign(doc.energy, { current: 5, updatedAt: 0 })
  doc.progress.level = dishOf(dish)!.level
  doc.inventory = [{ itemId: dish, quality: 2, qty: 1 }]
  const eaten: Array<[string, number]> = []
  const session = { canWork: false, store: { doc, now: () => 0 } } as unknown as FarmSession
  const { bag: views } = createFarmBagViews(session, vi.fn(), vi.fn(), {
    eat: (product, quality) => eaten.push([product, quality]),
  })
  const [bag] = views
  const action = bag!.actionOf?.(bag!.entries()[0]!)
  expect(action?.label).toMatch(/^Comer/)
  expect(action?.disabled).toBeFalsy()
  action?.run?.(1, { x: 0, y: 0 })
  expect(eaten).toEqual([[dish, 2]])
})
