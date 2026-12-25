import Phaser from 'phaser'
import { HUD_FONT_KEY, ICONS_KEY } from '../../constants/entry'
import { FRIENDS_SCENE } from '../../constants/entryArt'
import { PLANK_LOOK } from '../../constants/shop'
import { iconFrame } from '../icons'
import { addScreenText } from '../paperSlice'
import { centreInkOn } from '../textInk'
import { CutPaper } from './CutPaper'
import { pressFeel } from './feel'

/** What a plank wears: an icon, a short word in the HUD's outlined font, or the icon before the word. */
export type PlankFace = string | { icon?: string; text: string }

/** Between a plank's icon and its word (screen px). */
const FACE_GAP = 4

/** How much of the plank's edge each cut corner keeps (screen px): its frame and grain ends. */
const PLANK_CORNER = 8

/**
 * A wood plank button with an icon on it, fixed to the screen: the friends sheet's Pedir plank cut to any size up to
 * its picture (CutPaper), so a row of small ones fits a paper. It answers on release and shrinks a little when pressed.
 */
export class PlankButton {
  /** The plank and its face, moved and shaken as one. */
  readonly body: Phaser.GameObjects.Container
  private readonly wood: CutPaper['parts']
  /** The word on the plank, when its face has one. */
  private readonly word: Phaser.GameObjects.BitmapText | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    face: PlankFace,
    size: { w: number; h: number },
    depth: number,
    onPress: () => void,
  ) {
    const plank = new CutPaper(scene, FRIENDS_SCENE.askButton, PLANK_CORNER, 0).place(
      -size.w / 2,
      -size.h / 2,
      size.w,
      size.h,
    )
    this.wood = plank.parts
    const parts = faceParts(scene, face)
    this.word = parts.find(
      (part): part is Phaser.GameObjects.BitmapText => part instanceof Phaser.GameObjects.BitmapText,
    )
    this.body = scene.add
      .container(0, 0, [...plank.parts, ...parts])
      .setScrollFactor(0)
      .setDepth(depth)
      .setSize(plank.width, plank.height)
    this.body
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => pressFeel(this.scene, [this.body]))
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onPress)
  }

  get width(): number {
    return this.body.width
  }

  get height(): number {
    return this.body.height
  }

  centre(): { x: number; y: number } {
    return { x: this.body.x, y: this.body.y }
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.body
  }

  setCentre(x: number, y: number): void {
    this.body.setPosition(Math.round(x), Math.round(y))
  }

  get visible(): boolean {
    return this.body.visible
  }

  /** Fainter when it cannot be used now (a tap still answers why). */
  setAlpha(alpha: number): this {
    this.body.setAlpha(alpha)
    return this
  }

  setVisible(visible: boolean): this {
    this.body.setVisible(visible)
    return this
  }

  /** Held down from the press until the server answers, so it never looks stuck. */
  setHeld(held: boolean): this {
    this.scene.tweens.killTweensOf(this.body)
    this.body.setScale(held ? PLANK_LOOK.scale : 1)
    for (const part of this.wood) {
      if (held) part.setTint(PLANK_LOOK.tint)
      else part.clearTint()
    }
    return this
  }

  /** Writes another word on a plank that wears only a word (kept centred). */
  setLabel(text: string): this {
    if (this.word) centreInkOn(this.word.setText(text), 0, 0)
    return this
  }
}

/** The plank's face centred on (0, 0): the icon, the word, or both side by side. */
function faceParts(scene: Phaser.Scene, face: PlankFace): Phaser.GameObjects.GameObject[] {
  const { icon: iconId, text } = typeof face === 'string' ? { icon: face, text: '' } : face
  const icon = iconId ? scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, iconId)) : undefined
  if (!text) return icon ? [icon] : []
  const word = addScreenText(scene, HUD_FONT_KEY, text).setScrollFactor(1)
  if (!icon) {
    centreInkOn(word, 0, 0)
    return [word]
  }
  const left = -Math.round((icon.width + FACE_GAP + word.width) / 2)
  icon.setPosition(left + icon.width / 2, 0)
  centreInkOn(word, left + icon.width + FACE_GAP + word.width / 2, 0)
  return [icon, word]
}
