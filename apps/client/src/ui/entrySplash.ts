import Phaser from 'phaser'
import { ENTRY_SCENE } from '../constants/entryArt'
import { MAX_PORTRAIT_ASPECT } from '../constants/render'

/** Keep the same composition through HTML, title and room recovery. The 360×640 composition
 * has 52 extra rows of sky above it and 156 rows of grass below it (object-position: 50% 25%). */
export function entrySplash(scene: Phaser.Scene, depth: number) {
  const sunrise = scene.add.image(0, 0, ENTRY_SCENE.sunrise).setOrigin(0.5, 0).setScrollFactor(0).setDepth(depth)
  const sign = scene.add.image(0, 0, ENTRY_SCENE.titleSign).setOrigin(0.5, 0).setScrollFactor(0).setDepth(depth)
  const layout = () => {
    const { width, height } = scene.scale
    const frame = Math.min(width, height * MAX_PORTRAIT_ASPECT)
    sunrise.setScale(Math.max(frame / sunrise.width, height / sunrise.height))
    sunrise.setPosition(width / 2, Math.round((height - sunrise.displayHeight) / 4))
    sign.setPosition(width / 2, height * 0.07).setScale((frame * 0.9) / sign.width)
  }
  layout()
  scene.scale.on(Phaser.Scale.Events.RESIZE, layout)
  sunrise.once(Phaser.GameObjects.Events.DESTROY, () => scene.scale.off(Phaser.Scale.Events.RESIZE, layout))
  return [sunrise, sign]
}
