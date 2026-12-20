import type Phaser from 'phaser'
import { LIGHT_MAP_DEPTH } from '../constants/lighting'

type Fixed = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Transform &
  Phaser.GameObjects.Components.ScrollFactor &
  Phaser.GameObjects.Components.Depth
/** Counter-zoom screen fixtures for rendering only. The lamp map covers the wider world separately. */
export function keepScreensFixed(scene: Phaser.Scene) {
  const saved: { item: Fixed; x: number; y: number; sx: number; sy: number }[] = []
  function prepare() {
    const { zoom, width, height } = scene.cameras.main
    if (zoom === 1) return
    for (const object of scene.children.list) {
      const item = object as Fixed
      if (item.scrollFactorX !== 0 || item.scrollFactorY !== 0 || item.depth === LIGHT_MAP_DEPTH) continue
      const { x, y, scaleX: sx, scaleY: sy } = item
      saved.push({ item, x, y, sx, sy })
      item
        .setPosition(width / 2 + (x - width / 2) / zoom, height / 2 + (y - height / 2) / zoom)
        .setScale(sx / zoom, sy / zoom)
    }
  }
  function restore() {
    for (const { item, x, y, sx, sy } of saved) item.setPosition(x, y).setScale(sx, sy)
    saved.length = 0
  }
  scene.events.on('prerender', prepare)
  scene.events.on('render', restore)
  scene.events.once('shutdown', () => {
    scene.events.off('prerender', prepare)
    scene.events.off('render', restore)
  })
}
