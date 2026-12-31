import Phaser from 'phaser'
import { BUTTON_FONT_KEY, ICONS_KEY } from '../../constants/entry'
import { MENU_SCENE } from '../../constants/entryArt'
import { GIFT_ICON, GIFT_LOOK, GIFT_TEXT } from '../../constants/gifts'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { CutPaper } from '../kit/CutPaper'
import type { ScreenPoint } from '../kit/FlyingIcons'
import { PlankButton, type PlankFace } from '../kit/PlankButton'
import { addScreenText } from '../paperSlice'
import { GameWindow } from '../window/GameWindow'
import { popIn, stopPop } from '../window/popIn'

/** Where the paper goes: over the middle and the top of the open Bolsa (screen px). */
export type GiftPlace = () => { centreX: number; bagTop: number }

/** What the paper is giving: one Bolsa stack. */
export interface GiftStack {
  itemId: string
  quality: number
  /** Units in the stack: the most that can go. */
  qty: number
}

/**
 * The paper above the Bolsa that picks how much of a stack goes to a friend (#195): "Para Iara" in ink over how many
 * units may still go today (#645); a row with the
 * − plank, the item's icon, the count big and "de 7" small, the + plank; a foot row with Tudo and the wider Enviar
 * (the wrapped box). It only draws and counts; GiftFlow sends.
 */
export class GiftPaper extends GameWindow {
  private readonly paper: CutPaper
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly quota: Phaser.GameObjects.BitmapText
  private readonly icon: Phaser.GameObjects.Image
  private readonly count: Phaser.GameObjects.BitmapText
  private readonly of: Phaser.GameObjects.BitmapText
  private readonly less: PlankButton
  private readonly more: PlankButton
  private readonly all: PlankButton
  private readonly send: PlankButton
  private stack: GiftStack | null = null
  private placeNow: GiftPlace = () => ({ centreX: 0, bagTop: 0 })
  private qty = 1
  /** The most that can go: the stack, or less when today's allowance is smaller. */
  private most = 1

