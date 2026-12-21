import type Phaser from 'phaser'
import { describe, expect, it, vi } from 'vitest'
import { BicaFlow } from './BicaFlow'

function setup(name: string) {
  let draw = () => {}
  let stop = () => {}
  const timer = { remove: vi.fn() }
  const layer = {
    active: true,
    clear() {
      this.fillRect.mockClear()
      return this
    },
    setPosition: vi.fn().mockReturnThis(),
    setScale: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setAlpha: vi.fn().mockReturnThis(),
    fillStyle: vi.fn().mockReturnThis(),
    fillRect: vi.fn().mockReturnThis(),
    once(_event: string, cb: () => void) {
      stop = cb
    },
    destroy() {
      this.active = false
      stop()
    },
  }
  const time = {
    now: 0,
    addEvent({ callback }: { callback: () => void }) {
      draw = callback
      return timer
    },
  }
  const graphics = vi.fn(() => layer)
  const image = {
    frame: { name },
    active: true,
    visible: true,
    scene: { add: { graphics }, time },
  } as unknown as Phaser.GameObjects.Image
  const flow = new BicaFlow()
  const tick = (now: number) => {
    time.now = now
    draw()
    return layer.fillRect.mock.calls.filter((rect) => rect[3] === 15).length
  }
  return { flow, image, tick, timer, graphics }
}

describe('BicaFlow', () => {
  it('does not water from a broken spout', () => {
    const { flow, image, graphics } = setup('bica_quebrada')
    flow.play(image)
    expect(graphics).not.toHaveBeenCalled()
  })
  it.each([1, 2, 3])('starts one stream per row in sequence at level %i and stops', (level) => {
    const { flow, image, tick, timer, graphics } = setup('bica_nivel' + level)
    flow.play(image)
    flow.play(image)
    expect(graphics).toHaveBeenCalledTimes(1)
    expect(tick(240)).toBe(1)
    expect(tick(360)).toBe(2)
    expect(tick(1100)).toBe(level * 2)
    tick(3300)
    expect(timer.remove).toHaveBeenCalledOnce()
  })
  it('cleans up if the farm is hidden mid-run', () => {
    const { flow, image, tick, timer } = setup('bica_nivel3')
    flow.play(image)
    image.visible = false
    tick(100)
    expect(timer.remove).toHaveBeenCalledOnce()
  })
})
