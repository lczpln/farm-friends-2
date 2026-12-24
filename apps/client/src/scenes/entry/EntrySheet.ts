import type Phaser from 'phaser'
import { ART_DENSITY } from '@ff2/shared'
import { BUTTON_FONT_KEY, ENTRY_SHEET } from '../../constants/entry'
import { CARPENTRY_SCENE, ENTRY_SCENE, TRAIL_SCENE } from '../../constants/entryArt'
import { addText } from '../../ui/entryText'
import { CutPaper } from '../../ui/kit/CutPaper'
import { prefersReducedMotion } from '../../ui/kit/feel'

/** The menu's wood frame with a clean paper in it, as the farm creation's sheets use it: one width, any height, it can unroll. */
export class EntrySheet {
  readonly parts: readonly Phaser.GameObjects.Image[]
  private readonly wood: CutPaper
  private readonly paper: CutPaper

  /** `top` is its upper edge inside whatever container holds the parts, which are centred across. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly top: number,
    public height: number,
  ) {
    this.wood = new CutPaper(scene, CARPENTRY_SCENE.frame, ENTRY_SHEET.corner, 0)
    this.paper = new CutPaper(scene, ENTRY_SCENE.sheetPaper, ENTRY_SHEET.corner, 0)
    this.parts = [...this.wood.parts, ...this.paper.parts]
    this.lay(height)
  }

  get width(): number {
    return ENTRY_SHEET.width
  }

  /** Opens (or closes) to a height, springing a little; at once for reduced motion. */
  unroll(height: number, animate: boolean): void {
    if (!animate || prefersReducedMotion()) {
      this.lay(height)
      return
    }
    const roll = { height: this.height }
    this.scene.tweens.add({
      targets: roll,
      height,
      duration: ENTRY_SHEET.unrollMs,
      ease: 'Back.easeOut',
      easeParams: [ENTRY_SHEET.unrollOvershoot],
      onUpdate: () => this.lay(roll.height),
      onComplete: () => this.lay(height),
    })
  }

  private lay(height: number): void {
    this.height = Math.round(height)
    const { width, border } = ENTRY_SHEET
    this.wood.place(-width / 2, this.top, width, this.height)
    this.paper.place(-width / 2 + border, this.top + border, width - border * 2, this.height - border * 2)
  }
}

/** The trail's own wooden sign with a name on it, at least `minWidth` wide, its middle at (0, 0) of the parts. */
export function signParts(
  scene: Phaser.Scene,
  text: string,
): { width: number; height: number; parts: Phaser.GameObjects.GameObject[] } {
  const { minWidth, nameInset, nameLift, height, corner } = ENTRY_SHEET.sign
  const name = addText(scene, 0, -nameLift, BUTTON_FONT_KEY, text, 0.5, 0.5)
  const width = Math.max(minWidth, Math.ceil(name.width / ART_DENSITY) * ART_DENSITY + nameInset * 2)
  const plank = new CutPaper(scene, TRAIL_SCENE.biomeSign, corner, 0)
  plank.place(-width / 2, -height / 2, width, height)
  return { width, height, parts: [...plank.parts, name] }
}
