import { createPlayerDoc, defaultStarterLook } from '@ff2/shared'
import { PlayerStore } from '../state/PlayerStore'
import type Phaser from 'phaser'
import { describe, expect, it, vi } from 'vitest'
import { MYSTERY_COLOUR, TRADE_FEEL } from '../constants/shop'
import { levelLock } from './bag/shopModel'
import { StallTrade } from '../village/StallTrade'
import { PatriciaShop } from '../village/PatriciaShop'
import type { LurdinhaStallParts } from '../village/LurdinhaStall'
import type { NpcTalk } from '../village/NpcTalk'
import { ICONS_KEY, LOADING_HEN } from '../constants/entry'
import { BAG, BAG_SLOT } from '../constants/ui'
import type { FooterContent } from './bag/footerDeal'

interface CapturedContent {
  layout: (left: number, top: number, alpha: number) => void
  onTap: (x: number, y: number) => void
  onPointerDown?: (x: number, y: number) => void
  onPointerMove?: (x: number, y: number) => void
  onPointerCancel?: () => void
}

let capturedContent: CapturedContent | undefined
/** The footers the panel asked for, last one last. */
const footers: (FooterContent | undefined)[] = []

vi.mock('phaser', () => ({
  default: {
    TintModes: { FILL: 1, MULTIPLY: 0 },
    Core: { Events: { BLUR: 'blur' } },
    Input: { Events: { POINTER_UP_OUTSIDE: 'outside' } },
    Scale: { Events: { RESIZE: 'resize' } },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
  },
}))

vi.mock('./bag/BagButton', () => ({
  BagButton: class {
    readonly corner = { top: 400, right: 400 }
    layout = vi.fn()
    seen = vi.fn()
  },
}))

vi.mock('./bag/BagSheet', () => ({
  BagSheet: class {
    isSettled = true
    isOpen = false
    setEmpty = vi.fn()
    setFooter = vi.fn((content: FooterContent | undefined) => footers.push(content))
    show = vi.fn((_tabs: unknown, _active: number, _rows: number, content: CapturedContent) => {
      capturedContent = content
      const opening = !this.isOpen
      this.isOpen = true
      content.layout(0, 0, 1)
      return opening
    })
    close = vi.fn(() => {
      this.isOpen = false
    })
  },
}))

const shakeAction = vi.fn()
const closeInfo = vi.fn()
vi.mock('./bag/ShopControls', () => ({
  ShopControls: class {
    layout = vi.fn()
    hide = vi.fn()
    setHeader = vi.fn()
    setReceipt = vi.fn()
    press = vi.fn()
    shakeAction = shakeAction
    closeInfo = closeInfo
    hit(x: number, y: number) {
      if (y < 400) return
      return x < 45 ? 'minus' : x < 90 ? 'value' : x < 135 ? 'plus' : 'act'
    }
  },
}))

vi.mock('./icons', () => ({
  iconFrame: () => 'icon',
}))

vi.mock('./kit/pressedSlot', () => ({
  ensurePressedSlotTexture: vi.fn(),
  CountBadge: class {
    setVisible = vi.fn()
    setText = vi.fn()
    placeBottomRight = vi.fn()
  },
}))

vi.mock('./kit/feel', () => ({
  pressFeel: vi.fn(),
  prefersReducedMotion: () => false,
}))

import { BagPanel, type BagView } from './BagPanel'

function stubDisplayObject() {
  const obj = {
    x: 0,
    y: 0,
    width: 32,
    height: 32,
    tint: 0,
    mode: 0,
    setTintMode: (mode: number) => {
      obj.mode = mode
      return obj
    },
    setTint: (tint: number) => {
      obj.tint = tint
      return obj
    },
    clearTint: () => {
      obj.tint = 0
      return obj
    },
    visible: true,
    setStrokeStyle: () => obj,
    setScrollFactor: () => obj,
    setDepth: () => obj,
    setVisible: (v: boolean) => {
      obj.visible = v
      return obj
    },
    setScale: () => obj,
    setOrigin: () => obj,
    setFrame: () => obj,
    texture: '',
    setTexture: (key: string) => {
      obj.texture = key
      return obj
    },
    setPosition: (x: number, y: number) => {
      obj.x = x
      obj.y = y
      return obj
    },
    setSize: () => obj,
    setAlpha: () => obj,
  }
  return obj
}

function makeStore() {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: 0,
  })
  return new PlayerStore(doc, { now: () => 0 } as PlayerStore['clock'])
}

