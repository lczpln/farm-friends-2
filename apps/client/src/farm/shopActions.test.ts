import { CROPS, FARM_REFUSAL, VILLAGE_MSG, type FishingGearReply, type StallResultReply, SATIETY } from '@ff2/shared'
import { recipeBook } from '../ui/RecipeBook'
import { receiptOf, shopPages } from '../ui/bag/shopModel'
import { recipeRows } from './recipeRows'
import { AnaShop } from '../village/AnaShop'
import { unlockLook } from '../ui/levelUp/UnlockBadge'
import { FarmChest, type FarmChestParts } from './FarmChest'
import { SeedCrate, type SeedCrateParts } from './SeedCrate'
import { SessionEvents } from './FarmSession'
import { PatriciaShop } from '../village/PatriciaShop'
import type { NpcTalk } from '../village/NpcTalk'
import { StallTrade } from '../village/StallTrade'
import { LurdinhaStall, type LurdinhaStallParts } from '../village/LurdinhaStall'
import type { BagView } from '../ui/BagPanel'
import { CHEST } from '../constants/chest'
import { shopFeedback } from './shopFeedback'
import {
  addItem,
  storeMatchingInChest,
  createPlayerDoc,
  defaultStarterLook,
  INVENTORY,
  TREE_SEED,
  FARM_COMMAND,
  orderRepair,
  settleBuilds,
  stallUnitPrice,
  type PlayerCommand,
} from '@ff2/shared'
import { describe, it, expect, vi } from 'vitest'
import { createBagView, createFarmBagViews, outgoingEntries, gearLock } from './bagViews'
import { buyAction } from './shopActions'
import type { FarmSession } from './FarmSession'
import { decorationView } from '../village/DecorationGrid'
import { houseView, repairView } from '../village/CarpentrySheet'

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
  it('bakes with the cheapest units, of mixed stars too, and names the best thing that goes in', () => {
    const doc = player()
    doc.progress.level = 27
    addItem(doc.inventory, 'lenha', 1)
    addItem(doc.inventory, 'fuba', 1, 3)
    addItem(doc.inventory, 'batata', 1, 1)
    const rowOf = (dish: string) => recipeRows('oven', doc).find(({ recipe }) => recipe.product === dish)!
    expect(rowOf('batata-assada')).toMatchObject({ available: false, label: 'Falta batata' })
    addItem(doc.inventory, 'batata', 2, 2)
    expect(rowOf('batata-assada')).toMatchObject({
      quality: 1,
      available: true,
      label: 'Assar',
      note: 'com batata ótima',
    })
    expect(rowOf('broa-de-milho').note).toBe('com fubá perfeito')
    addItem(doc.inventory, 'batata-doce', 1, 3)
    expect(rowOf('batata-doce-assada').note).toBe('com batata-doce perfeita')
    addItem(doc.inventory, 'peixe-tilapia', 1, 2)
    expect(rowOf('tilapia-assada')).toMatchObject({ quality: 2, label: 'Assar', note: 'com tilápia ótima' })
    addItem(doc.inventory, 'peixe-tilapia', 1)
    expect(rowOf('tilapia-assada')).toMatchObject({ quality: 0, label: 'Assar', note: undefined })
  })

  it('uses full shop pages, preselects the first affordable common recipe per page and names premium ingredients', () => {
    const doc = player()
    doc.progress.level = 18
    addItem(doc.inventory, 'lenha', 3)
    addItem(doc.inventory, 'fuba', 1, 3)
    addItem(doc.inventory, 'batata', 2)
    const bake = vi.fn()
    const view = recipeBook('oven', doc, bake, () => false, vi.fn())
    const dishes = view.entries()
    const dish = (id: string) => dishes.find((e) => e.itemId === id)!
    const potato = dish('batata-assada')
    const tomato = dish('tomate-seco')
    expect(dishes[view.firstPick!(dishes)]).toBe(potato)
    expect(view.actionOf!(dish('doce-de-abobora'))).toMatchObject({ disabled: true, label: 'Falta abóbora' })
    expect(view.actionOf!(tomato)).toMatchObject({ disabled: true, locked: true })
    expect(view.recipeOf!(potato)).toEqual({
      summary: [{ icon: 'energia' }, '+11', '·', { icon: 'relogio' }, '15 min'],
      ingredients: [{ itemId: 'batata', name: 'Batata', have: 2, need: 2 }],
    })
    expect(view.actionOf!(potato)).toMatchObject({ label: 'Assar', cost: { itemId: 'lenha', qty: 1 } })
    expect(receiptOf(view, tomato, 1, view.dealOf(tomato)).recipe).toBeUndefined()
    const pages = shopPages(view, 15)
    expect(pages.map((p) => p.entries.length)).toEqual([15, 15, 3])
    expect(pages[0]!.entries[view.firstPick!(pages[0]!.entries)]).toMatchObject({ itemId: 'batata-assada' })
    const action = view.actionOf!(dish('broa-de-milho'))!
    expect(action).toMatchObject({ label: 'Assar', note: 'com fubá perfeito', cost: { itemId: 'lenha', qty: 1 } })
    expect(bake).not.toHaveBeenCalled()
    action.run!(1, cell)
    expect(bake).toHaveBeenCalledWith(expect.objectContaining({ product: 'broa-de-milho' }), cell)
  })

  it('keeps the food count on the receipt and refuses a missing fuel tap without baking', () => {
    const doc = player()
    doc.progress.level = 16
    addItem(doc.inventory, 'fuba', 2)
    const notify = vi.fn()
    const bake = vi.fn()
    const view = recipeBook('oven', doc, bake, () => false, notify)
    const entry = view.entries().find((e) => e.itemId === 'broa-de-milho')!
    const receipt = receiptOf(view, entry, 1, view.dealOf(entry))
    expect(receipt.recipe?.ingredients).toEqual([{ itemId: 'fuba', name: 'Fubá', have: 2, need: 1 }])
    expect(receipt.lines).toEqual([])
    const action = view.actionOf!(entry)!
    expect(action).toMatchObject({ disabled: true, locked: true, label: 'Falta lenha' })
    expect(action.cost).toBeUndefined()
    expect(action.run).toBeUndefined()
    action.onDisabled!()
    expect(notify).toHaveBeenCalledWith('Falta lenha', 'lenha')
    expect(bake).not.toHaveBeenCalled()
  })

  it('only offers an unlocked meal at home with room for its energy and for it in the belly', () => {
    const doc = player()
    doc.progress.level = 21
    const now = at(6)
    addItem(doc.inventory, 'tomate-seco', 1, 2)
    const eat = vi.fn()
    const farm = createBagView(doc, { eat, now: () => now })
    const entry = farm.entries()[0]!
    expect(createBagView(doc).actionOf?.(entry)).toMatchObject({ locked: true, disabled: true })
    doc.energy.current = doc.energy.max
    expect(farm.actionOf?.(entry)).toMatchObject({ locked: true, disabled: true })
    doc.energy.current -= 5
    doc.satisfiedUntil = now + SATIETY.emptiesInMs
    expect(farm.actionOf?.(entry)).toMatchObject({ locked: true, disabled: true })
    doc.satisfiedUntil = now
    farm.actionOf?.(entry)?.run?.(1, cell)
    expect(eat).toHaveBeenCalledWith('tomate-seco', 2)
  })
  it('equips only seeds, only on the owner farm, without consuming them', () => {
    const doc = player()
    doc.progress.level = CROPS.find((c) => c.id === 'milho')!.unlockLevel
    for (const id of [TREE_SEED.id, 'semente-milho', 'milho']) addItem(doc.inventory, id, 1)
    const hold = vi.fn()
    const farm = createBagView(doc, { holdSeed: hold })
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
      store: { doc, now: () => 0 },
      canWork: true,
      run: (c: PlayerCommand) => {
        commands.push(c)
        return {}
      },
    } as unknown as FarmSession
    const { shipping } = createFarmBagViews(session, vi.fn(), vi.fn())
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
    const action = (stock: number) => buyAction(doc, 'semente-milho', (qty) => 10 * qty, 1, vi.fn(), stock)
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
    expect(get().mystery).toBeTruthy()
    expect(view.tabIcon).not.toBe(get().itemId)
    expect(view.actionOf?.(get())).toMatchObject({ label: 'Libera no nível 2', disabled: true })
    doc.progress.level = 2
    expect(get().mystery).toBeUndefined()
    expect(view.tabIcon).toBe(get().itemId)
    addItem(doc.inventory, get().itemId, 96)
    const action = view.actionOf?.(get())
    expect(action?.max).toBe(3)
    action?.run?.(2, cell)
    expect(buy).toHaveBeenCalledWith(get().itemId, 2, cell)
  })
  it('quotes just the next barn, asks for a plan without charging, and retires the row at twelve stalls', () => {
    const doc = player()
    const plan = vi.fn()
    const view = repairView(doc, () => at(6), vi.fn(), plan)
    const barn = () => view.entries().find((e) => e.itemId === 'desbloqueio-celeiro')
    for (const [size, next, level, price] of [
      [0, 4, 30, 150000],
      [4, 8, 34, 200000],
      [8, 12, 38, 260000],
    ] as const) {
      doc.barn.size = size
      doc.progress.level = level - 1
      expect(view.actionOf?.(barn()!)).toMatchObject({ locked: true, disabled: true })
      doc.progress.level = level
      doc.wallet.reis = price
      const entry = barn()!
      expect(view.nameOf?.(entry)).toBe('Celeiro · ' + next + ' animais')
      expect(view.dealOf?.(entry)).toMatchObject({ unit: price })
      view.actionOf?.(entry)?.run?.(1, cell)
      expect(plan).toHaveBeenLastCalledWith('barn-' + next, cell)
      expect(doc.wallet.reis).toBe(price)
    }
    doc.barn.size = 12
    expect(barn()).toBeUndefined()
  })
  it('targets the selected repair, keeps unavailable workshops disabled and quotes materials and time', () => {
    const doc = player()
    const order = vi.fn()
    const view = repairView(doc, () => at(6), order)
    const entries = view.entries()
    const [station, dog, mill, oven] = entries
    const workshop = entries.find((e) => e.itemId === 'engenho')
    expect(view.actionOf?.(oven!)).toMatchObject({ label: 'Libera no nível 16', disabled: true })
    expect(view.actionOf?.(station!)).toMatchObject({ locked: true, disabled: true })
    expect(dog?.mystery).toBeUndefined()
    expect(view.actionOf?.(mill!)).toMatchObject({ locked: true, disabled: true })
    expect(workshop?.mystery).toBeUndefined()
    expect(view.actionOf?.(dog!)).toMatchObject({ locked: true, disabled: true })
    expect(view.actionOf?.(workshop!)).toMatchObject({ label: 'Em breve', disabled: true })
    doc.progress.level = 8
    doc.wallet.reis = 3500
    addItem(doc.inventory, 'lenha', 30)
    const entry = view.entries()[1]!
    expect(view.nameOf?.(entry)).toBe('Casinha do cachorro')
    expect(view.detailsOf?.(entry, 1)?.[1]).toEqual([
      { text: '3.500', warn: false },
      { icon: 'moeda' },
      '·',
      { icon: 'relogio' },
      '2 h',
    ])
    view.actionOf?.(entry)?.run?.(1, cell)
    expect(order).toHaveBeenCalledWith('casinha', cell)
  })
  it('offers the farmhouse one room at a time, and nothing past the kitchen (#201)', () => {
    const doc = player()
    const order = vi.fn()
    let now = at(6)
    const model = { place: vi.fn(), enter: vi.fn(), leave: vi.fn(), target: cell }
    const view = houseView(doc, () => now, model, order)
    const room = view.whole!()!
    expect(view.actionOf?.(room)).toMatchObject({ label: 'Libera no nível 15', disabled: true })
    doc.progress.level = 15
    doc.wallet.reis = 35_000
    addItem(doc.inventory, 'lenha', 60)
    expect(view.detailsOf?.(room, 1)?.[0]).toEqual([
      { icon: 'lenha' },
      { text: '60', warn: false },
      { icon: 'pedra' },
      { text: '40', warn: true },
    ])
    addItem(doc.inventory, 'pedra', 40)
    expect(view).toMatchObject({ heading: 'Próximo cômodo' })
    view.actionOf?.(room)?.run?.(1, cell)
    expect(order).toHaveBeenCalledWith('casa', cell)
    expect(orderRepair(doc, 'casa', now, true)).toBeNull()
    expect(view).toMatchObject({ heading: 'Em obra' })
    expect(view.actionOf?.(room)).toMatchObject({ label: 'Em andamento', disabled: true })
    now = doc.builds[0]!.readyAt
    settleBuilds(doc, now)
    expect(view).toMatchObject({ heading: 'A casa hoje' })
    expect(view.actionOf?.(room)).toMatchObject({ label: 'Pronta', disabled: true })
  })
})

