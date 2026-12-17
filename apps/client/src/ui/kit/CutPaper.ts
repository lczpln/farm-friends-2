import Phaser from 'phaser'

/**
 * A paper of any size up to its picture's, fixed to the screen: four copies of one big paper picture, each cut to a
 * corner of it, meet at the panel's size. Unlike a nine-slice nothing is stretched, so the parchment keeps its grain
 * and fibres at every size (critique 06). The corner cut must be larger than the picture's rounded corner.
 */
export class CutPaper {
  readonly parts: readonly Phaser.GameObjects.Image[]
  private bounds = { x: 0, y: 0, width: 0, height: 0 }

  constructor(
    scene: Phaser.Scene,
    key: string,
    /** How much of each edge the right and bottom copies keep (art px). */
    private readonly corner: number,
    depth: number,
  ) {
    this.parts = [0, 1, 2, 3].map(() => scene.add.image(0, 0, key).setOrigin(0, 0).setScrollFactor(0).setDepth(depth))
  }

  get x(): number {
    return this.bounds.x
  }

  get y(): number {
    return this.bounds.y
  }

  get width(): number {
    return this.bounds.width
  }

  get height(): number {
    return this.bounds.height
  }

  get visible(): boolean {
    return this.parts[0]!.visible
  }

  /** Lays the paper out with its top left at (x, y), `width` by `height`, kept within the picture's size. */
  place(x: number, y: number, width: number, height: number): this {
    const [topLeft, topRight, bottomLeft, bottomRight] = this.parts as Phaser.GameObjects.Image[]
    const picture = topLeft!.frame
    const w = Math.min(Math.round(width), picture.width)
    const h = Math.min(Math.round(height), picture.height)
    const c = Math.min(this.corner, Math.floor(w / 2), Math.floor(h / 2))
    const right = picture.width - c
    const bottom = picture.height - c
    this.cut(topLeft!, x, y, 0, 0, w - c, h - c)
    this.cut(topRight!, x + w - c, y, right, 0, c, h - c)
    this.cut(bottomLeft!, x, y + h - c, 0, bottom, w - c, c)
    this.cut(bottomRight!, x + w - c, y + h - c, right, bottom, c, c)
    this.bounds = { x, y, width: w, height: h }
    return this
  }

  /**
   * The paper takes taps, so one on it never reaches what lies under it. Each part answers only over its own cut, not
   * its whole picture (an uncut picture would swallow taps far around the paper).
   */
  takeTaps(): this {
    for (const part of this.parts) {
      part.setInteractive(new Phaser.Geom.Rectangle(0, 0, 0, 0), Phaser.Geom.Rectangle.Contains)
    }
    if (this.bounds.width > 0) this.place(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height)
    return this
  }

  setVisible(visible: boolean): this {
    for (const part of this.parts) part.setVisible(visible)
    return this
  }

  setAlpha(alpha: number): this {
    for (const part of this.parts) part.setAlpha(alpha)
    return this
  }

  /** Shows the picture's rectangle (cropX, cropY, w, h) with its top left at the screen point (x, y). */
  private cut(
    part: Phaser.GameObjects.Image,
    x: number,
    y: number,
    cropX: number,
    cropY: number,
    w: number,
    h: number,
  ): void {
    part.setCrop(cropX, cropY, w, h).setPosition(x - cropX, y - cropY)
    const hitArea = part.input?.hitArea as Phaser.Geom.Rectangle | undefined
    hitArea?.setTo(cropX, cropY, w, h)
  }
}
