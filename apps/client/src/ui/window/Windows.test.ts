import type Phaser from 'phaser'
import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { GameWindow } from './GameWindow'
import { Windows } from './Windows'

vi.mock('phaser', () => ({
  default: {
    Input: { Events: { POINTER_DOWN: 'pointerdown', GAMEOBJECT_POINTER_DOWN: 'down', GAMEOBJECT_POINTER_UP: 'up' } },
    Scale: { Events: { RESIZE: 'resize' } },
    Scenes: { Events: { SHUTDOWN: 'shutdown', POST_UPDATE: 'postupdate' } },
  },
}))

const MOUSE = { downTime: 1, getDistance: () => 0 }

function makeScene() {
  const finger = { isDown: false }
  const keyboard = new EventEmitter()
  const scale = Object.assign(new EventEmitter(), { width: 360, height: 640 })
  const input = Object.assign(new EventEmitter(), { keyboard, manager: { pointers: [finger] }, preUpdate: vi.fn() })
  const events = new EventEmitter()
  const dims: EventEmitter[] = []
  const rectangle = () => {
    const rect = Object.assign(new EventEmitter(), { visible: false })
    const chain = () => rect
    const setVisible = (visible: boolean) => Object.assign(rect, { visible })
    dims.push(rect)
    return Object.assign(rect, {
      setOrigin: chain,
      setScrollFactor: chain,
      setDepth: chain,
      setInteractive: chain,
      setSize: chain,
      setFillStyle: chain,
      setVisible,
    })
  }
  const scene = { scale, input, events, add: { rectangle }, tweens: { killTweensOf: vi.fn() } }
  return { scene: scene as unknown as Phaser.Scene, finger, keyboard, scale, input, events, dims }
}

class TestWindow extends GameWindow {
  mayClose = true
  readonly fitScreen = vi.fn()

  constructor(scene: Phaser.Scene) {
    super(scene, { colour: 0, alpha: 0.5, depth: 1 })
  }

  show(): this {
    this.opened()
    this.backdrop?.show()
    return this
  }

  override get isClosable(): boolean {
    return this.mayClose
  }

  close(): void {
    this.closed()
    this.backdrop?.hide()
  }
}

describe('the windows of a scene', () => {
  it('closes on Esc the last one opened, and never one the player may not close', () => {
    const { scene, keyboard } = makeScene()
    const [bag, gift] = [new TestWindow(scene), new TestWindow(scene)]
    gift.show().close()
    bag.show()
    gift.show()
    keyboard.emit('keydown-ESC')
    expect([bag.isOpen, gift.isOpen]).toEqual([true, false])
    bag.mayClose = false
    keyboard.emit('keydown-ESC')
    Windows.of(scene).closeAll()
    expect(bag.isOpen).toBe(true)
  })

  it('keeps the whole tap that closed a window off the world, until the finger is up', () => {
    const { scene, finger, input, events } = makeScene()
    const window = new TestWindow(scene).show()
    finger.isDown = true
    input.emit('pointerdown')
    window.close()
    events.emit('postupdate')
    expect(Windows.of(scene).takeTap([])).toBe(true)
    finger.isDown = false
    events.emit('postupdate')
    expect(Windows.of(scene).takeTap([])).toBe(false)
  })

  it('fits the open ones to a new screen size, as the frame ends', () => {
    const { scene, scale, events } = makeScene()
    const [open, shut] = [new TestWindow(scene).show(), new TestWindow(scene)]
    scale.emit('resize', { width: 640, height: 360 })
    expect(open.fitScreen).not.toHaveBeenCalled()
    events.emit('postupdate')
    events.emit('postupdate')
    expect(open.fitScreen).toHaveBeenCalledOnce()
    expect(shut.fitScreen).not.toHaveBeenCalled()
  })

  it('closes on a tap beside it, never on a drag let go there', () => {
    const { scene, dims } = makeScene()
    const window = new TestWindow(scene).show()
    dims[0]?.emit('up', MOUSE)
    dims[0]?.emit('down', MOUSE)
    dims[0]?.emit('up', { ...MOUSE, getDistance: () => 200 })
    expect(window.isOpen).toBe(true)
    dims[0]?.emit('down', MOUSE)
    dims[0]?.emit('up', MOUSE)
    expect(window.isOpen).toBe(false)
  })
})
