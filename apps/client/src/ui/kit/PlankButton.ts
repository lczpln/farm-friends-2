import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { FRIENDS_SCENE } from '../../constants/entryArt'
import { iconFrame } from '../icons'
import { CutPaper } from './CutPaper'
import { pressFeel } from './feel'

/** How much of the plank's edge each cut corner keeps (screen px): its frame and grain ends. */
const PLANK_CORNER = 8

/**
 * A wood plank button with an icon on it, fixed to the screen: the friends sheet's Pedir plank cut to any size up to
 * its picture (CutPaper), so a row of small ones fits a paper. It answers on release and shrinks a little when pressed.
 */
export class PlankButton {
  private readonly body: Phaser.GameObjects.Container

  constructor(
    private readonly scene: Phaser.Scene,
    iconId: string,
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
    const icon = scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, iconId))
    this.body = scene.add
      .container(0, 0, [...plank.parts, icon])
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

  /** Fainter when it cannot be used now (a tap still answers why). */
  setAlpha(alpha: number): void {
    this.body.setAlpha(alpha)
  }

  setVisible(visible: boolean): void {
    this.body.setVisible(visible)
  }
}
