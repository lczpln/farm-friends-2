import Phaser from 'phaser'
import { MENU_SCENE } from '../../constants/entryArt'
import { FRIENDS_TEXT, UNFRIEND_PAPER } from '../../constants/friends'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { CutPaper } from '../kit/CutPaper'
import { PlankButton } from '../kit/PlankButton'
import { addScreenText } from '../paperSlice'

/** Where the paper lies: the middle of the sheet it asks over. */
interface Middle {
  x: number
  y: number
}

/**
 * The question before a friendship ends: a small paper over the friends sheet, "Desfazer amizade com" over the name,
 * and two planks. The sheet dims under it and takes no taps; a tap beside the paper is a no.
 */
export class UnfriendPaper {
  private readonly shield: Phaser.GameObjects.Rectangle
  private readonly paper: CutPaper
  private readonly question: Phaser.GameObjects.BitmapText
  private readonly name: Phaser.GameObjects.BitmapText
  private readonly no: PlankButton
  private readonly yes: PlankButton
  private friend: string | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    onYes: (name: string) => void,
    onNo: () => void,
  ) {
    const depth = UI_DEPTH + UNFRIEND_PAPER.depth
    const refuse = () => {
      if (!this.isOpen) return
      this.hide()
      onNo()
    }
    this.shield = scene.add
      .rectangle(0, 0, 1, 1, UNFRIEND_PAPER.dim.colour)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, refuse)
    this.paper = new CutPaper(scene, MENU_SCENE.paper, FEEL.toastCorner, depth + 1).takeTaps()
    const ink = (text = '') =>
      addScreenText(scene, LABEL_FONT_KEY, text)
        .setTintMode(Phaser.TintModes.FILL)
        .setTint(UNFRIEND_PAPER.ink)
        .setDepth(depth + 2)
    this.question = ink(FRIENDS_TEXT.unfriend.question)
    this.name = ink()
    const plank = (text: string, size: { w: number; h: number }, press: () => void) =>
      new PlankButton(scene, { text }, size, depth + 2, press)
    this.no = plank(FRIENDS_TEXT.unfriend.no, UNFRIEND_PAPER.noButton, refuse)
    this.yes = plank(FRIENDS_TEXT.unfriend.yes, UNFRIEND_PAPER.yesButton, () => {
      const { friend } = this
      if (!friend) return
      this.hide()
      onYes(friend)
    })
    this.setVisible(false)
  }

  get isOpen(): boolean {
    return this.friend !== undefined
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (
      gameObject === this.shield ||
      this.paper.parts.includes(gameObject as Phaser.GameObjects.Image) ||
      this.no.owns(gameObject) ||
      this.yes.owns(gameObject)
    )
  }

  /** Asks about one friend, over the middle of the sheet. */
  ask(friend: string, middle: Middle): void {
    this.friend = friend
    this.name.setText(FRIENDS_TEXT.unfriend.who(friend))
    this.layout(middle)
    this.setVisible(true)
    this.pop()
  }

  hide(): void {
    this.friend = undefined
    this.setVisible(false)
  }

  /** Where a plank is on the screen while the paper asks (scripted checks). */
  buttonCentre(which: 'no' | 'yes'): Middle | null {
    return this.isOpen ? this[which].centre() : null
  }

  private layout(middle: Middle): void {
    const { width, padding, lineGap, rowGap, noButton, yesButton, buttonGap } = UNFRIEND_PAPER
    const textHeight = this.question.height + lineGap + this.name.height
    const height = padding * 2 + textHeight + rowGap + yesButton.h
    const centreX = Math.round(middle.x)
    const top = Math.round(middle.y - height / 2)
    this.shield.setSize(this.scene.scale.width, this.scene.scale.height)
    const area = this.shield.input?.hitArea as Phaser.Geom.Rectangle | undefined
    area?.setSize(this.shield.width, this.shield.height)
    this.paper.place(Math.round(centreX - width / 2), top, width, height)
    this.question.setPosition(Math.round(centreX - this.question.width / 2), top + padding)
    this.name.setPosition(Math.round(centreX - this.name.width / 2), this.question.y + this.question.height + lineGap)
    const left = centreX - (noButton.w + buttonGap + yesButton.w) / 2
    const buttonsY = top + height - padding - yesButton.h / 2
    this.no.setCentre(left + noButton.w / 2, buttonsY)
    this.yes.setCentre(left + noButton.w + buttonGap + yesButton.w / 2, buttonsY)
  }

  /** The paper rises a little as it fades in, like the other panels, over the dim. */
  private pop(): void {
    const { tweens } = this.scene
    const parts = [...this.paper.parts, this.question, this.name, this.no.body, this.yes.body]
    tweens.killTweensOf([this.shield, ...parts])
    this.shield.setAlpha(0)
    tweens.add({ targets: this.shield, alpha: UNFRIEND_PAPER.dim.alpha, duration: FEEL.popMs })
    for (const part of parts) {
      const home = part.y
      part.setAlpha(0).setY(home + FEEL.popOffset)
      tweens.add({ targets: part, y: home, alpha: 1, duration: FEEL.popMs, ease: 'Quad.easeOut' })
    }
  }

  private setVisible(visible: boolean): void {
    this.shield.setVisible(visible)
    this.paper.setVisible(visible)
    for (const part of [this.question, this.name, this.no, this.yes]) part.setVisible(visible)
  }
}
