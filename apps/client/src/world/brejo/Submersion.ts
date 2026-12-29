import type Phaser from 'phaser'
import { DEPTH } from '../../constants/depth'
import { WATER_TONES } from '../../constants/water'
import type { Player } from '../../entities/Player'
import { prefersReducedMotion } from '../../ui/kit/feel'
import { clamp, pose, ripple, showRows, sprite, type Image } from './MarshAtlas'

/** Preserve the baked look, but keep the moving reflection and the figure shadow out of the water. */
export class Submersion {
  private readonly above: Image
  private readonly below: Image
  private readonly spray: Image
  private readonly wake: Image
  private readonly bubbles: Image[]
  private readonly reduced = prefersReducedMotion()
  private readonly line: number
  readonly start: number
  private readonly top: number
  private readonly drop: number

  constructor(
    scene: Phaser.Scene,
    player: Player,
    private readonly washMs: number,
  ) {
    const figure = player.sprite
    const copy = () =>
      scene.add
        .image(figure.x, figure.y, figure.texture.key, figure.frame.name)
        .setOrigin(figure.originX, figure.originY)
        .setFlipX(figure.flipX)
    this.above = copy().setDepth(DEPTH.farmerGhost)
    this.below = copy().setDepth(DEPTH.farmerGhost).setTint(WATER_TONES.day[6])
    this.top = figure.y
    this.drop = Math.ceil(player.headAboveFoot) + 12
    this.line = this.top + 4
    this.start = scene.time.now
    this.wake = sprite(scene, 'onda', figure, DEPTH.groundMarkers)
    this.spray = sprite(scene, 'respingo', figure, DEPTH.farmerGhost + 1)
    this.bubbles = Array.from({ length: 3 }, () => sprite(scene, 'corredeira', figure, DEPTH.farmerGhost + 2))
    figure.setVisible(false)
    this.update(this.start)
  }

  destroy() {
    for (const sprite of [this.above, this.below, this.spray, this.wake, ...this.bubbles]) sprite.destroy()
  }
  inProgress(now: number) {
    return now - this.start < this.washMs + 2320
  }

  update(now: number) {
    const age = now - this.start
    const sinking = age - this.washMs
    const progress = clamp(sinking / 2320)
    const travel = progress * (0.72 + 0.28 * progress)
    const y = this.top + Math.round(this.drop * travel)
    const x = this.above.x
    const line = this.line + (this.reduced ? 0 : Math.round(1.5 * Math.sin(age / 121)))
    const cut = this.above.displayOriginY + line - y
    this.above.y = this.below.y = y
    showRows(this.above, 0, cut)
    showRows(this.below, cut, this.below.height)
    this.below.setAlpha(0.48 * clamp((1 - progress) * 1.6))
    if (progress >= 1) {
      this.above.setVisible(false)
      this.below.setVisible(false)
    }
    const lap = age % 970
    ripple(this.wake, x, this.line + 1, sinking < 2910 ? lap / 970 : 1)
    ripple(this.spray, x, line, age < 1010 ? age / 1010 : (sinking - 1680) / 995, true)
    for (const [i, drops] of this.bubbles.entries()) {
      const t = (sinking - 450 - i * 715) / 850
      drops.setVisible(!this.reduced && t >= 0 && t < 1)
      if (!drops.visible) continue
      pose(drops, ['corredeira', 'corredeira-2', 'corredeira-3'][Math.floor(t * 7) % 3]!)
        .setPosition(x + (i === 1 ? -10 : 7), line - Math.round(t * 5))
        .setFlipX(i === 1)
        .setAlpha(Math.sin(t * Math.PI))
    }
  }
}

/** A short Gaussian pass in the game camera. The canvas capture sees exactly the same transition. */
export function prepareFocus(scene: Phaser.Scene, waking: boolean) {
  if (prefersReducedMotion()) return
  const filters = scene.cameras.main.filters.internal
  const blur = filters.addBlur(0, 2, 2, waking ? 2.7 : 0, 0xffffff, 2)
  return (duration: number) =>
    scene.tweens.add({
      targets: blur,
      strength: waking ? 0 : 2.7,
      duration,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (waking) filters.remove(blur, true)
      },
    })
}
