import Phaser from 'phaser'
import { ENTRY_SCENE } from '../constants/entryArt'
import { MAX_PORTRAIT_ASPECT, SPLASH_WIDE_FROM_ASPECT } from '../constants/render'
import { leavePageSplash, showPageSplash } from './pageSplash'

/** Keep the same composition through HTML, title and room recovery (style.css `#splash`). A phone gets the upright
 * picture: a 360×640 composition with 52 extra rows of sky above it and 156 rows of grass below it
 * (object-position: 50% 25%). Anything wider gets the 1536×640 one, the same house with the farm open to both sides. */
export function entrySplash(scene: Phaser.Scene, depth: number) {
  const sunrise = scene.add.image(0, 0, ENTRY_SCENE.sunrise).setOrigin(0.5, 0).setScrollFactor(0).setDepth(depth)
  const sign = scene.add.image(0, 0, ENTRY_SCENE.titleSign).setOrigin(0.5, 0).setScrollFactor(0).setDepth(depth)
  const layout = () => {
    const { width, height } = scene.scale
    const wide = width / height >= SPLASH_WIDE_FROM_ASPECT
    sunrise.setTexture(wide ? ENTRY_SCENE.wideSunrise : ENTRY_SCENE.sunrise)
    sunrise.setScale(Math.max(width / sunrise.width, height / sunrise.height))
    sunrise.setPosition(width / 2, Math.round((height - sunrise.displayHeight) / 4))
    const signFrame = Math.min(width, height * MAX_PORTRAIT_ASPECT)
    sign.setPosition(width / 2, height * 0.07).setScale((signFrame * 0.9) / sign.width)
  }
  layout()
  showPageSplash()
  scene.scale.on(Phaser.Scale.Events.RESIZE, layout)
  sunrise.once(Phaser.GameObjects.Events.DESTROY, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, layout)
    leavePageSplash()
  })
  return [sunrise, sign]
}
