import { CROPS, FARM_REFUSAL, VILLAGE_MSG, type StallResultReply } from '@ff2/shared'
import { FarmChest, type FarmChestParts } from './FarmChest'
import { SeedCrate, type SeedCrateParts } from './SeedCrate'
import { SessionEvents } from './FarmSession'
import { LurdinhaStall, type LurdinhaStallParts } from '../village/LurdinhaStall'
import type { BagView } from '../ui/BagPanel'
import { shopFeedback } from './shopFeedback'
import {
  addItem,
  createPlayerDoc,
  defaultStarterLook,
  INVENTORY,
  TREE_SEED,
  FARM_COMMAND,
  type PlayerCommand,
} from '@ff2/shared'
import { describe, it, expect, vi } from 'vitest'
import { createBagView, createFarmBagViews } from './bagViews'
import { buyAction } from './shopActions'
import type { FarmSession } from './FarmSession'
import { decorationView } from '../village/DecorationGrid'
import { repairView } from '../village/CarpentrySheet'

const at = (month: number) => Date.UTC(2026, month - 1, 10, 12)
const cell = { x: 110, y: 260 }
function player() {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: at(6),
  })
  doc.inventory = []
  doc.wallet.reis = 1000
  return doc
}
describe('the shared shop receipt', () => {
  it('equips only seeds, only on the owner farm, without consuming them', () => {
    const doc = player()
    for (const id of [TREE_SEED.id, 'semente-milho', 'milho']) addItem(doc.inventory, id, 1)
    const hold = vi.fn()
    const farm = createBagView(doc, hold)
    const away = createBagView(doc)
    for (const entry of farm.entries()) {
      expect(away.actionOf?.(entry)).toMatchObject({ locked: true, disabled: true })
      const action = farm.actionOf?.(entry)
      if (entry.itemId === 'milho') expect(action).toMatchObject({ label: 'Usar', locked: true, disabled: true })
      else {
        expect(action?.label).toBe('Plantar')
        action?.run?.(1, cell)
        expect(hold).toHaveBeenCalledWith(entry.itemId)
        expect(farm.dealOf(entry)).toEqual(
          entry.itemId === TREE_SEED.id
            ? { kind: 'price', qty: 1, unit: TREE_SEED.sellPrice }
            : { kind: 'note', words: 'SEMENTE' },
        )
      }
    }
    expect(doc.inventory.map((e) => e.qty)).toEqual([1, 1, 1])
  })
  it('sends only the selected quantity and stars, checking room before taking back', () => {
    const doc = player()
    addItem(doc.inventory, 'milho', 12, 2)
    addItem(doc.shipping.items, 'milho', 7, 2)
    const commands: PlayerCommand[] = []
    const session = {
      store: { doc },
      canWork: true,
      run: (c: PlayerCommand) => {
        commands.push(c)
        return {}
      },
    } as unknown as FarmSession
    const { shipping } = createFarmBagViews(session, vi.fn(), vi.fn(), vi.fn())
    const send = shipping[0]!,
      take = shipping[1]!
    const first = send.actionOf?.(send.entries()[0]!)
    expect(first).toMatchObject({ label: 'Enviar', max: 12, startMax: true })
    first?.run?.(3, cell)
    const entry = take.entries()[0]!
    take.actionOf?.(entry)?.run?.(2, cell)
    expect(commands).toEqual([
      { type: FARM_COMMAND.ship, itemId: 'milho', quality: 2, qty: 3 },
      { type: FARM_COMMAND.unship, itemId: 'milho', quality: 2, qty: 2 },
    ])
    addItem(doc.inventory, 'milho', 85, 2)
    addItem(doc.inventory, 'lenha', (INVENTORY.bagSlots - 1) * INVENTORY.stackMax)
    expect(take.actionOf?.(entry)?.max).toBe(2)
    addItem(doc.inventory, 'milho', 2, 2)
    expect(take.actionOf?.(entry)).toMatchObject({ disabled: true, label: 'Bolsa cheia' })
  })
  it('caps a purchase by stock, wallet, and free slots in the same order as gameplay allows', () => {
    const doc = player()
    const action = (stock: number) => buyAction(doc, 'semente-milho', 10, 1, vi.fn(), stock)
    expect(action(0)).toMatchObject({ label: 'Esgotado', disabled: true })
    expect(action(5).max).toBe(5)
    doc.wallet.reis = 34
    expect(action(5).max).toBe(3)
    doc.wallet.reis = 9
    expect(action(5).disabled).toBe(true)
    doc.wallet.reis = 1000
    addItem(doc.inventory, 'semente-milho', INVENTORY.bagSlots * INVENTORY.stackMax - 1)
    expect(action(5).max).toBe(1)
  })
  it('shows only current shop families and sends the chosen piece, quantity and centre', () => {
    const doc = player()
    let now = at(4)
    const buy = vi.fn()
    const view = decorationView(doc, () => now, buy)
    expect(view.families).toEqual(['Pequenos', 'Médios', 'Grandes'])
    now = at(6)
    expect(view.families).toEqual(['Pequenos', 'Médios', 'Grandes', 'Sazonais'])
    expect(view.entries().some((e) => e.itemId === 'fogueira')).toBe(true)
    const get = () => view.entries().find((e) => e.itemId === 'canteiro-de-margaridas')!
    expect(get().locked).toBe(true)
    expect(view.actionOf?.(get())).toMatchObject({ label: 'Libera no nível 2', disabled: true })
    doc.progress.level = 2
    addItem(doc.inventory, get().itemId, 96)
    const action = view.actionOf?.(get())
    expect(action?.max).toBe(3)
    action?.run?.(2, cell)
    expect(buy).toHaveBeenCalledWith(get().itemId, 2, cell)
  })
  it('targets the selected repair, keeps unavailable workshops disabled and quotes materials and time', () => {
    const doc = player()
    const order = vi.fn()
    const view = repairView(doc, () => at(6), order)
    const [dog, workshop] = view.entries()
    expect(view.actionOf?.(dog!)).toMatchObject({ locked: true, disabled: true })
    expect(view.actionOf?.(workshop!)).toMatchObject({ label: 'Em breve', disabled: true })
    doc.progress.level = 8
    doc.wallet.reis = 3500
    addItem(doc.inventory, 'lenha', 30)
    const entry = view.entries()[0]!
    expect(view.nameOf?.(entry)).toBe('Casinha do cachorro')
    expect(view.detailsOf?.(entry, 1)?.[1]).toEqual([{ text: '3.500', warn: false }, { icon: 'moeda' }, '· 2 h'])
    view.actionOf?.(entry)?.run?.(1, cell)
    expect(order).toHaveBeenCalledWith('casinha', cell)
  })
})

