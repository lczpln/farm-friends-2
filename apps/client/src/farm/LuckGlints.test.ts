import { EventEmitter } from 'node:events'
import type Phaser from 'phaser'
import { expect, it, vi } from 'vitest'
import { LuckGlints } from './LuckGlints'

it('keeps the stars at the plot centre through growth and staggers neighbours even after replanting', () => {
  const sprite = () => ({
    setOrigin: vi.fn().mockReturnThis(),
    setAlpha: vi.fn().mockReturnThis(),
    setPosition: vi.fn().mockReturnThis(),
    setScale: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    play: vi.fn().mockReturnThis(),
    once: vi.fn(),
    destroy: vi.fn(),
  })
  const made = vi.fn(sprite)
  const scene = {
    add: { sprite: made },
    cache: { json: { get: () => ({ frames: Array(32).fill({ duration: 100 }) }) } },
    anims: { exists: () => true },
    tweens: { add: vi.fn() },
  } as unknown as Phaser.Scene
  const luck = new LuckGlints(scene)
  const plant = Object.assign(new EventEmitter(), {
    scene: { events: new EventEmitter() },
    x: 32,
    y: 48,
    scaleX: 0.5,
    scaleY: 0.5,
    depth: 48,
    originX: 0.5,
    originY: 1,
    frame: { x: 0, y: 0, cutWidth: 14, realWidth: 14, cutHeight: 12, realHeight: 12 },
  }) as unknown as Phaser.GameObjects.Image
  luck.set('2,1', plant, true)
  Object.assign(plant.frame, { cutHeight: 36, realHeight: 36 })
  luck.set('2,1', plant, true)
  expect(made).toHaveBeenCalledTimes(1)
  const first = made.mock.results[0]!.value
  expect(first.setOrigin).toHaveBeenCalledWith(32 / 64, 40 / 56)
  expect(first.setPosition).toHaveBeenLastCalledWith(plant.x, plant.y)
  expect(first.setScale).toHaveBeenCalledWith(plant.scaleX)

  luck.set('3,1', plant, true)
  luck.set('2,1', plant, false)
  expect(first.destroy).toHaveBeenCalledOnce()
  luck.set('2,1', plant, true)
  luck.set('2,2', plant, true)
  const [, right, replanted, below] = made.mock.results.map(({ value }) => value.play.mock.calls[0]![0].startFrame)
  expect(replanted).not.toBe(right)
  expect(replanted).not.toBe(below)
})