vi.mock('phaser', () => ({ default: { Scenes: { Events: { UPDATE: 'update', SHUTDOWN: 'shutdown' } } } }))
vi.mock('./shopFeedback', () => ({ shopFeedback: vi.fn() }))

describe('the shop adapters', () => {
  it('uses the catalogue names and exact inventory icons for Ana’s new level badges', () => {
    for (const [baitId, name] of [
      ['isca-viva', 'Isca viva'],
      ['isca-tucunare', 'Isca de tucunaré'],
    ] as const) {
      expect(unlockLook({ kind: 'bait', baitId })).toMatchObject({ iconId: baitId, name })
    }
  })
  it('sells one rod at a time, marks owned rods and limits the bait picker to ten or what fits', () => {
    const doc = player()
    doc.progress.level = 12
    doc.wallet.reis = 5000
    let views!: readonly BagView[]
    let reply!: (answer: FishingGearReply) => void
    const parts = {
      scene: { events: { on: vi.fn(), once: vi.fn() } },
      room: {
        connection: { isOpen: true },
        send: vi.fn(),
        onMessage: (_: string, cb: typeof reply) => {
          reply = cb
        },
      },
      store: { doc, now: () => 0, changed: vi.fn() },
      frame: vi.fn(),
      cheer: vi.fn(),
      audio: { play: vi.fn() },
      toast: { showAbove: vi.fn() },
      bag: {
        awaitTrade: vi.fn(),
        isShowing: () => true,
        blinkShortfall: vi.fn(),
        refresh: vi.fn(),

        open: (tabs: BagView[]) => {
          views = tabs
        },
      },
    } as unknown as ConstructorParameters<typeof AnaShop>[0]
    parts.trade = new StallTrade(parts)
    const ana = new AnaShop(parts)
    ana.open()
    const rods = views[0]!,
      baits = views[1]!
    expect(rods.title()).toBe('Varas')
    expect(rods.entries().map((e) => e.itemId)).toEqual([
      'ferramenta-vara',
      'ferramenta-vara-bronze',
      'ferramenta-vara-prata',
    ])
    expect(rods.entries()[2]?.mystery).toBeTruthy()
    expect(baits.entries().find((e) => e.itemId === 'isca-tucunare')?.mystery).toBeTruthy()
    const bronze = rods.entries()[1]!
    expect(bronze.mystery).toBeUndefined()
    expect(rods.dealOf(bronze)).toEqual({ kind: 'price', qty: 1, unit: 4000 })
    expect(rods.actionOf?.(bronze)?.max).toBeUndefined()
    expect(rods.actionOf?.(bronze)?.run).toBeDefined()
    expect(rods.actionOf?.(rods.entries()[2]!)).toMatchObject({ locked: true, disabled: true })
    addItem(doc.inventory, bronze.itemId, 1)
    expect(rods.actionOf?.(bronze)).toMatchObject({ disabled: true, label: 'Já tem' })
    expect(baits.title()).toBe('Iscas')
    const live = baits.entries().find((e) => e.itemId === 'isca-viva')!
    expect(baits.actionOf?.(live)?.max).toBe(10)
    const sale = { action: 'buy', itemId: live.itemId, qty: 2, serverTime: at(6), doc } as const
    baits.actionOf!(live)!.run!(sale.qty, cell)
    reply({ ...sale, refusal: 'level' })
    expect(parts.cheer).not.toHaveBeenCalled()
    baits.actionOf!(live)!.run!(sale.qty, cell)
    expect(parts.cheer).not.toHaveBeenCalled()
    reply(sale)
    expect(parts.cheer).toHaveBeenCalledOnce()
    doc.wallet.reis = 7
    expect(baits.actionOf?.(live)?.max).toBe(2)
    doc.wallet.reis = 1
    const missing = baits.actionOf!(live)!
    expect(missing).toMatchObject({ disabled: true, label: 'Faltam 2 réis' })
    expect(missing.run).toBeUndefined()
    missing.onDisabled!()
    expect(parts.bag.blinkShortfall).toHaveBeenCalledOnce()
    expect(parts.toast.showAbove).toHaveBeenCalledWith(undefined, 'Calma, prima. Campeã não dá desconto.')
    ana.open(true)
    expect(views[1]!.actionOf?.(live)?.onDisabled).toBeUndefined()
    doc.wallet.reis = 7
    doc.inventory = Array.from({ length: INVENTORY.bagSlots }, (_, i) => ({
      itemId: 'filler-' + i,
      qty: 1,
      quality: 0,
    }))
    expect(baits.actionOf?.(live)?.disabled).toBe(true)
    ana.open(true)
    const board = views[1]!
    expect(board.actionOf?.(live)).toMatchObject({ max: 2, label: 'Encomendar' })
    doc.fishing.orders.push({ itemId: live.itemId, qty: 2, day: 0 })
    expect(board.actionOf?.(live)).toMatchObject({ disabled: true, label: 'Encomendada' })
    expect(board.dealOf(live)).toEqual({ kind: 'note', words: 'Encomenda: 2' })
  })
  it('locks underlevel gifts and protects the selected gear in outgoing views', () => {
    const doc = player(),
      equip = vi.fn()
    const rod = 'ferramenta-vara-bronze',
      bait = 'isca-viva'
    const bamboo = 'ferramenta-vara'
    addItem(doc.inventory, bamboo, 1)
    addItem(doc.inventory, rod, 1)
    addItem(doc.inventory, bait, 4)
    const view = createBagView(doc, { equip })
    const action = (id: string) => view.actionOf?.(view.entries().find((e) => e.itemId === id)!)
    expect(view.entries().some((e) => e.mystery)).toBe(false)
    for (const id of [rod, bait]) expect(action(id)).toMatchObject({ locked: true, disabled: true })
    doc.progress.level = 12
    for (const id of [rod, bait]) {
      action(id)?.run?.(1, cell)
      expect(equip).toHaveBeenCalledWith(id)
    }
    doc.tools.tiers.vara = 1
    doc.fishing.bait = bait
    expect(action(rod)).toMatchObject({ label: 'Vara na mão', disabled: true })
    expect(action(bait)).toMatchObject({ label: 'Tirar do anzol' })
    const visiting = { store: { doc, now: () => 0 }, canWork: false } as unknown as FarmSession
    const visitorBag = createFarmBagViews(visiting, vi.fn(), vi.fn(), { equip }).bag[0]!
    expect(visitorBag.actionOf?.(visitorBag.entries().find((e) => e.itemId === bait)!)?.run).toBeDefined()
    const session = { store: { doc, now: () => 0 }, canWork: true } as unknown as FarmSession
    const ship = createFarmBagViews(session, vi.fn(), vi.fn()).shipping[0]!
    expect(ship.entries().map((e) => e.itemId)).toEqual([bamboo, rod, bait])
    for (const e of ship.entries()) {
      expect(e.dimmed).toBe(true)
      expect(ship.actionOf?.(e)).toEqual({ disabled: true, locked: true, label: 'Não se vende' })
    }
    const chest = new FarmChest({
      scene: { events: { on: vi.fn(), once: vi.fn() } },
      session,
    } as unknown as FarmChestParts).views[0]
    const starter = chest.entries().find((e) => e.itemId === bamboo)!
    expect(chest.actionOf?.(starter)).toMatchObject({ label: 'Guardar', max: 1 })
    for (const entry of chest.entries().filter((e) => e.itemId !== bamboo))
      expect(chest.actionOf?.(entry)).toMatchObject({ disabled: true })
    expect(outgoingEntries(doc).find((e) => e.itemId === bamboo)?.dimmed).toBe(true)
    expect(gearLock(doc, bamboo)).toBeTruthy()
    doc.tools.tiers.vara = 0
    expect(chest.actionOf?.(starter)).toMatchObject({ disabled: true, label: 'Vara na mão' })
    expect(ship.entries()[0]?.itemId).toBe(rod)
    expect(ship.actionOf?.(ship.entries()[0]!)?.run).toBeDefined()
    expect(ship.actionOf?.(ship.entries()[1]!)).toMatchObject({ disabled: true })
  })
  it('counts bamboo in the twenty slots and only displays it where it is physically stored', () => {
    const doc = player()
    const bamboo = 'ferramenta-vara'
    doc.tools.tiers.vara = 1
    addItem(doc.inventory, bamboo, 1)
    addItem(doc.inventory, 'ferramenta-vara-bronze', 1)
    addItem(doc.inventory, 'lenha', (INVENTORY.bagSlots - 2) * INVENTORY.stackMax)
    const bag = createBagView(doc)
    expect(bag.entries()).toHaveLength(INVENTORY.bagSlots)
    expect(buyAction(doc, 'semente-milho', (qty) => qty, 1, vi.fn())).toMatchObject({
      disabled: true,
      label: 'Bolsa cheia',
    })
    const run = vi.fn(() => ({ refusal: null }))
    const [put, take] = new FarmChest({
      scene: { events: { on: vi.fn(), once: vi.fn() } },
      session: { store: { doc, now: () => 0 }, run },
      bag: { refresh: vi.fn() },
      play: vi.fn(),
    } as unknown as FarmChestParts).views
    const starter = put.entries().find((entry) => entry.itemId === bamboo)!
    put.actionOf?.(starter)?.run?.(1, cell)
    expect(run).toHaveBeenCalledWith({ type: FARM_COMMAND.guardarNoBau, index: 0, qty: 1 })
    doc.chest.push(doc.inventory.shift()!)
    expect(bag.entries()).toHaveLength(INVENTORY.bagSlots - 1)
    expect(bag.entries().some((entry) => entry.itemId === bamboo)).toBe(false)
    expect(take.entries().map((entry) => entry.itemId)).toEqual([bamboo])
    expect(buyAction(doc, 'semente-milho', (qty) => qty, 1, vi.fn()).run).toBeDefined()
  })
  it('moves the selected chest stack in both directions, even when the grid is sorted differently', () => {
    const doc = player()
    addItem(doc.inventory, 'fogueira', 8)
    addItem(doc.inventory, 'milho', 7, 1)
    addItem(doc.chest, 'fogueira', 96)
    const run = vi.fn(() => ({ refusal: null }))
    const parts = {
      scene: { events: { on: vi.fn(), once: vi.fn() } },
      session: { store: { doc, now: () => 0 }, run },
      bag: { refresh: vi.fn(), shownEntries: () => [], holdSheet: () => vi.fn(), emptyCells: vi.fn() },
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
    expect(put.quick?.count()).toBe(1)
    put.quick?.run()
    expect(run).toHaveBeenLastCalledWith({ type: FARM_COMMAND.guardarIguais })
  })
  it('says everything was stored only when the chest had room for all that matched', () => {
    const store = (chestStacks: number) => {
      const doc = player()
      addItem(doc.inventory, 'milho', 7)
      doc.chest = Array.from({ length: chestStacks }, (_, k) => ({
        itemId: 'milho',
        qty: INVENTORY.stackMax - (k ? 0 : 1),
        quality: 0,
      }))
      const show = vi.fn()
      const [put] = new FarmChest({
        scene: { events: { on: vi.fn(), once: vi.fn() } },
        session: { store: { doc, now: () => 0 }, run: () => ({ refusal: storeMatchingInChest(doc) }) },
        bag: {
          shownEntries: () => doc.inventory.map((stack) => ({ ...stack })),
          cellCentre: () => null,
          tabIconCentre: () => null,
          holdSheet: () => vi.fn(),
          emptyCells: vi.fn(),
          hopTab: vi.fn(),
        },
        play: vi.fn(),
        toast: { show },
      } as unknown as FarmChestParts).views
      put.quick?.run()
      return show.mock.calls[0]?.[0] as string
    }
    expect(store(1)).toBe(CHEST.text.allStored)
    expect(store(INVENTORY.chestSlots)).toBe(CHEST.text.chestFull)
  })
  it('sells feed only at Patricia’s stall, in batches with a single exchange on confirmation', () => {
    vi.mocked(shopFeedback).mockClear()
    const doc = player()
    const send = vi.fn()
    let reply!: (answer: StallResultReply) => void
    let view!: BagView
    const parts = {
      room: {
        connection: { isOpen: true },
        send,
        onMessage: (event: string, cb: typeof reply) => {
          if (event === VILLAGE_MSG.stallResult) reply = cb
        },
      },
      scene: { textures: { exists: () => true } },
      bag: {
        open: ([first]: BagView[]) => {
          view = first!
        },
        awaitTrade: vi.fn(),
        isShowing: (current: BagView) => current === view,
        refresh: vi.fn(),
      },
      store: { doc, now: () => at(6), changed: vi.fn() },
    } as unknown as LurdinhaStallParts
    const trade = new StallTrade(parts)
    new LurdinhaStall(trade).openSeeds()
    expect(view.entries().map((e) => e.itemId)).toEqual(CROPS.map((c) => c.seedId))
    new PatriciaShop(trade, {} as NpcTalk).open()
    const feed = view.entries().find((e) => e.itemId === 'racao')!
    const action = view.actionOf!(feed)!
    expect(action.max).toBe(6)
    expect(view.dealOf!(feed, 3)).toEqual({ kind: 'price', qty: 3, unit: 150 })
    action.run!(3, cell)
    action.run!(3, cell)
    expect(send).toHaveBeenCalledExactlyOnceWith(VILLAGE_MSG.buyFeed, { qty: 3 })
    expect(shopFeedback).not.toHaveBeenCalled()
    reply({ action: 'buy', doc, serverTime: at(6), itemId: 'racao', qty: 3 })
    expect(shopFeedback).toHaveBeenCalledExactlyOnceWith(parts, cell, 'racao', 450, true)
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
        awaitTrade: vi.fn(),
        isShowing: () => true,
        refresh: vi.fn(),
      },
      store: { doc, now: () => 0, changed: vi.fn() },
      audio: { play: vi.fn() },
    } as unknown as LurdinhaStallParts
    new LurdinhaStall(new StallTrade(parts)).openSell()
    const sellSome = () => sell.actionOf?.(sell.entries()[0]!)?.run?.(2, cell)
    sellSome()
    expect(send).toHaveBeenCalledWith(VILLAGE_MSG.stallSell, {
      to: 'lurdinha',
      items: [{ itemId: 'melancia', qty: 2, quality: 0 }],
    })
    const sale = { action: 'sell', doc, serverTime: at(6), itemId: 'melancia', qty: 2, reis: 80 } as const
    reply({ ...sale, refusal: FARM_REFUSAL.notEnoughItems })
    expect(shopFeedback).not.toHaveBeenCalled()
    sellSome()
    reply(sale)
    expect(shopFeedback).toHaveBeenCalledExactlyOnceWith(parts, cell, sale.itemId, sale.reis, false)
  })
  it('buys fish at Ana’s with Tia Lurdinha’s price and the same reputation bonuses (Lucas 2026-12-31)', () => {
    const doc = player()
    doc.progress.level = 12
    addItem(doc.inventory, 'peixe-tilapia', 10)
    addItem(doc.inventory, 'melancia', 5)
    let views!: readonly BagView[]
    const send = vi.fn()
    const parts = {
      scene: { events: { on: vi.fn(), once: vi.fn() } },
      room: { connection: { isOpen: true }, send, onMessage: vi.fn() },
      store: { doc, now: () => 0 },
      frame: vi.fn(),
      bag: { awaitTrade: vi.fn(), isShowing: () => true, open: (tabs: BagView[]) => (views = tabs) },
    } as unknown as ConstructorParameters<typeof AnaShop>[0]
    parts.trade = new StallTrade(parts)
    const ana = new AnaShop(parts)
    ana.open(true)
    expect(views.map((view) => view.title())).toEqual(['Varas', 'Iscas'])
    ana.open()
    const [, baits, sell] = views as [BagView, BagView, BagView]
    expect(sell.title()).toBe('Vender')
    const [fish, melon] = sell.entries()
    expect([fish?.itemId, fish?.dimmed, melon?.dimmed]).toEqual(['peixe-tilapia', undefined, true])
    expect(sell.actionOf!(melon!)).toMatchObject({ locked: true, label: 'Ela não compra' })
    const unit = stallUnitPrice({ itemId: 'peixe-tilapia', quality: 0 })
    expect(sell.dealOf(fish!, 10)).toEqual({ kind: 'price', qty: 10, unit })
    doc.reputation = -100
    const malandro = { total: unit * 10 + Math.round(unit * 10 * 0.3), perk: { percent: expect.closeTo(30) } }
    expect(sell.dealOf(fish!, 10)).toMatchObject(malandro)
    doc.reputation = 100
    expect(sell.dealOf(fish!, 10)).toEqual({ kind: 'price', qty: 10, unit })
    const bait = baits.entries().find(({ itemId }) => itemId === 'isca-boa')!
    expect(baits.dealOf(bait, 10)).toMatchObject({ perk: { percent: expect.closeTo(-10) } })
    sell.actionOf!(fish!)!.run!(4, cell)
    const items = [{ itemId: 'peixe-tilapia', qty: 4, quality: 0 }]
    expect(send).toHaveBeenCalledExactlyOnceWith(VILLAGE_MSG.stallSell, { to: 'ana', items })
  })
  it('still says the amount when the sheet closed before the answer', async () => {
    const real = await vi.importActual<{ shopFeedback: typeof shopFeedback }>('./shopFeedback')
    const showChange = vi.fn()
    const parts = { hud: { showChange } } as unknown as Parameters<typeof shopFeedback>[0]
    real.shopFeedback(parts, undefined, 'melancia', 80, false)
    real.shopFeedback(parts, undefined, 'melancia', 80, true)
    expect(showChange.mock.calls).toEqual([[80], [-80]])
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
      session: { run, store: { doc, now: () => 0, onChange: vi.fn() }, on: events.on.bind(events) },
      bag: {
        open: (views: BagView[]) => {
          view = views[0]!
        },
        awaitTrade: vi.fn(),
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
    events.emit('answered', command, { refusal: null }, 1)
    expect(shopFeedback).toHaveBeenCalledExactlyOnceWith(parts, cell, item.itemId, 2 * daily.seedPrice, true)
  })
})
