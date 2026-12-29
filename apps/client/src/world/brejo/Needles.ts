import type Phaser from 'phaser'
import { NEEDLE } from '../../constants/clinic'
import { prefersReducedMotion } from '../../ui/kit/feel'

/** Those nearer the player's eye are drawn over the ones behind. */
const DEPTH_PER_ROW = 1_000

/** The needles in somebody on the stretcher. */
export class Needles {
  private readonly needles: Phaser.GameObjects.Container[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly patient: Readonly<{ x: number; y: number }>,
    private readonly depth: number,
  ) {}

  /** The next one falls in; `stuck` runs as it does. */
  stick(stuck: () => void): void {
    const { fallPx, fallMs, quiver, places } = NEEDLE
    const place = places[this.needles.length]
    if (!place) return
    const { scene } = this
    const [x, y] = [Math.round(this.patient.x + place.x), Math.round(this.patient.y + place.y)]
    const needle = this.draw(x, y, place.lean)
    this.needles.push(needle)
    if (prefersReducedMotion()) return stuck()
    needle.setY(y - fallPx)
    scene.tweens.add({
      targets: needle,
      y,
      duration: fallMs,
      ease: 'Quad.easeIn',
      onComplete: () => {
        stuck()
        const shake = { t: 0 }
        scene.tweens.add({
          targets: shake,
          t: 1,
          duration: quiver.ms,
          yoyo: true,
          repeat: quiver.times,
          onUpdate: () => needle.active && needle.setX(x + Math.round(shake.t * quiver.px)),
          onComplete: () => needle.active && needle.setX(x),
        })
      },
    })
  }

  /** They go where the skin goes. */
  moveUp(px: number): void {
    for (const needle of this.needles) needle.y -= px
  }

  private draw(x: number, y: number, lean: number): Phaser.GameObjects.Container {
    const { pin, bead } = NEEDLE
    const { scene } = this
    const half = pin.heightPx / 2
    const top = -pin.heightPx - bead.sizePx
    const outlined = bead.sizePx + bead.outlinePx
    const block = (left: number, y: number, width: number, height: number, colour: number) =>
      scene.add.rectangle(left, y, width, height, colour).setOrigin(0)
    return scene.add
      .container(x, y, [
        block(0, -half, 1, half, pin.colour),
        block(lean, -pin.heightPx, 1, half, pin.colour),
        block(lean - bead.outlinePx, top - bead.outlinePx, outlined, outlined, bead.outline),
        block(lean, top, bead.sizePx, bead.sizePx, bead.colour),
        block(lean, top, 1, 1, bead.light),
      ])
      .setDepth(this.depth + y / DEPTH_PER_ROW)
  }

  remove(): void {
    for (const needle of this.needles) needle.destroy()
    this.needles.length = 0
  }
}
