import type Phaser from 'phaser'
import { LOOK_ROWS, LOOK_SWEEP, type LookPart } from '../../../constants/entry'
import type { Paperdoll } from '../../../entities/Paperdoll'
import { showOnly } from './LookTurn'

/** A new colour of what the farmer wears runs down it like paint: the new look over the line, the old one under it. */
export class LookSweep {
  private tween: Phaser.Tweens.Tween | undefined
  private dolls: { before: Paperdoll; after: Paperdoll } | undefined

  constructor(private readonly scene: Phaser.Scene) {}

  /** Runs down `part`, from the doll in the old colour to the one in the new, one over the other. */
  run(before: Paperdoll, after: Paperdoll, part: LookPart): void {
    this.finish()
    this.dolls = { before, after }
    after.sprite.setAlpha(1)
    const [top, bottom] = LOOK_ROWS[part]
    const line = { row: top }
    const draw = () => cutAt(before.sprite, after.sprite, Math.round(line.row))
    draw()
    this.tween = this.scene.tweens.add({
      targets: line,
      row: bottom,
      duration: (top - bottom) * LOOK_SWEEP.msPerRow,
      ease: LOOK_SWEEP.ease,
      onUpdate: draw,
      onComplete: () => this.finish(),
    })
  }

  /** The new colour everywhere at once (a newer pick does not wait for the last one). */
  finish(): void {
    if (!this.dolls) return
    const { before, after } = this.dolls
    this.dolls = undefined
    this.tween?.remove()
    before.sprite.setCrop()
    after.sprite.setCrop()
    showOnly(after, before)
  }
}

/** Shows `below` under the line and `above` over it; the line is counted in art px over the foot. */
function cutAt(below: Phaser.GameObjects.Sprite, above: Phaser.GameObjects.Sprite, line: number): void {
  const cut = (sprite: Phaser.GameObjects.Sprite) => Math.round(sprite.displayOriginY) - line
  above.setCrop(0, 0, above.frame.realWidth, cut(above))
  below.setCrop(0, cut(below), below.frame.realWidth, below.frame.realHeight - cut(below))
}
