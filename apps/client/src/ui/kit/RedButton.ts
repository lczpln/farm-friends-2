import Phaser from 'phaser'
import { HUD_FONT_KEY } from '../../constants/entry'
import { RED_BUTTON } from '../../constants/ui'
import { addScreenText } from '../paperSlice'
import { pressFeel } from './feel'

/**
 * A red nailed plate with a word on it, for what the player leaves or ends: signing out, undoing a friendship (Lucas
 * 2026-12-23). It is fixed to the screen, shrinks a little when pressed and answers on release.
 */
export class RedButton {
  /** The plate and its word, moved and faded as one. */
  readonly body: Phaser.GameObjects.Container
  private readonly word: Phaser.GameObjects.BitmapText

  constructor(
    scene: Phaser.Scene,
    text: string,
    size: { w: number; h: number },
    depth: number,
    onPress: (pointer: Phaser.Input.Pointer) => void,
  ) {
    this.word = addScreenText(scene, HUD_FONT_KEY, text).setOrigin(0.5)
    this.body = scene.add
      .container(0, 0, [plateOf(scene, size), this.word])
      .setSize(size.w, size.h)
      .setScrollFactor(0)
      .setDepth(depth)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => pressFeel(scene, [this.body]))
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onPress)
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

  setCentre(x: number, y: number): this {
    this.body.setPosition(x, y)
    return this
  }

  setAlpha(alpha: number): this {
    this.body.setAlpha(alpha)
    return this
  }

  setVisible(visible: boolean): this {
    this.body.setVisible(visible)
    return this
  }

  setLabel(text: string): this {
    this.word.setText(text)
    return this
  }
}

/** The plate centred on (0, 0): its rim, its face with a lit top edge, and a nail in each corner. */
function plateOf(scene: Phaser.Scene, size: { w: number; h: number }): Phaser.GameObjects.Graphics {
  const { rim, face, light, nail } = RED_BUTTON
  const left = -size.w / 2
  const top = 1 - size.h / 2
  const height = size.h - 2
  const faceTop = top + 1
  const plate = scene.add.graphics()
  plate.fillStyle(rim.colour).fillRoundedRect(left, top, size.w, height, rim.radius)
  plate
    .fillStyle(face.colour)
    .fillRoundedRect(left + face.inset, faceTop, size.w - face.inset * 2, height - face.inset * 2, face.radius)
  plate.fillStyle(light.colour).fillRect(left + light.inset, faceTop, size.w - light.inset * 2, light.height)
  plate.fillStyle(nail.colour)
  for (const x of [left + nail.fromSide, -left - nail.fromSide]) {
    for (const y of [top + nail.fromTop, top + height - nail.fromFoot]) plate.fillCircle(x, y, nail.radius)
  }
  return plate
}
