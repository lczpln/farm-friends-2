import { BIOME_TEXT, type Biome } from '@ff2/shared'
import type Phaser from 'phaser'
import { ENTRY_DEPTH, ENTRY_SHEET, LAYOUT, NOTE_MARKER_ICON, REVEAL_SHEET } from '../../constants/entry'
import { BIOME_SCENE } from '../../constants/entryArt'
import { BUBBLE_PAPER_COLOURS } from '../../constants/interaction'
import { BIOME_SIGN_ORNAMENTS } from '../../constants/trail'
import { LABEL_FONT_KEY } from '../../constants/ui'
import { addText } from '../../ui/entryText'
import { addIcon } from '../../ui/icons'
import { prefersReducedMotion } from '../../ui/kit/feel'
import type { CardBox } from './biomeLandingArt'
import { EntrySheet, signParts } from './EntrySheet'

type SidePart = Phaser.GameObjects.BitmapText | Phaser.GameObjects.Image

/**
 * The biome reveal on one sheet of the menu's wood and paper: the picture alone while the draw spins, then its name on
 * the trail's sign, then the paper unrolls with its good and bad sides. Its parts hang from the picture's middle, so
 * the landing's bounce scales them as one.
 */
export class RevealSheet {
  readonly body: Phaser.GameObjects.Container
  private readonly sheet: EntrySheet
  private readonly picture: Phaser.GameObjects.Image
  private readonly sign: Phaser.GameObjects.Container
  private readonly sides: readonly SidePart[]
  /** The sheet's top edge and the text's last line, from the picture's middle. */
  private readonly top: number
  private textBottom = 0

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly biome: Biome,
  ) {
    const { border, padding } = ENTRY_SHEET
    const { rim } = REVEAL_SHEET
    const { width, height } = scene.textures.getFrame(BIOME_SCENE[biome])
    this.top = -height / 2 - padding - border
    this.sheet = new EntrySheet(scene, this.top, height + (padding + border) * 2)
    const edge = scene.add.rectangle(0, 0, width + rim * 2, height + rim * 2, BUBBLE_PAPER_COLOURS.outline)
    this.picture = scene.add.image(0, 0, BIOME_SCENE[biome])
    this.sign = this.buildSign().setVisible(false)
    this.sides = this.buildSides()
    for (const part of this.sides) part.setVisible(false)
    this.body = scene.add
      .container(Math.round(scene.scale.width / 2), 0, [
        ...this.sheet.parts,
        edge,
        this.picture,
        ...this.sides,
        this.sign,
      ])
      .setDepth(ENTRY_DEPTH.overlay)
  }

  /** How tall the sheet is once its text can be read. */
  get readHeight(): number {
    return this.textBottom + ENTRY_SHEET.padding + ENTRY_SHEET.border - this.top
  }

  /** The sheet as it stands now, for the light and the leaves that come out from behind it. */
  get box(): CardBox {
    const { width, height } = this.sheet
    return { x: this.body.x, y: Math.round(this.body.y + this.top + height / 2), width, height }
  }

  placeTop(y: number): void {
    this.body.y = Math.round(y - this.top)
  }

  showPicture(biome: Biome): void {
    this.picture.setTexture(BIOME_SCENE[biome])
  }

  showName(animate: boolean): void {
    this.sign.setVisible(true)
    if (!animate) return
    const { signPopFrom, signPopMs } = REVEAL_SHEET
    if (!prefersReducedMotion()) {
      this.scene.tweens.add({
        targets: this.sign,
        scale: { from: signPopFrom, to: 1 },
        duration: signPopMs,
        ease: 'Back.easeOut',
      })
    }
    this.scene.tweens.add({ targets: this.sign, alpha: { from: 0, to: 1 }, duration: signPopMs / 2 })
  }

  /** The paper unrolls under the name, and the good and bad sides show on it. */
  showSides(animate: boolean): void {
    for (const part of this.sides) part.setVisible(true)
    this.sheet.unroll(this.readHeight, animate)
    if (!animate) return
    for (const part of this.sides) part.setAlpha(0)
    this.scene.tweens.add({
      targets: [...this.sides],
      alpha: 1,
      delay: ENTRY_SHEET.unrollMs / 2,
      duration: REVEAL_SHEET.textMs,
    })
  }

  /** The trail's own sign with the biome's ornaments, standing on the paper under the picture. */
  private buildSign(): Phaser.GameObjects.Container {
    const { width, height, parts } = signParts(this.scene, BIOME_TEXT[this.biome].name)
    const ornaments = BIOME_SIGN_ORNAMENTS[this.biome].flatMap(({ icon, in: inward, up }) =>
      [-1, 1].map((side) =>
        addIcon(this.scene, side * (width / 2 - inward), -height / 2 - up, icon).setFlipX(side > 0),
      ),
    )
    return this.scene.add.container(0, this.signTop + height / 2, [...parts, ...ornaments])
  }

  private get signTop(): number {
    return this.picture.height / 2 + REVEAL_SHEET.signGap
  }

  /** The two sides, a marker before each: laid out at once, so the sheet knows its height before it unrolls. */
  private buildSides(): SidePart[] {
    const text = BIOME_TEXT[this.biome]
    const { textGap, textInset, lineGap } = REVEAL_SHEET
    const left = -this.picture.width / 2 + textInset
    const textLeft = left + LAYOUT.noteMarkerWidth + LAYOUT.noteMarkerGap
    let y = this.signTop + ENTRY_SHEET.sign.height + textGap
    const parts: SidePart[] = []
    for (const [marker, side] of [
      [NOTE_MARKER_ICON.advantage, text.advantage],
      [NOTE_MARKER_ICON.drawback, text.drawback],
    ] as const) {
      const line = addText(this.scene, textLeft, y, LABEL_FONT_KEY, 'A', 0, 0)
      const middle = y + Math.round(line.height / 2)
      line.setMaxWidth(this.picture.width / 2 - textLeft).setText(side)
      parts.push(line, addIcon(this.scene, left + LAYOUT.noteMarkerWidth / 2, middle, marker))
      y += line.height + lineGap
    }
    this.textBottom = y - lineGap
    return parts
  }
}
