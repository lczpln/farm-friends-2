import { describe, expect, it } from 'vitest'
import type Phaser from 'phaser'
import { PixelCamera } from './PixelCamera'

const fakeCamera = () => {
  const camera = {
    width: 181,
    height: 321,
    scrollX: 0,
    scrollY: 0,
    roundPixels: false,
    setScroll(x: number, y: number) {
      camera.scrollX = x
      camera.scrollY = y
      return camera
    },
  }
  return camera
}

describe('PixelCamera', () => {
  it('keeps the scroll on whole pixels while gliding after a target', () => {
    const camera = fakeCamera()
    const view = new PixelCamera(camera as unknown as Phaser.Cameras.Scene2D.Camera)
    const target = { x: 100.3, y: 50.7 }
    view.follow(target)
    for (let step = 0; step < 30; step++) {
      target.x += 0.37
      target.y += 0.21
      view.update()
      expect(Number.isInteger(camera.scrollX)).toBe(true)
      expect(Number.isInteger(camera.scrollY)).toBe(true)
    }
    expect(camera.roundPixels).toBe(true)
  })

  it('centres on the target when following starts, and pans by a drag', () => {
    const camera = fakeCamera()
    const view = new PixelCamera(camera as unknown as Phaser.Cameras.Scene2D.Camera)
    view.follow({ x: 200, y: 100 })
    expect(camera.scrollX).toBe(Math.round(200 - 181 / 2))
    view.stopFollow()
    view.panBy(10.4, -3.2)
    expect(camera.scrollX).toBe(Math.round(200 - 10.4 - 181 / 2))
    expect(camera.scrollY).toBe(Math.round(100 + 3.2 - 321 / 2))
  })
})
