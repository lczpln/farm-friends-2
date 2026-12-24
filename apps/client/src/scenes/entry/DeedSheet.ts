import type { CharacterBody } from '@ff2/shared'
import type Phaser from 'phaser'
import {
  DEED_SHEET,
  DEED_SIGNING,
  ENTRY_DEPTH,
  ENTRY_SHEET,
  ENTRY_TEXT,
  SIGNATURE_FONT_KEY,
  TO_NEPHEW,
} from '../../constants/entry'
import { ENTRY_SCENE } from '../../constants/entryArt'
import { LABEL_FONT_KEY } from '../../constants/ui'
import { addText } from '../../ui/entryText'
import { prefersReducedMotion } from '../../ui/kit/feel'
import { EntrySheet, signParts } from './EntrySheet'
import { QuillWriting } from './QuillWriting'
import { WaxSeal } from './WaxSeal'

/** What is heard while the deed is signed. */
export interface SigningSounds {
  scratch: () => void
  seal: () => void
}

/**
 * The deed of the sítio: Tio Cedinho's words and his signature on the entry's sheet, inside a double ink line, with a
 * place for the name. `sign` has the quill write the name there and the wax seal close it.
 */
export class DeedSheet {
  readonly body: Phaser.GameObjects.Container
  private readonly scene: Phaser.Scene
  private readonly height: number
  /** The name's place, from the sheet's top. */
  private readonly nameY: number
  private readonly footY: number
  private readonly nameLine: Phaser.GameObjects.Rectangle
  private stamping = false

  constructor(scene: Phaser.Scene, farmer: CharacterBody) {
    const { signTop, textGap, textInset, nameBelowText, footBelowName, bottom, line, ink } = DEED_SHEET
    this.scene = scene
    const { width } = ENTRY_SHEET
    const textTop = signTop + ENTRY_SHEET.sign.height + textGap
    const words = ENTRY_TEXT.deedText.replace('{pro sobrinho}', TO_NEPHEW[farmer])
    const text = addText(scene, 0, textTop, LABEL_FONT_KEY, words, 0.5, 0)
      .setMaxWidth(width - textInset * 2)
      .setCenterAlign()
    text.setX(Math.round(-text.width / 2) + text.width / 2)
    this.nameY = textTop + text.height + nameBelowText
    this.footY = this.nameY + footBelowName
    this.height = this.footY + bottom
    const sheet = new EntrySheet(scene, 0, this.height)
    const sign = signParts(scene, ENTRY_TEXT.deedTitle)
    this.nameLine = scene.add
      .rectangle(0, this.nameY + line.below, width - line.inset * 2, DEED_SHEET.frame.thick, ink, line.alpha)
      .setVisible(false)
    const { sealAt } = DEED_SHEET
    const sealMark = scene.add.image(sealAt.x, this.footY + sealAt.y, ENTRY_SCENE.waxSeal).setAlpha(sealAt.markAlpha)
    this.body = scene.add
      .container(Math.round(scene.scale.width / 2), 0, [
        ...sheet.parts,
        this.inkFrame(),
        scene.add.container(0, signTop + sign.height / 2, sign.parts),
        text,
        this.nameLine,
        ...this.signature(),
        sealMark,
      ])
      .setDepth(ENTRY_DEPTH.overlay)
  }

  /** Stands the sheet's middle at `y`. */
  placeMiddle(y: number): void {
    this.body.y = Math.round(y - this.height / 2)
  }

  /** Where the name is typed, on the screen. */
  get namePlace(): { x: number; y: number } {
    return { x: this.body.x, y: this.body.y + this.nameY }
  }

  /** The sheet rises into its place; `follow` moves what hangs over it (the text field) along, at its fade. */
  rise(follow: (alpha: number) => void): void {
    const y = this.body.y
    this.scene.tweens.add({
      targets: this.body,
      y: { from: prefersReducedMotion() ? y : y + DEED_SHEET.rise, to: y },
      alpha: { from: 0, to: 1 },
      duration: DEED_SHEET.inMs,
      ease: 'Quad.easeOut',
      onStart: () => follow(0),
      onUpdate: () => follow(this.body.alpha),
      onComplete: () => follow(1),
    })
  }

  /** The quill writes the name on its line, the seal falls beside Tio Cedinho's signature; `then` after a last look. */
  sign(name: string, sounds: SigningSounds, then: () => void): void {
    const { line } = DEED_SHEET
    this.nameLine.setVisible(true)
    const maxWidth = ENTRY_SHEET.width - line.inset * 2
    const quill = new QuillWriting(this.scene, this.body, name, 0, this.nameY + line.below, maxWidth, sounds.scratch)
    quill.write(() =>
      this.scene.time.delayedCall(DEED_SIGNING.seal.afterMs, () => {
        this.stamping = true
        this.pace(1)
        const { sealAt } = DEED_SHEET
        new WaxSeal(this.scene, this.body, sealAt.x, this.footY + sealAt.y).press(sounds.seal, () => {
          this.stamping = false
          this.scene.time.delayedCall(DEED_SIGNING.holdMs, then)
        })
      }),
    )
  }

  /** A tap while the deed is being signed: the writing, or the last look, goes by faster. The seal is always seen. */
  hurry(): void {
    if (!this.stamping) this.pace(DEED_SIGNING.hurry)
  }

  private pace(times: number): void {
    this.scene.tweens.timeScale = times
    this.scene.time.timeScale = times
  }

  /** The document's border: a thick ink line and a thin one inside it. */
  private inkFrame(): Phaser.GameObjects.Graphics {
    const { inset, gap, thick, thin, alpha } = DEED_SHEET.frame
    const { width, border } = ENTRY_SHEET
    const lines = this.scene.add.graphics()
    for (const [from, weight] of [
      [border + inset, thick],
      [border + inset + thick + gap, thin],
    ] as const) {
      const [w, h] = [width - from * 2, this.height - from * 2]
      lines
        .fillStyle(DEED_SHEET.ink, alpha)
        .fillRect(-width / 2 + from, from, w, weight)
        .fillRect(-width / 2 + from, from + h - weight, w, weight)
        .fillRect(-width / 2 + from, from + weight, weight, h - weight * 2)
        .fillRect(-width / 2 + from + w - weight, from + weight, weight, h - weight * 2)
    }
    return lines
  }

  /** Tio Cedinho signed before handing it over. */
  private signature(): Phaser.GameObjects.GameObject[] {
    const { signature, ink, frame, line } = DEED_SHEET
    const name = this.scene.add.bitmapText(0, 0, SIGNATURE_FONT_KEY, ENTRY_TEXT.deedSigner)
    const base = name.height
    name.setPosition(Math.round(signature.x - name.width / 2), this.footY - base + signature.drop)
    return [this.scene.add.rectangle(signature.x, this.footY, signature.lineWidth, frame.thick, ink, line.alpha), name]
  }
}