function makeScene() {
  const images: ReturnType<typeof stubDisplayObject>[] = []
  const timers = new Set<{ at: number; run: () => void }>()
  const fire = (due: (at: number) => boolean) => {
    for (const timer of [...timers]) if (due(timer.at) && timers.delete(timer)) timer.run()
  }
  const time = {
    now: 10_000,
    delayedCall: (delay: number, run: () => void) => {
      const timer = { at: time.now + delay, run }
      timers.add(timer)
      return { remove: () => timers.delete(timer) }
    },
  }
  const scene = {
    game: { canvas: new EventTarget(), events: { on: vi.fn(), off: vi.fn() } },
    input: { on: vi.fn(), off: vi.fn() },
    add: {
      rectangle: () => stubDisplayObject(),
      image: (_x: number, _y: number, texture: string) => {
        const image = stubDisplayObject()
        image.texture = texture
        images.push(image)
        return image
      },
    },
    scale: { on: vi.fn(), off: vi.fn() },
    events: { once: vi.fn() },
    textures: { getFrame: () => ({ height: 100 }), exists: () => true },
    tweens: { killTweensOf: vi.fn(), add: vi.fn() },
    time,
  }
  return {
    images,
    time,
    scene: scene as unknown as Phaser.Scene,
    pass: (ms: number) => {
      time.now += ms
      fire((at) => at <= time.now)
    },
    fireLongPress: () => fire(() => true),
  }
}

function openShop(max = 10) {
  const { scene, fireLongPress } = makeScene()
  const run = vi.fn(),
    play = vi.fn()
  const view: BagView = {
    shop: true,
    tabIcon: 'semente',
    title: () => 'Sementes',
    emptyTitle: 'Vazio',
    entries: () => ['semente-rabanete', 'semente-alface'].map((itemId) => ({ itemId, quality: 0, qty: 1, label: '' })),
    dealOf: () => ({ kind: 'price', qty: 1, unit: 5 }),
    actionOf: () => ({ label: 'Comprar', max, run }),
  }
  const panel = new BagPanel(scene, [view], play, makeStore())
  panel.open([view])
  play.mockClear()
  const content = capturedContent!
  const tap = (x: number, y = 404) => {
    content.onPointerDown?.(x, y)
    content.onTap(x, y)
  }
  return { panel, content, fireLongPress, tap, run, play }
}

/** A stall that sells whole stacks, each sale waiting for the server's `answer`. */
function openSale(...stacks: [string, number][]) {
  const { scene, pass } = makeScene()
  const held = new Map(stacks)
  const sent: string[] = []
  let sell = () => {}
  const view = (itemIds: () => string[]): BagView => ({
    shop: true,
    tabIcon: 'moeda',
    title: () => 'Vender',
    emptyTitle: 'Vazio',
    entries: () => itemIds().map((itemId) => ({ itemId, quality: 0, qty: held.get(itemId) ?? 1, label: '' })),
    dealOf: () => ({ kind: 'price', qty: 1, unit: 5 }),
    actionOf: ({ itemId, qty: max }) => ({
      label: 'Vender',
      max,
      startMax: true,
      run: (qty) => {
        sent.push(itemId + ' ' + qty)
        sell = () => {
          if (max > qty) held.set(itemId, max - qty)
          else held.delete(itemId)
        }
        panel.awaitTrade()
      },
    }),
  })
  const tabs = [view(() => [...held.keys()]), view(() => ['semente-milho'])]
  const panel: BagPanel = new BagPanel(scene, tabs, vi.fn(), makeStore())
  panel.open(tabs)
  const content = capturedContent!
  const cell = (index: number) => ({ x: 1 + 58 * index + 29, y: 85 })
  const tap = ({ x, y }: { x: number; y: number }) => {
    content.onPointerDown?.(x, y)
    content.onTap(x, y)
  }
  const shown = () => panel.shownEntries().map((entry) => entry.itemId)
  const answer = () => {
    sell()
    panel.tradeDone()
  }
  return { panel, tabs, content, pass, sent, cell, tap, shown, answer, act: { x: 212, y: 404 } }
}

