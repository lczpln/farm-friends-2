import type Phaser from 'phaser'
import { describe, expect, it, vi } from 'vitest'
import { ENERGY_REFUSED } from '../../constants/hud'

vi.mock('phaser', () => ({
  default: {
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
  },
}))

import { NoEnergyNote } from './NoEnergyNote'

function stubObject(width = 80, height = 16) {
  const obj = {
    x: 0,
    y: 0,
    width,
    height,
    alpha: 1,
    scale: 1,
    visible: true,
    setOrigin: () => obj,
    setScrollFactor: () => obj,
    setDepth: () => obj,
    setVisible: (v: boolean) => {
      obj.visible = v
      return obj
    },
    setPosition: (x: number, y: number) => {
      obj.x = x
      obj.y = y
      return obj
    },
    setAlpha: (a: number) => {
      obj.alpha = a
      return obj
    },
    setScale: (s: number) => {
      obj.scale = s
      return obj
    },
    fillStyle: () => obj,
    fillTriangle: () => obj,
    lineStyle: () => obj,
    lineBetween: () => obj,
  }
  return obj
}

function makeScene() {
  const timers: { delay: number; callback: () => void; removed: boolean }[] = []
  const tweensAdded: unknown[] = []
  const container = stubObject(100, 24)
  const scene = {
    scale: { width: 360, height: 640 },
    events: { once: vi.fn() },
    add: {
      bitmapText: () => stubObject(72, 12),
      nineslice: (_x: number, _y: number, _k: string, _f: unknown, w: number, h: number) => stubObject(w, h),
      graphics: () => stubObject(12, 8),
      container: () => container,
    },
    tweens: {
      killTweensOf: vi.fn(),
      add: vi.fn((config: unknown) => {
        tweensAdded.push(config)
        return { stop: vi.fn() }
      }),
    },
    time: {
      delayedCall: (delay: number, callback: () => void) => {
        const entry = { delay, callback, removed: false }
        timers.push(entry)
        return {
          remove: () => {
            entry.removed = true
          },
        }
      },
    },
  }
  return { scene: scene as unknown as Phaser.Scene, container, timers, tweensAdded }
}

describe('NoEnergyNote', () => {
  it('pops in after the delay, wobbles and restarts its hold timer on repeat without stacking', () => {
    const { scene, container, timers, tweensAdded } = makeScene()
    const note = new NoEnergyNote(scene)

    note.show(60, 40)
    expect(note.isShown).toBe(false)
    expect(timers).toHaveLength(1)
    expect(timers[0]!.delay).toBe(ENERGY_REFUSED.note.delayMs)

    // Pop delay fires: note becomes shown and schedules its hold timer.
    timers[0]!.callback()
    expect(note.isShown).toBe(true)
    expect(container.visible).toBe(true)
    expect(timers).toHaveLength(2)
    expect(timers[1]!.delay).toBe(ENERGY_REFUSED.note.holdMs)
    const tweensAfterFirstPop = tweensAdded.length

    // Second refusal while shown: restarts hold timer and wobbles without creating a second note.
    note.show(60, 40)
    expect(timers[1]!.removed).toBe(true)
    expect(timers).toHaveLength(3)
    expect(timers[2]!.delay).toBe(ENERGY_REFUSED.note.holdMs)
    expect(tweensAdded.length).toBe(tweensAfterFirstPop + 1)
    expect(note.isShown).toBe(true)
  })
})
