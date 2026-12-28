import type Phaser from 'phaser'
import { afterEach, expect, it, vi } from 'vitest'
import { LevelUpCelebration, type LevelUpStage } from './LevelUpCelebration'

vi.mock('phaser', () => ({
  default: {
    Input: {
      Events: { GAMEOBJECT_POINTER_DOWN: 'down', GAMEOBJECT_POINTER_MOVE: 'move', GAMEOBJECT_POINTER_UP: 'up' },
    },
    Scale: { Events: {} },
    Scenes: { Events: {} },
  },
}))
vi.mock('../textInk', () => ({ centreInkOn: vi.fn() }))
vi.mock('../kit/Sparks', () => ({ Sparks: class {} }))
vi.mock('./SunRays', () => ({
  SunRays: class {
    move() {}
  },
}))
vi.mock('./UnlockBadge', () => ({
  UnlockBadge: class {
    container = this
    width = 130
    belowCentre = 50
    setPosition() {
      return this
    }
    setScale() {
      return this
    }
    show() {}
    hide() {}
  },
}))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** Drive the real catcher and the scene clock, with motion disabled so the reveal settles synchronously. */
function overlay() {
  vi.useFakeTimers()
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
  const listeners = new Map<string, (...args: unknown[]) => void>()
  const chain = vi.fn().mockReturnThis()
  const object = () => ({
    height: 26,
    width: 120,
    setOrigin: chain,
    setScrollFactor: chain,
    setDepth: chain,
    setAlpha: chain,
    setVisible: chain,
    setTint: chain,
    setPosition: chain,
    setScale: chain,
    setText: chain,
    setInteractive: chain,
    disableInteractive: chain,
    on(event: string, callback: (...args: unknown[]) => void) {
      listeners.set(event, callback)
      return this
    },
  })
  const scene = {
    add: { zone: object, rectangle: object, image: object, bitmapText: object, container: object },
    textures: { exists: () => true },
    scale: { width: 360, height: 640, on: vi.fn() },
    events: { once: vi.fn() },
    time: {
      delayedCall(ms: number, callback: () => void) {
        const handle = setTimeout(callback, ms)
        return { remove: () => clearTimeout(handle) }
      },
    },
  }
  const stage = {
    now: () => 0,
    audio: { play: vi.fn() },
    hud: { setMedalAway: vi.fn() },
    garden: () => undefined,
    bag: { buttonLeft: 300 },
    cornerTop: () => 560,
  }
  const show = new LevelUpCelebration(scene as unknown as Phaser.Scene, stage as unknown as LevelUpStage)
  const send = (event: string, y = 200) => {
    const stopPropagation = vi.fn()
    listeners.get(event)!({ id: 1, x: 120, y }, 0, 0, { stopPropagation })
    return stopPropagation
  }
  return { show, send }
}

it.each([5, 16])('holds level %i until a fresh tap, ignoring releases and swipes', (level) => {
  const { show, send } = overlay()
  show.arm(level - 1, level)
  show.xpLanded()
  expect(send('up')).toHaveBeenCalledOnce()
  send('down')
  send('move', 80)
  send('up')
  vi.advanceTimersByTime(31_000)
  expect(show.shownLevel).toBe(level)
  expect(send('down')).toHaveBeenCalledOnce()
  expect(show.shownLevel).toBe(level)
  expect(send('up', 202)).toHaveBeenCalledOnce()
  expect(show.shownLevel).toBeNull()
})