  constructor(
    scene: Phaser.Scene,
    private readonly play: (id: string) => void,
    onSend: (stack: GiftStack, qty: number, from: ScreenPoint) => void,
    private readonly tapSound: string,
  ) {
    super(scene)
    const depth = UI_DEPTH + GIFT_LOOK.depth
    this.paper = new CutPaper(scene, MENU_SCENE.paper, FEEL.toastCorner, depth)
    // The paper takes taps, so one on it never reaches the Bolsa under it.
    this.paper.takeTaps()
    this.title = addScreenText(scene, LABEL_FONT_KEY)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(GIFT_LOOK.ink)
      .setDepth(depth + 1)
    this.quota = addScreenText(scene, LABEL_FONT_KEY)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(GIFT_LOOK.ink)
      .setDepth(depth + 1)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, GIFT_ICON.gift))
      .setScrollFactor(0)
      .setScale(GIFT_LOOK.iconScale)
      .setDepth(depth + 1)
    // The big outlined face filled with ink: one bold dark number on the paper.
    this.count = addScreenText(scene, BUTTON_FONT_KEY)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(GIFT_LOOK.ink)
      .setDepth(depth + 1)
    this.of = addScreenText(scene, LABEL_FONT_KEY)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(GIFT_LOOK.ink)
      .setDepth(depth + 1)
    const { button, allButton, sendButton } = GIFT_LOOK
    const plank = (face: PlankFace, size: { w: number; h: number }, press: () => void) =>
      new PlankButton(scene, face, size, depth + 2, press)
    this.less = plank({ text: GIFT_TEXT.less }, button, () => this.change(this.qty - 1))
    this.more = plank({ text: GIFT_TEXT.more }, button, () => this.change(this.qty + 1))
    this.all = plank({ text: GIFT_TEXT.all }, allButton, () => this.change(this.most))
    this.send = plank({ text: GIFT_TEXT.send }, sendButton, () => {
      if (this.stack) onSend(this.stack, this.qty, this.iconCentre())
    })
    this.setVisible(false)
  }

  override owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    if (!this.isOpen) return false
    const onPaper = this.paper.parts.includes(gameObject as Phaser.GameObjects.Image)
    return onPaper || this.planks().some((button) => button.owns(gameObject))
  }

  /**
   * Opens for a stack, one unit chosen of at most `left` today, over the Bolsa, so its slots, tabs and the chosen item
   * stay in sight; kept on the screen.
   */
  show(friend: string, stack: GiftStack, left: number, place: GiftPlace): void {
    this.stack = stack
    this.placeNow = place
    this.opened()
    this.title.setText(GIFT_TEXT.tab(friend))
    this.most = Math.min(stack.qty, left)
    this.quota.setText(GIFT_TEXT.left(left))
    this.icon.setFrame(iconFrame(this.scene, stack.itemId))
    this.change(1, false)
    this.takePlace()
    this.setVisible(true)
    popIn(this.scene, this.drawn)
  }

  close(): void {
    this.closed()
    this.stack = null
    this.setVisible(false)
  }

  fitScreen(): void {
    stopPop(this.scene, this.drawn)
    this.takePlace()
  }

  private takePlace(): void {
    const { width, padding, lineGap, rowGap, sendButton, aboveBag } = GIFT_LOOK
    const { centreX, bagTop } = this.placeNow()
    const height = Math.ceil(padding * 2 + this.headHeight() + lineGap + this.countRowHeight() + rowGap + sendButton.h)
    const screenW = this.scene.scale.width
    const x = Math.round(Phaser.Math.Clamp(centreX - width / 2, padding, Math.max(padding, screenW - width - padding)))
    const y = Math.round(Math.max(padding, bagTop - aboveBag - height))
    this.paper.place(x, y, width, height)
    this.layout(x, y)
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
    const { most } = this
    const next = Phaser.Math.Clamp(qty, 1, most)
    if (sound && next !== this.qty) this.play(this.tapSound)
    this.qty = next
    this.count.setText(GIFT_TEXT.count(next))
    this.of.setText(GIFT_TEXT.of(this.stack?.qty ?? most))
    this.less.setAlpha(next > 1 ? 1 : GIFT_LOOK.spentAlpha)
    for (const button of [this.more, this.all]) button.setAlpha(next < most ? 1 : GIFT_LOOK.spentAlpha)
    if (this.isOpen) this.placeCountRow()
  }

  /** The title on top, the count row in the middle (− icon count de N +), Tudo and Enviar at the foot. */
  private layout(x: number, y: number): void {
    const { width, padding, rowGap, allButton, sendButton, buttonGap } = GIFT_LOOK
    const centreX = x + width / 2
    this.title.setPosition(Math.round(centreX - this.title.width / 2), y + padding)
    this.quota.setPosition(Math.round(centreX - this.quota.width / 2), y + padding + this.title.height)
    this.placeCountRow()
    const countMiddle = this.countMiddle()
    const footY = countMiddle + this.countRowHeight() / 2 + rowGap + sendButton.h / 2
    const left = centreX - (allButton.w + buttonGap + sendButton.w) / 2
    this.all.setCentre(left + allButton.w / 2, footY)
    this.send.setCentre(left + allButton.w + buttonGap + sendButton.w / 2, footY)
  }

  /** The title and today's allowance under it. */
  private headHeight(): number {
    return this.title.height + this.quota.height
  }

  private countRowHeight(): number {
    return Math.max(this.icon.displayHeight, GIFT_LOOK.button.h, this.count.height)
  }

  private countMiddle(): number {
    return Math.round(this.title.y + this.headHeight() + GIFT_LOOK.lineGap + this.countRowHeight() / 2)
  }

  /** − at the left edge, + at the right, the icon, the big count and "de N" centred between them. */
  private placeCountRow(): void {
    const { width, padding, iconGap, button } = GIFT_LOOK
    const left = this.paper.x + padding
    const right = this.paper.x + width - padding
    const middle = this.countMiddle()
    this.less.setCentre(left + button.w / 2, middle)
    this.more.setCentre(right - button.w / 2, middle)
    const rowWidth = this.icon.displayWidth + iconGap + this.count.width + iconGap + this.of.width
    const start = Math.round((left + right) / 2 - rowWidth / 2)
    this.icon.setPosition(start + this.icon.displayWidth / 2, middle)
    const countX = start + this.icon.displayWidth + iconGap
    this.count.setPosition(countX, Math.round(middle - this.count.height / 2))
    const ofX = countX + this.count.width + iconGap
    // "de N" sits on the big number's baseline.
    this.of.setPosition(ofX, Math.round(this.count.y + this.count.height - this.of.height))
  }

  private get drawn() {
    return [...this.paper.parts, this.title, this.quota, this.icon, this.count, this.of]
  }

  private setVisible(visible: boolean): void {
    this.paper.setVisible(visible)
    for (const part of [this.title, this.quota, this.icon, this.count, this.of]) part.setVisible(visible)
    for (const plank of this.planks()) plank.setVisible(visible)
  }
}
