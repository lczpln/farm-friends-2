import type Phaser from 'phaser'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { addPaperSlice, addScreenText } from '../paperSlice'

/**
 * A word on a strip of paper fixed to the screen ("Perfeito!", "!", "Mandi, 29 cm"), placed by its top middle and
 * kept inside the screen's column. One label is reused for every word it shows.
 */
export class PaperLabel {
  private readonly paper: Phaser.GameObjects.NineSlice
  private readonly text: Phaser.GameObjects.BitmapText

  constructor(
    private readonly scene: Phaser.Scene,
    depth: number = UI_DEPTH + 1,
  ) {
    this.paper = addPaperSlice(scene, FEEL.toastHeight, FEEL.toastHeight, depth)
    this.text = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth + 1)
    this.setVisible(false)
  }

  get shownText(): string | null {
    return this.paper.visible ? this.text.text : null
  }

  /** Shows `text` centred on `centreX` with its top at `top` (screen px), nudged back inside the screen. */
  showAt(text: string, centreX: number, top: number): void {
    const { toastPadding: padding, toastHeight: height } = FEEL
    this.text.setText(text)
    const width = padding * 2 + this.text.width
    const maxLeft = Math.max(0, this.scene.scale.width - width - padding)
    const left = Math.round(Math.min(maxLeft, Math.max(padding, centreX - width / 2)))
    const y = Math.round(top)
    this.paper.setSize(width, height).setPosition(left, y)
    this.text.setPosition(left + padding, Math.round(y + (height - this.text.height) / 2))
    this.setVisible(true)
  }

  hide(): void {
    this.setVisible(false)
  }

  private setVisible(shown: boolean): void {
    this.paper.setVisible(shown)
    this.text.setVisible(shown)
  }
}
