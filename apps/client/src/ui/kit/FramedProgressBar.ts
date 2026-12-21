import Phaser from 'phaser'
import { fillSpan } from './fillSpan'

/** A fixed frame and an inset fill, both centred at native art resolution. */
export class FramedProgressBar extends Phaser.GameObjects.Container {
  readonly track: Phaser.GameObjects.Image
  private readonly strip: Phaser.GameObjects.Image
  private readonly tip: Phaser.GameObjects.Image

  constructor(scene: Phaser.Scene, x: number, y: number, trackKey: string, fillKey: string) {
    super(scene, x, y)
    const track = scene.add.image(0, 0, trackKey)
    this.track = track
    this.strip = scene.add.image(0, 0, fillKey)
    this.tip = scene.add.image(0, 0, fillKey)
    const { width, height } = this.strip
    this.tip.setCrop(width - height / 2, 0, height / 2, height)
    this.add([track, this.strip, this.tip])
    this.setSize(track.width, track.height)
    this.setProgress(0)
    scene.add.existing(this)
  }

  tintFill(top: number, bottom: number): this {
    for (const image of [this.strip, this.tip])
      image.setTint(top, top, bottom, bottom).setTintMode(Phaser.TintModes.FILL)
    return this
  }

  setProgress(share: number): this {
    const { width, height } = this.strip
    const span = fillSpan(width, height, share)
    this.strip.setVisible(span > 0)
    this.tip.setVisible(span > 0)
    if (span > 0) {
      // Crop straight pixels only. Slide the original right cap up against the cut edge.
      this.strip.setCrop(0, 0, span - height / 2, height)
      this.tip.x = span - width
    }
    return this
  }
}