describe('a trade on the action plank', () => {
  it('sends one trade however often it is pressed before the answer, then shows the next stack at once', () => {
    const { pass, tap, act, sent, shown, answer } = openSale(['alface', 2], ['milho', 3])
    tap(act)
    pass(5_000)
    tap(act)
    expect(sent).toEqual(['alface 2'])
    expect(shown()).toEqual(['alface', 'milho'])
    answer()
    expect(shown()).toEqual(['milho'])
  })
  it('sells the next stack only once the player has had time to see it', () => {
    const { pass, tap, act, sent, answer } = openSale(['alface', 2], ['milho', 3])
    tap(act)
    pass(TRADE_FEEL.doubleTapMs)
    answer()
    pass(TRADE_FEEL.nextStackMs - 1)
    tap(act)
    expect(sent).toEqual(['alface 2'])
    pass(1)
    tap(act)
    expect(sent).toEqual(['alface 2', 'milho 3'])
  })
  it('sells more of the same stack as soon as a double tap is ruled out', () => {
    const { pass, tap, act, sent, answer } = openSale(['alface', 5])
    tap({ x: 24, y: 404 })
    tap(act)
    answer()
    pass(TRADE_FEEL.doubleTapMs - 1)
    tap(act)
    expect(sent).toEqual(['alface 4'])
    pass(1)
    tap(act)
    expect(sent).toEqual(['alface 4', 'alface 1'])
  })
  it('sells another stack at once when the player picked it', () => {
    const { tap, act, cell, sent, answer } = openSale(['alface', 2], ['milho', 3], ['couve', 4])
    tap(act)
    answer()
    tap(cell(1))
    tap(act)
    expect(sent).toEqual(['alface 2', 'couve 4'])
  })
  it('takes the next press again after a refusal', () => {
    const { panel, tap, act, sent } = openSale(['alface', 2])
    tap(act)
    panel.tradeRefused()
    tap(act)
    expect(sent).toEqual(['alface 2', 'alface 2'])
  })
  it('selects the item the finger was on, though the grid closed up under it', () => {
    const { panel, content, tap, act, cell, shown, answer } = openSale(['alface', 2], ['milho', 3], ['couve', 4])
    tap(act)
    const { x, y } = cell(1)
    content.onPointerDown?.(x, y)
    answer()
    content.onTap(x, y)
    expect(shown()).toEqual(['milho', 'couve'])
    expect(panel.selectedEntry()?.itemId).toBe('milho')
  })
  it('leaves the plank alone when the answer comes to a sheet opened anew, and starts another sum', () => {
    const { panel, tabs, tap, act, sent, answer } = openSale(['alface', 2], ['milho', 3])
    tap(act)
    const row = panel.tradeRow
    panel.close()
    panel.open(tabs)
    expect(panel.tradeRow).not.toBe(row)
    answer()
    tap(act)
    expect(sent).toEqual(['alface 2', 'milho 3'])
  })
})

