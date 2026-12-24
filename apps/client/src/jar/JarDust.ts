import Phaser from 'phaser'
import { LIGHT_MAP_DEPTH, NIGHT_EFFECT_OVER_MAP } from '../constants/lighting'
import { JAR_DUST, JAR_LAYER } from '../constants/porchJar'
import { UI_DEPTH } from '../constants/ui'
import { ensurePixelTexture } from '../ui/kit/pixelTexture'

/** One speck, two art px across. */
const SPECK = { key: 'pote-po', rows: ['oo', 'oo'], colours: { o: 0xffffff } } as const
const MS_PER_SECOND = 1000

interface Speck {
  image: Phaser.GameObjects.Image
  x: number
  y: number
  bornMs: number
  driftPerMs: number
}

/**
 * The dust the jar's creatures leave behind as they fly (#206), over the ground and on over the screen: a fixed pool,
 * so a big flock costs what a small one does.
 */
export class JarDust {
  private readonly specks: Speck[] = []
  private next = 0

  constructor(
    scene: Phaser.Scene,
    private readonly night: boolean,
  ) {
    ensurePixelTexture(scene, SPECK)
    for (let n = 0; n < JAR_DUST.specks; n++) {
      const image = scene.add
        .image(0, 0, SPECK.key)
        .setTint(night ? JAR_DUST.colour.night : JAR_DUST.colour.day)
        .setVisible(false)
      if (night) image.setBlendMode(Phaser.BlendModes.ADD)
      this.specks.push({ image, x: 0, y: 0, bornMs: -Infinity, driftPerMs: 0 })
    }
  }

  /** How long one of `flying` waits before it leaves the next speck: so many share the pool. */
  everyMs(flying: number): number {
    return Math.max(
      this.night ? JAR_DUST.everyMs.night : JAR_DUST.everyMs.day,
      (JAR_DUST.lifeMs * flying) / JAR_DUST.specks,
    )
  }

  /** A speck falls from (x, y), over the ground or fixed to the screen. */
  leave(x: number, y: number, onScreen: boolean, now: number): void {
    const speck = this.specks[this.next]!
    this.next = (this.next + 1) % this.specks.length
    speck.x = x
    speck.y = y + (this.night ? 0 : JAR_DUST.below)
    speck.bornMs = now
    speck.driftPerMs = ((Math.random() * 2 - 1) * JAR_DUST.drift) / MS_PER_SECOND
    speck.image
      .setScrollFactor(onScreen ? 0 : 1)
      .setDepth(onScreen ? UI_DEPTH + JAR_LAYER.dust : LIGHT_MAP_DEPTH + NIGHT_EFFECT_OVER_MAP)
  }

  /** Once a frame. Returns whether any speck still shows. */
  update(now: number): boolean {
    let shows = false
    for (const { image, x, y, bornMs, driftPerMs } of this.specks) {
      const age = now - bornMs
      const alive = age < JAR_DUST.lifeMs
      image.setVisible(alive)
      if (!alive) continue
      shows = true
      image
        .setPosition(Math.round(x + driftPerMs * age), Math.round(y + (JAR_DUST.fall * age) / MS_PER_SECOND))
        .setAlpha(1 - age / JAR_DUST.lifeMs)
    }
    return shows
  }

  destroy(): void {
    for (const { image } of this.specks) image.destroy()
    this.specks.length = 0
  }
}
