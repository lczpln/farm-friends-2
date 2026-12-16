import type Phaser from 'phaser'
import { describe, expect, it, vi } from 'vitest'
import { BAG } from '../constants/ui'

interface CapturedContent {
  layout: (left: number, top: number, alpha: number) => void
  onTap: (x: number, y: number) => void
  onPointerDown?: (x: number, y: number) => void
  onPointerCancel?: () => void
}

let capturedContent: CapturedContent | undefined

vi.mock('phaser', () => ({
  default: {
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
    isOpen = false
    setEmpty = vi.fn()
    setFooter = vi.fn()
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
  let pendingTimer: (() => void) | undefined
  const scene = {
    add: {
      rectangle: () => stubDisplayObject(),
      image: () => stubDisplayObject(),
    },
    scale: { on: vi.fn(), off: vi.fn() },
    events: { once: vi.fn() },
    textures: { getFrame: () => ({ height: 100 }) },
    tweens: { killTweensOf: vi.fn(), add: vi.fn() },
    time: {
      delayedCall: (_delay: number, callback: () => void) => {
        pendingTimer = callback
        return {
          remove: () => {
            pendingTimer = undefined
          },
        }
      },
    },
  }
  return {
    scene: scene as unknown as Phaser.Scene,
    fireLongPress: () => {
      const cb = pendingTimer
      pendingTimer = undefined
      cb?.()
    },
  }
}

describe('BagPanel long press', () => {
  it('handles the next tap normally after a long press fires and the pointer leaves the paper', () => {
    capturedContent = undefined
    const { scene, fireLongPress } = makeScene()
    const onTap = vi.fn()
    const onLongPress = vi.fn()
    const view: BagView = {
      tabIcon: 'semente-rabanete',
      title: () => 'Sementes',
      emptyTitle: 'Vazio',
      entries: () => [{ itemId: 'semente-rabanete', quality: 0, qty: 1, label: '10' }],
      onTap,
      onLongPress,
    }

    const panel = new BagPanel(scene, [view], vi.fn())
    panel.open([view])
    expect(capturedContent).toBeDefined()

    const cellPoint = BAG.cell / 2
    capturedContent!.onPointerDown?.(cellPoint, cellPoint)
    fireLongPress()
    expect(onLongPress).toHaveBeenCalledTimes(1)
    expect(onTap).not.toHaveBeenCalled()

    // Pointer leaves the paper (GAMEOBJECT_POINTER_OUT -> onPointerCancel) instead of releasing on it.
    capturedContent!.onPointerCancel?.()

    // The next tap on the cell must be handled as a normal tap, not swallowed.
    capturedContent!.onTap(cellPoint, cellPoint)
    expect(onTap).toHaveBeenCalledTimes(1)
  })
})