describe('BagPanel shop controls', () => {
  it('opens Patricia’s grid on feed before the animals and restores the icon atlas in the next shop', () => {
    const { scene, images } = makeScene()
    const bag = new BagPanel(scene, [], vi.fn(), makeStore())
    const doc = {
      progress: { level: 22 },
      coop: { size: 4, hens: [] },
      barn: { size: 4, animals: [] },
      wallet: { reis: 16000 },
      inventory: [],
      reputation: 0,
      reputationDay: 0,
    }
    const send = vi.fn()
    const shop = new PatriciaShop(
      new StallTrade({
        scene,
        bag,
        room: { onMessage: vi.fn(), send, connection: { isOpen: true } },
        store: { doc, now: () => 0 },
        toast: { show: vi.fn() },
      } as unknown as LurdinhaStallParts),
      {} as NpcTalk,
    )
    shop.open()
    const slots = images.filter((image) => image.visible && image.texture === BAG_SLOT.key)
    expect(slots).toHaveLength(BAG.columns * 3)
    const icon = images.find((image) => image.visible && image.texture === LOADING_HEN.textureKey)
    expect(icon).toMatchObject({ x: slots[1]!.x, y: slots[1]!.y })
    expect(bag.footer()).toMatchObject({ name: 'Ração', amount: 150 })
    const tap = (x: number, y: number) => {
      capturedContent!.onPointerDown?.(x, y)
      capturedContent!.onTap(x, y)
    }
    tap(slots[1]!.x, slots[1]!.y)
    expect(bag.footer()?.name).toBe('Galinha')
    for (const [index, kind, level, price, name] of [
      [2, 'vaca', 30, 8000, 'Vaca'],
      [3, 'cabra', 34, 15000, 'Cabra'],
    ] as const) {
      const animal = images.find((i) => i.visible && i.texture === 'personagem_' + kind)!
      expect(animal).toMatchObject({ x: slots[index]!.x, y: slots[index]!.y, tint: MYSTERY_COLOUR })
      tap(animal.x, animal.y)
      expect(bag.footer()?.name).toBe('???')
      tap(200, 404)
      expect(send).not.toHaveBeenCalled()
      doc.progress.level = level
      bag.refresh()
      expect(animal.tint).toBe(0)
      expect(bag.footer()).toMatchObject({ name, amount: price })
    }
    tap(200, 404)
    expect(send).toHaveBeenCalledWith('comprarAnimal', { kind: 'cabra' })
    bag.open([
      {
        shop: true,
        tabIcon: 'semente',
        title: () => 'Comprar',
        emptyTitle: 'Vazio',
        entries: () =>
          ['semente-rabanete', 'semente-alface'].map((itemId) => ({ itemId, quality: 0, qty: 0, label: '' })),
        dealOf: () => ({ kind: 'price', qty: 1, unit: 150 }),
      },
    ])
    expect(icon?.texture).toBe(ICONS_KEY)
  })

  it('conceals the offer until its level opens, then clears the pooled tint and restores the receipt', () => {
    const { scene, images } = makeScene()
    let gated = true
    const view: BagView = {
      shop: true,
      tabIcon: 'semente',
      title: () => 'Sementes',
      emptyTitle: 'Vazio',
      entries: () => [
        { itemId: 'semente-feijao', quality: 0, qty: 1, label: '', ...levelLock(gated, 'Cresce em vagens') },
      ],
      nameOf: () => 'Feijão',
      dealOf: () => ({ kind: 'price', unit: 10, qty: 1 }),
      actionOf: () =>
        gated ? { disabled: true, locked: true, label: 'Libera no nível 2' } : { label: 'Faltam réis', disabled: true },
    }
    const panel = new BagPanel(scene, [view], vi.fn(), makeStore())
    panel.open([view])
    expect(panel.footer()).toEqual({ name: '???', receipt: [{ kind: 'word', text: 'Cresce em vagens' }] })
    const hidden = images.find((i) => i.tint === MYSTERY_COLOUR)
    expect(hidden?.mode).toBe(1)
    gated = false
    panel.refresh()
    expect(hidden).toMatchObject({ tint: 0, mode: 0 })
    expect(panel.footer()).toMatchObject({ name: 'Feijão', amount: 10 })
  })
  it('repeats only while held, stops outside and requires an explicit action', () => {
    const { panel, content, fireLongPress, tap, run } = openShop()
    content.onPointerDown?.(112, 404)
    fireLongPress()
    expect(panel.selectedQty).toBe(3)
    expect(panel.footer()?.amount).toBe(15)
    content.onPointerMove?.(160, 404)
    fireLongPress()
    content.onTap(160, 404)
    expect(panel.selectedQty).toBe(3)
    expect(run).not.toHaveBeenCalled()
    tap(212)
    expect(run).toHaveBeenCalledWith(3, expect.objectContaining({ x: expect.any(Number) }))
    content.onPointerDown?.(24, 404)
    content.onPointerCancel?.()
    fireLongPress()
    expect(panel.selectedQty).toBe(2)
  })
  it('toggles the maximum, resets for another selection and never buys by tapping a slot twice', () => {
    const { panel, tap, run } = openShop()
    closeInfo.mockClear()
    tap(68)
    expect(panel.selectedQty).toBe(10)
    // A new quantity shows its total: the seed's open card closes.
    expect(closeInfo).toHaveBeenCalledTimes(1)
    tap(68)
    expect(panel.selectedQty).toBe(1)
    tap(112)
    tap(88, 85)
    tap(88, 85)
    expect(panel.selectedEntry()?.itemId).toBe('semente-alface')
    expect(panel.selectedQty).toBe(1)
    expect(run).not.toHaveBeenCalled()
  })
  it('speaks for the whole view until a cell is picked, and again once it is let go (#765)', () => {
    const { scene } = makeScene()
    let waiting = true
    const view: BagView = {
      shop: true,
      tabIcon: 'cesta',
      title: () => 'Sua banca',
      emptyTitle: 'Vazio',
      // The same item on two slots: only the slot tells them apart.
      entries: () => [0, 1].map((slot) => ({ itemId: 'milho', quality: 0, qty: 1, label: '', slot })),
      whole: () => (waiting ? { itemId: 'moeda', quality: 0, qty: 2, label: '' } : undefined),
      nameOf: ({ slot }) => (slot === undefined ? 'Pra coletar' : 'Milho ' + slot),
      dealOf: () => ({ kind: 'price', qty: 1, unit: 5 }),
      actionOf: () => ({ label: 'Coletar' }),
    }
    const panel = new BagPanel(scene, [view], vi.fn(), makeStore())
    panel.open([view])
    const tapSecond = () => {
      capturedContent!.onPointerDown?.(88, 85)
      capturedContent!.onTap(88, 85)
    }
    expect(panel.footer()?.name).toBe('Pra coletar')
    tapSecond()
    panel.refresh()
    expect(panel.footer()?.name).toBe('Milho 1')
    tapSecond()
    expect(panel.footer()?.name).toBe('Pra coletar')
    waiting = false
    panel.refresh()
    expect(panel.footer()?.name).toBe('Milho 0')
  })
  it('keeps all three controls inert at a one-unit cap', () => {
    const { panel, tap, run, play } = openShop(1)
    for (const x of [24, 68, 112]) tap(x)
    expect(panel.selectedQty).toBe(1)
    expect(play).not.toHaveBeenCalled()
    expect(run).not.toHaveBeenCalled()
  })
  it('still takes an ordinary cell tap in the gift picker', () => {
    const { scene } = makeScene()
    const onTap = vi.fn()
    const gift: BagView = {
      tabIcon: 'bolsa',
      title: () => 'Presente',
      emptyTitle: 'Vazio',
      entries: () => [{ itemId: 'alface', qty: 2, quality: 0, label: '2' }],
      dealOf: () => ({ kind: 'price', qty: 2, unit: 7 }),
      onTap,
    }
    const panel = new BagPanel(scene, [gift], vi.fn(), makeStore())
    panel.open([gift])
    capturedContent!.onTap(BAG.cell / 2, BAG.cell / 2)
    expect(onTap).toHaveBeenCalledTimes(1)
    expect(footers.at(-1)?.amount).toBe(14)
  })
  it('shakes a locked action plank and calls onDisabled without closing the panel (#636)', () => {
    shakeAction.mockClear()
    const { scene } = makeScene()
    const onDisabled = vi.fn()
    const play = vi.fn()
    const view: BagView = {
      shop: true,
      tabIcon: 'bolsa',
      title: () => 'Bolsa',
      emptyTitle: 'Vazio',
      entries: () => [{ itemId: 'semente-melancia', qty: 2, quality: 0, label: '2' }],
      dealOf: () => ({ kind: 'note', words: 'SEMENTE' }),
      actionOf: () => ({ label: 'Nível 5', locked: true, disabled: true, onDisabled }),
    }
    const panel = new BagPanel(scene, [view], play, makeStore())
    panel.open([view])
    capturedContent!.onPointerDown?.(200, 404)
    capturedContent!.onTap(200, 404)
    expect(shakeAction).toHaveBeenCalledTimes(1)
    expect(onDisabled).toHaveBeenCalledTimes(1)
    expect(panel.isOpen).toBe(true)
    expect(panel.actionLabel()).toBe('Nível 5')
  })
})

