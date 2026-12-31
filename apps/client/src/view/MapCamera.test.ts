import { CollisionGrid } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import type Phaser from 'phaser'
import { MapCamera } from './MapCamera'
import { roomFocus } from './roomView'

const ROOM = { width: 10, depth: 6 }
const FAR_RIGHT = { x: 2000, y: 0 }

function viewOver(scale: number) {
  const camera = {
    width: 360,
    height: 640,
    zoom: 1,
    scrollX: 0,
    scrollY: 0,
    roundPixels: false,
    setZoom(zoom: number) {
      camera.zoom = zoom
    },
    setScroll(x: number, y: number) {
      camera.scrollX = x
      camera.scrollY = y
    },
  }
  const scene = { cameras: { main: camera }, game: {} } as unknown as Phaser.Scene
  const view = new MapCamera(scene, { grid: () => new CollisionGrid(10, 7), scale: () => scale })
  return { view, camera, focus: () => [camera.scrollX + camera.width / 2, camera.scrollY + camera.height / 2] }
}

const rightEnd = (viewWidth: number, scale: number) => {
  const { right, y } = roomFocus(ROOM, viewWidth, scale)
  return [Math.round(right), Math.round(y)]
}

describe('the view over a map', () => {
  it('rests within a room while it follows, and a drag leaves that frame until it follows again', () => {
    const { view, focus } = viewOver(1)
    view.frameRoom(ROOM)
    view.follow(FAR_RIGHT)
    expect(focus()).toEqual(rightEnd(360, 1))
    view.stopFollow()
    view.dragBy(30, 0)
    expect(focus()[0]).toBeLessThan(rightEnd(360, 1)[0]!)
    view.glideTo(FAR_RIGHT, 400)
    view.update(400)
    expect(focus()).toEqual(rightEnd(360, 1))
  })

  it('frames the room by the zoom and the size it is drawn at now, and none outdoors', () => {
    const { view, camera, focus } = viewOver(0.9)
    view.frameRoom(ROOM)
    camera.setZoom(0.8)
    view.follow(FAR_RIGHT)
    expect(focus()).toEqual(rightEnd(360 / 0.8, 0.9))
    view.frameRoom(undefined)
    view.follow(FAR_RIGHT)
    expect(focus()).toEqual([2000, 0])
  })
})
