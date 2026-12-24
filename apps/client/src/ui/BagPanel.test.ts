import type Phaser from 'phaser'
import { describe, expect, it, vi } from 'vitest'
import { MYSTERY_COLOUR } from '../constants/shop'
import { SHOP_REPEAT_GUARD_MS } from '../constants/shop'
import { levelLock } from './bag/shopModel'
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
    hide = vi.fn(() => {
      this.isOpen = false
    })
  },
}))

const shakeAction = vi.fn()
vi.mock('./bag/ShopControls', () => ({
  ShopControls: class {
    layout = vi.fn()
    hide = vi.fn()
    setHeader = vi.fn()
    setReceipt = vi.fn()
    press = vi.fn()
    shakeAction = shakeAction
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

function makeScene() {
  const images: ReturnType<typeof stubDisplayObject>[] = []
  let pendingTimer: (() => void) | undefined
  const time = {
    now: 10_000,
    delayedCall: (_delay: number, callback: () => void) => {
      pendingTimer = callback
      return {
        remove: () => {
          pendingTimer = undefined
        },
      }
    },
  }
  const scene = {
    game: { canvas: new EventTarget(), events: { on: vi.fn() } },
    input: { on: vi.fn() },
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
    fireLongPress: () => {
      const cb = pendingTimer
      pendingTimer = undefined
      cb?.()
    },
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
  const panel = new BagPanel(scene, [view], play)
  panel.open([view])
  play.mockClear()
  const content = capturedContent!
  const tap = (x: number, y = 404) => {
    content.onPointerDown?.(x, y)
    content.onTap(x, y)
  }
  return { panel, content, fireLongPress, tap, run, play }
}

/** A stall that sells whole stacks: each sale is answered at once, its coins still flying until `land`. */
function openSale(...stacks: [string, number][]) {
  const { scene, time } = makeScene()
  const held = new Map(stacks)
  const sold: string[] = []
  let land = () => {}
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
      run: (qty, centre) => {
        sold.push(itemId + ' ' + qty)
        const left = max - qty
        if (left > 0) held.set(itemId, left)
        else held.delete(itemId)
        land = panel.beginExchange(centre)
        panel.refresh()
      },
    }),
  })
  const tabs = [view(() => [...held.keys()]), view(() => ['semente-milho'])]
  const panel: BagPanel = new BagPanel(scene, tabs, vi.fn())
  panel.open(tabs)
  const content = capturedContent!
  const cell = (index: number) => ({ x: 1 + 58 * index + 29, y: 85 })
  const tap = ({ x, y }: { x: number; y: number }) => {
    content.onPointerDown?.(x, y)
    content.onTap(x, y)
  }
  const shown = () => panel.shownEntries().map((entry) => entry.itemId)
  return { panel, content, time, sold, cell, tap, shown, land: () => land(), act: { x: 212, y: 404 } }
}

describe('the sheet while the coins fly', () => {
  it('holds the sold stack on show until the coins land when nobody touches it', () => {
    const { tap, act, shown, land } = openSale(['alface', 2], ['milho', 3])
    tap(act)
    expect(shown()).toEqual(['alface', 'milho'])
    land()
    expect(shown()).toEqual(['milho'])
  })
  it('selects the item the finger was on, though the grid closed up under it', () => {
    const { panel, tap, act, cell, shown } = openSale(['alface', 2], ['milho', 3], ['couve', 4])
    tap(act)
    tap(cell(1))
    expect(shown()).toEqual(['milho', 'couve'])
    expect(panel.selectedEntry()?.itemId).toBe('milho')
  })
  it('never sells twice on a double tap, and keeps the show going', () => {
    const { time, tap, act, sold, shown } = openSale(['alface', 2], ['milho', 3])
    tap(act)
    time.now += SHOP_REPEAT_GUARD_MS - 1
    tap(act)
    expect(sold).toEqual(['alface 2'])
    expect(shown()).toEqual(['alface', 'milho'])
  })
  it('sells more of the same stack once the double tap is ruled out', () => {
    const { time, tap, act, sold } = openSale(['alface', 5])
    tap({ x: 24, y: 404 })
    tap(act)
    time.now += SHOP_REPEAT_GUARD_MS
    tap(act)
    expect(sold).toEqual(['alface 4', 'alface 1'])
  })
  it('only shows the next stack when the sold one was still on show, then sells it', () => {
    const { time, tap, act, sold, shown } = openSale(['alface', 2], ['milho', 3])
    tap(act)
    time.now += SHOP_REPEAT_GUARD_MS
    tap(act)
    expect(shown()).toEqual(['milho'])
    expect(sold).toEqual(['alface 2'])
    tap(act)
    expect(sold).toEqual(['alface 2', 'milho 3'])
  })
  it('sells another stack at once when the player picked it', () => {
    const { tap, act, cell, sold } = openSale(['alface', 2], ['milho', 3])
    tap(act)
    tap(cell(1))
    tap(act)
    expect(sold).toEqual(['alface 2', 'milho 3'])
  })
  it('keeps a tap that began before the answer came', () => {
    const { panel, content, cell, shown } = openSale(['alface', 2], ['milho', 3])
    const { x, y } = cell(1)
    content.onPointerDown?.(x, y)
    panel.beginExchange(cell(0))
    panel.refresh()
    content.onTap(x, y)
    expect(shown()).toEqual(['alface', 'milho'])
    expect(panel.selectedEntry()?.itemId).toBe('milho')
  })
})

describe('BagPanel shop controls', () => {
  it('shows the whole grid with Patricia’s hen and two level-gated animals and restores the icon atlas in the next shop', () => {
    const { scene, images } = makeScene()
    const bag = new BagPanel(scene, [], vi.fn())
    const doc = {
      progress: { level: 22 },
      coop: { size: 4, hens: [] },
      barn: { size: 4, animals: [] },
      wallet: { reis: 16000 },
      reputation: 0,
      reputationDay: 0,
    }
    const send = vi.fn()
    const shop = new PatriciaShop(
      {
        scene,
        bag,
        room: { onMessage: vi.fn(), send, connection: { isOpen: true } },
        store: { doc, now: () => 0 },
        toast: { show: vi.fn() },
      } as unknown as LurdinhaStallParts,
      {} as NpcTalk,
    )
    shop.open()
    const slots = images.filter((image) => image.visible && image.texture === BAG_SLOT.key)
    expect(slots).toHaveLength(BAG.columns * 3)
    const icon = images.find((image) => image.visible && image.texture === LOADING_HEN.textureKey)
    expect(icon).toMatchObject({ x: slots[0]!.x, y: slots[0]!.y })
    expect(bag.footer()?.name).toBe('Galinha')
    const tap = (x: number, y: number) => {
      capturedContent!.onPointerDown?.(x, y)
      capturedContent!.onTap(x, y)
    }
    for (const [index, kind, level, price, name] of [
      [1, 'vaca', 30, 8000, 'Vaca'],
      [2, 'cabra', 34, 15000, 'Cabra'],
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
        entries: () => [{ itemId: 'racao', quality: 0, qty: 0, label: '' }],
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
    const panel = new BagPanel(scene, [view], vi.fn())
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
    tap(68)
    expect(panel.selectedQty).toBe(10)
    tap(68)
    expect(panel.selectedQty).toBe(1)
    tap(112)
    tap(88, 85)
    tap(88, 85)
    expect(panel.selectedEntry()?.itemId).toBe('semente-alface')
    expect(panel.selectedQty).toBe(1)
    expect(run).not.toHaveBeenCalled()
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
    const panel = new BagPanel(scene, [gift], vi.fn())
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
    const panel = new BagPanel(scene, [view], play)
    panel.open([view])
    capturedContent!.onPointerDown?.(200, 404)
    capturedContent!.onTap(200, 404)
    expect(shakeAction).toHaveBeenCalledTimes(1)
    expect(onDisabled).toHaveBeenCalledTimes(1)
    expect(panel.isOpen).toBe(true)
    expect(panel.actionLabel()).toBe('Nível 5')
  })
})
