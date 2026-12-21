import { DEPTH } from '../constants/depth'
import type Phaser from 'phaser'
import { LIGHT_MAP_DEPTH } from '../constants/lighting'

type Fixed = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Visible &
  Phaser.GameObjects.Components.Transform &
  Phaser.GameObjects.Components.ScrollFactor &
  Phaser.GameObjects.Components.Depth
// A bubble arc follows its world anchor, but spacing, labels and hit areas are in screen pixels.
export const bubbleAnchors = new WeakMap<Phaser.Scene, { x: number; y: number }>()

/** Counter-zoom screen fixtures for draw and input. The lamp map covers the wider world separately. */
export function keepScreensFixed(scene: Phaser.Scene) {
  const saved: { item: Fixed; x: number; y: number; sx: number; sy: number }[] = []
  function prepare(inputOnly = false) {
    const { zoom, width, height } = scene.cameras.main
    if (zoom === 1) return
    for (const object of scene.children.list) {
      const item = object as Fixed
      if (!item.visible || (inputOnly && !item.input)) continue
      const anchor = item.depth === DEPTH.actionArc && item.scrollFactorX !== 0 ? bubbleAnchors.get(scene) : undefined
      if (!anchor && (item.scrollFactorX !== 0 || item.scrollFactorY !== 0 || item.depth === LIGHT_MAP_DEPTH)) continue
      const cx = anchor?.x ?? width / 2
      const cy = anchor?.y ?? height / 2
      const { x, y, scaleX: sx, scaleY: sy } = item
      saved.push({ item, x, y, sx, sy })
      item.setPosition(cx + (x - cx) / zoom, cy + (y - cy) / zoom).setScale(sx / zoom, sy / zoom)
    }
  }
  function restore() {
    for (const { item, x, y, sx, sy } of saved) item.setPosition(x, y).setScale(sx, sy)
    saved.length = 0
  }
  // Phaser maps the pointer through the world camera even for objects with scroll factor zero.
  // Apply the very same projection around its hit test and restore before dispatching game events.
  const input = scene.input
  const original = input.hitTestPointer
  input.hitTestPointer = function (pointer) {
    if (scene.cameras.main.zoom === 1) return original.call(input, pointer)
    prepare(true)
    try {
      return original.call(input, pointer)
    } finally {
      restore()
    }
  }
  const draw = () => prepare()
  scene.events.on('prerender', draw)
  scene.events.on('render', restore)
  scene.events.once('shutdown', () => {
    input.hitTestPointer = original
    scene.events.off('prerender', draw)
    scene.events.off('render', restore)
  })
}