it('tracks the live bag only while open and preserves the selected stack across inventory changes', () => {
  const { scene } = makeScene()
  const store = makeStore()
  const { doc } = store
  doc.inventory = [{ itemId: 'milho', quality: 0, qty: 2 }]
  const entries = vi.fn(() => doc.inventory.map((stack) => ({ ...stack, label: String(stack.qty) })))
  const view: BagView = {
    shop: true,
    tabIcon: 'semente',
    title: () => 'Bolsa',
    emptyTitle: 'Vazio',
    entries,
    dealOf: () => ({ kind: 'price', qty: 1, unit: 5 }),
  }
  let busy = true
  const panel = new BagPanel(scene, [view], vi.fn(), store, () => busy)
  panel.toggle()
  expect(panel.isOpen).toBe(false)
  store.changed()
  expect(entries).not.toHaveBeenCalled()
  busy = false
  panel.toggle()
  doc.inventory = doc.inventory.map((stack) => ({ ...stack }))
  store.changed()
  expect(entries).toHaveBeenCalledTimes(1)
  doc.inventory[0]!.qty++
  store.changed()
  expect(panel.selectedEntry()).toMatchObject({ itemId: 'milho', qty: 3 })
  doc.inventory.unshift({ itemId: 'alface', quality: 0, qty: 1 })
  store.changed()
  expect(panel.shownEntries()).toHaveLength(2)
  expect(panel.selectedEntry()?.itemId).toBe('milho')
  doc.inventory.pop()
  store.changed()
  expect(panel.selectedEntry()?.itemId).toBe('alface')
  panel.open([{ ...view }])
  entries.mockClear()
  doc.inventory.length = 0
  store.changed()
  expect(entries).not.toHaveBeenCalled()
  panel.toggle()
  expect(panel.shownEntries()).toHaveLength(0)
  for (const [event, handler] of vi.mocked(scene.events.once).mock.calls) {
    if (event === 'shutdown') handler()
  }
  doc.inventory.push({ itemId: 'milho', quality: 0, qty: 2 })
  store.changed()
  expect(entries).toHaveBeenCalledTimes(1)
})
