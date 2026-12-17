import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { MENU_SCENE } from '../../constants/entryArt'
import { GIFT_ICON, GIFT_LOOK, GIFT_TEXT } from '../../constants/gifts'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { CutPaper } from '../kit/CutPaper'
import type { ScreenPoint } from '../kit/FlyingIcons'
import { PlankButton } from '../kit/PlankButton'
import { addScreenText } from '../paperSlice'

/** What the paper is giving: one Bolsa stack. */
export interface GiftStack {
  itemId: string
  quality: number
  /** Units in the stack: the most that can go. */
  qty: number
}

/**
 * The paper over the Bolsa that picks how much of a stack goes to a friend (#195): "Para Iara" in ink, the item's icon
 * beside "3 de 7", and a row of wood planks: one less, one more, the whole stack, send (the wrapped box). It only
 * draws and counts; GiftFlow sends.
 */
export class GiftPaper {
  private readonly paper: CutPaper
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly icon: Phaser.GameObjects.Image
  private readonly count: Phaser.GameObjects.BitmapText
  private readonly less: PlankButton
  private readonly more: PlankButton
  private readonly all: PlankButton
  private readonly send: PlankButton
  private stack: GiftStack | null = null
  private qty = 1

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly play: (id: string) => void,
    onSend: (stack: GiftStack, qty: number, from: ScreenPoint) => void,
    private readonly tapSound: string,
  ) {
    const depth = UI_DEPTH + GIFT_LOOK.depth
    this.paper = new CutPaper(scene, MENU_SCENE.paper, FEEL.toastCorner, depth)
    // The paper takes taps, so one on it never reaches the Bolsa under it.
    for (const part of this.paper.parts) part.setInteractive()
    this.title = addScreenText(scene, LABEL_FONT_KEY)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(GIFT_LOOK.ink)
      .setDepth(depth + 1)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, GIFT_ICON.gift))
      .setScrollFactor(0)
      .setScale(GIFT_LOOK.iconScale)
      .setDepth(depth + 1)
    this.count = addScreenText(scene, LABEL_FONT_KEY)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(GIFT_LOOK.ink)
      .setDepth(depth + 1)
    const plank = (iconId: string, press: () => void) =>
      new PlankButton(scene, iconId, GIFT_LOOK.button, depth + 2, press)
    this.less = plank(GIFT_ICON.less, () => this.change(this.qty - 1))
    this.more = plank(GIFT_ICON.more, () => this.change(this.qty + 1))
    this.all = plank(GIFT_ICON.all, () => this.change(this.stack?.qty ?? 1))
    this.send = plank(GIFT_ICON.gift, () => {
      if (this.stack) onSend(this.stack, this.qty, this.iconCentre())
    })
    this.setVisible(false)
  }

  get isOpen(): boolean {
    return this.stack !== null
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    if (!this.isOpen) return false
    const onPaper = this.paper.parts.includes(gameObject as Phaser.GameObjects.Image)
    return onPaper || this.planks().some((button) => button.owns(gameObject))
  }

  /** Opens for a stack, one unit chosen, with its bottom middle at `at` (screen px), kept on the screen. */
  show(friend: string, stack: GiftStack, at: ScreenPoint): void {
    const { width, padding, lineGap, button } = GIFT_LOOK
    this.stack = stack
    this.title.setText(GIFT_TEXT.tab(friend))
    this.icon.setFrame(iconFrame(this.scene, stack.itemId))
    this.change(1, false)
    const height = Math.ceil(padding * 2 + this.title.height + lineGap * 2 + this.icon.displayHeight + button.h)
    const screenW = this.scene.scale.width
    const x = Math.round(Phaser.Math.Clamp(at.x - width / 2, padding, Math.max(padding, screenW - width - padding)))
    const y = Math.round(Math.max(padding, at.y - height))
    this.paper.place(x, y, width, height)
    this.layout(x, y)
    this.setVisible(true)
    this.pop()
  }

  hide(): void {
    this.stack = null
    this.setVisible(false)
  }

  /** Where a plank is on the screen (scripted checks). */
  buttonCentre(which: 'less' | 'more' | 'all' | 'send'): ScreenPoint | undefined {
    return this.isOpen ? this[which].centre() : undefined
  }

  get chosen(): number {
    return this.qty
  }

  private iconCentre(): ScreenPoint {
    return { x: this.icon.x, y: this.icon.y }
  }

  private planks(): PlankButton[] {
    return [this.less, this.more, this.all, this.send]
  }

  /** Picks `qty` (kept between 1 and the stack), with a tap sound when it moved. */
  private change(qty: number, sound = true): void {
    const most = this.stack?.qty ?? 1
    const next = Phaser.Math.Clamp(qty, 1, most)
    if (sound && next !== this.qty) this.play(this.tapSound)
    this.qty = next
    this.count.setText(GIFT_TEXT.count(next, most))
    this.less.setAlpha(next > 1 ? 1 : GIFT_LOOK.spentAlpha)
    for (const button of [this.more, this.all]) button.setAlpha(next < most ? 1 : GIFT_LOOK.spentAlpha)
    if (this.isOpen) this.placeCountRow()
  }

  /** The title on top, the icon and count in the middle, the planks in a row at the foot. */
  private layout(x: number, y: number): void {
    const { width, padding, lineGap, button, buttonGap } = GIFT_LOOK
    const centreX = x + width / 2
    this.title.setPosition(Math.round(centreX - this.title.width / 2), y + padding)
    this.placeCountRow()
    const planks = this.planks()
    const rowWidth = button.w * planks.length + buttonGap * (planks.length - 1)
    const buttonY = this.icon.y + this.icon.displayHeight / 2 + lineGap + button.h / 2
    planks.forEach((plank, i) =>
      plank.setCentre(centreX - rowWidth / 2 + button.w / 2 + i * (button.w + buttonGap), buttonY),
    )
  }

  private placeCountRow(): void {
    const { width, lineGap, iconGap } = GIFT_LOOK
    const centreX = this.paper.x + width / 2
    const rowWidth = this.icon.displayWidth + iconGap + this.count.width
    const middle = Math.round(this.title.y + this.title.height + lineGap + this.icon.displayHeight / 2)
    const left = Math.round(centreX - rowWidth / 2)
    this.icon.setPosition(left + this.icon.displayWidth / 2, middle)
    this.count.setPosition(left + this.icon.displayWidth + iconGap, Math.round(middle - this.count.height / 2))
  }

  /** The paper rises a little as it fades in, like the other panels (FEEL.popOffset over FEEL.popMs). */
  private pop(): void {
    for (const part of [...this.paper.parts, this.title, this.icon, this.count]) {
      const home = part.y
      this.scene.tweens.killTweensOf(part)
      part.setAlpha(0).setY(home + FEEL.popOffset)
      this.scene.tweens.add({ targets: part, y: home, alpha: 1, duration: FEEL.popMs, ease: 'Quad.easeOut' })
    }
  }

  private setVisible(visible: boolean): void {
    this.paper.setVisible(visible)
    for (const part of [this.title, this.icon, this.count]) part.setVisible(visible)
    for (const plank of this.planks()) plank.setVisible(visible)
  }
}