vi.mock('phaser', () => ({ default: { Scenes: { Events: { UPDATE: 'update', SHUTDOWN: 'shutdown' } } } }))
vi.mock('./shopFeedback', () => ({ shopFeedback: vi.fn() }))

describe('the shop adapters', () => {
  it('moves the selected chest stack in both directions, even when the grid is sorted differently', () => {
    const doc = player()
    addItem(doc.inventory, 'fogueira', 8)
    addItem(doc.inventory, 'milho', 7, 1)
    addItem(doc.chest, 'fogueira', 96)
    const run = vi.fn(() => ({ refusal: null }))
    const parts = {
      scene: { events: { on: vi.fn(), once: vi.fn() } },
      session: { store: { doc }, run },
      bag: { refresh: vi.fn() },
      play: vi.fn(),
    } as unknown as FarmChestParts
    const [put, take] = new FarmChest(parts).views
    const item = put.entries()[0]!
    expect(item.itemId).toBe('milho')
    put.actionOf?.(item)?.run?.(3, cell)
    expect(run).toHaveBeenLastCalledWith({ type: FARM_COMMAND.guardarNoBau, index: 1, qty: 3 })
    expect(put.actionOf?.(put.entries()[1]!)?.max).toBe(3)
    const stored = take.entries()[0]!
    expect(take.detailsOf?.(stored, 2)).toEqual([
      [{ icon: 'bau' }, 'Baú 96 → 94'],
      [{ icon: 'bolsa' }, 'Bolsa 8 → 10'],
    ])
    take.actionOf?.(stored)?.run?.(2, cell)
    expect(run).toHaveBeenLastCalledWith({ type: FARM_COMMAND.pegarDoBau, index: 0, qty: 2 })
    take.quick?.run()
    expect(run).toHaveBeenLastCalledWith({ type: FARM_COMMAND.guardarIguais })
  })
  it('only plays the sale on a successful reply, at the submitted slot and authoritative amount', () => {
    vi.mocked(shopFeedback).mockClear()
    const doc = player()
    addItem(doc.inventory, 'melancia', 5)
    let reply!: (answer: StallResultReply) => void
    let sell!: BagView
    const send = vi.fn()
    const parts = {
      room: {
        connection: { isOpen: true },
        send,
        onMessage: (_: string, cb: typeof reply) => {
          reply = cb
        },
      },
      bag: {
        open: (views: BagView[], i: number) => {
          sell = views[i]!
        },
        isShowing: () => true,
        refresh: vi.fn(),
      },
      store: { doc, changed: vi.fn() },
      audio: { play: vi.fn() },
    } as unknown as LurdinhaStallParts
    new LurdinhaStall(parts).openSell()
    const sellSome = () => sell.actionOf?.(sell.entries()[0]!)?.run?.(2, cell)
    sellSome()
    expect(send).toHaveBeenCalledWith(VILLAGE_MSG.stallSell, { items: [{ itemId: 'melancia', qty: 2, quality: 0 }] })
    const sale = { action: 'sell', doc, serverTime: at(6), itemId: 'melancia', qty: 2, reis: 80 } as const
    reply({ ...sale, refusal: FARM_REFUSAL.notEnoughItems })
    expect(shopFeedback).not.toHaveBeenCalled()
    sellSome()
    reply(sale)
    expect(shopFeedback).toHaveBeenCalledExactlyOnceWith(parts, cell, sale.itemId, sale.reis, false)
  })
  it('waits for confirmation before flying a crate seed and caps the purchase at daily stock', () => {
    vi.mocked(shopFeedback).mockClear()
    const events = new SessionEvents(),
      doc = player()
    const daily = CROPS.find((c) => c.unlockLevel > 5)!
    doc.progress.level = daily.unlockLevel
    doc.seedCrate.stock[daily.seedId] = 3
    let view!: BagView
    const run = vi.fn(() => ({ refusal: null }))
    const parts = {
      session: { run, store: { doc, onChange: vi.fn() }, on: events.on.bind(events) },
      bag: {
        open: (views: BagView[]) => {
          view = views[0]!
        },
        isShowing: () => true,
      },
    } as unknown as SeedCrateParts
    new SeedCrate(parts).open()
    const item = view.entries().find((e) => e.itemId === daily.seedId)!
    const action = view.actionOf?.(item)
    expect(action?.max).toBe(3)
    action?.run?.(2, cell)
    const command = { type: FARM_COMMAND.buySeed, seedId: item.itemId, qty: 2 } as const
    expect(run).toHaveBeenCalledWith(command)
    expect(shopFeedback).not.toHaveBeenCalled()
    events.emit('answered', command, { refusal: null })
    expect(shopFeedback).toHaveBeenCalledExactlyOnceWith(parts, cell, item.itemId, 2 * daily.seedPrice, true)
  })
})
