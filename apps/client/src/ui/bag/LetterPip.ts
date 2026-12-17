import type Phaser from 'phaser'
import { LETTER_PIP } from '../../constants/mailbox'

/**
 * A small envelope on the Bolsa disc's rim while a letter is unread (#289), so a player far from the mailbox
 * knows one came. Drawn once art px by art px in the bubbles' paper tones, like the pips.
 */
export class LetterPip {
  private readonly image: Phaser.GameObjects.Image
  private shown = false
  /** The texture is in art px; on screen each is LETTER_PIP.pixel px wide. */
  private readonly restScale: number

  constructor(
    private readonly scene: Phaser.Scene,
    depth: number,
  ) {
    ensureLetterPipTexture(scene)
    this.image = scene.add.image(0, 0, LETTER_PIP.key).setScrollFactor(0).setDepth(depth).setVisible(false)
    this.restScale = LETTER_PIP.pixel
  }

  get visible(): boolean {
    return this.shown
  }

  /** Shows or hides it; it bounces in when it appears. */
  set(waiting: boolean): void {
    if (waiting === this.shown) return
    this.shown = waiting
    this.scene.tweens.killTweensOf(this.image)
    this.image.setVisible(waiting).setScale(this.restScale)
    if (!waiting) return
    const { scale, ms } = LETTER_PIP.bounce
    this.image.setScale(0)
    this.scene.tweens.add({
      targets: this.image,
      scale: this.restScale,
      duration: ms,
      ease: 'Back.easeOut',
      easeParams: [scale],
    })
  }

  /** Follows the Bolsa button's middle. */
  follow(x: number, y: number): void {
    this.image.setPosition(Math.round(x + LETTER_PIP.offsetX), Math.round(y + LETTER_PIP.offsetY))
  }
}

/** The envelope: paper with a dark rim, the flap's V down to the middle and a red seal dot on it. */
function ensureLetterPipTexture(scene: Phaser.Scene): void {
  const { key, width, height, colours } = LETTER_PIP
  if (scene.textures.exists(key)) return
  const g = scene.make.graphics({}, false)
  g.fillStyle(colours.rim).fillRect(0, 0, width, height)
  g.fillStyle(colours.paper).fillRect(1, 1, width - 2, height - 2)
  const middle = Math.floor(width / 2)
  const flapDepth = Math.ceil(height / 2)
  g.fillStyle(colours.rim)
  for (let x = 1; x < width - 1; x++) {
    const y = 1 + Math.round(((middle - Math.abs(x + 0.5 - width / 2)) / middle) * (flapDepth - 1))
    g.fillRect(x, y, 1, 1)
  }
  g.fillStyle(colours.seal).fillRect(middle - 1, flapDepth - 1, 2, 2)
  g.generateTexture(key, width, height)
  g.destroy()
}
