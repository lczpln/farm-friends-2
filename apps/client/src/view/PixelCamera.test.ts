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
      view.update(16)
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

  it('glides back to the target over the given time, leaving gently, then follows it', () => {
    const camera = fakeCamera()
    const view = new PixelCamera(camera as unknown as Phaser.Cameras.Scene2D.Camera)
    view.follow({ x: 0, y: 0 })
    view.stopFollow()
    view.panBy(-1000, 0)
    const startX = camera.scrollX
    const target = { x: 0, y: 0 }
    view.glideTo(target, 400)
    view.update(40)
    // Eased: the first tenth of the time covers far less than a tenth of the way.
    expect(startX - camera.scrollX).toBeGreaterThan(0)
    expect(startX - camera.scrollX).toBeLessThan(100)
    view.update(360)
    expect(camera.scrollX).toBe(Math.round(-181 / 2))
    target.x = 50
    view.update(16)
    expect(view.following).toBe(true)
    expect(camera.scrollX).toBeGreaterThan(Math.round(-181 / 2))
  })

  it('rests within a room while it follows, and a drag leaves that frame until it follows again', () => {
    const camera = fakeCamera()
    const view = new PixelCamera(camera as unknown as Phaser.Cameras.Scene2D.Camera)
    const room = { left: -20, right: 40, y: 92 }
    view.frameRoom(room)
    view.follow({ x: 300, y: 0 })
    expect(camera.scrollX).toBe(Math.round(40 - 181 / 2))
    expect(camera.scrollY).toBe(Math.round(92 - 321 / 2))
    view.stopFollow()
    view.panBy(-30, 50)
    view.update(16)
    expect(camera.scrollX).toBe(Math.round(70 - 181 / 2))
    expect(camera.scrollY).toBe(Math.round(42 - 321 / 2))
    view.glideTo({ x: 300, y: 0 }, 400)
    view.update(400)
    expect(camera.scrollX).toBe(Math.round(40 - 181 / 2))
    expect(camera.scrollY).toBe(Math.round(92 - 321 / 2))
  })
})
