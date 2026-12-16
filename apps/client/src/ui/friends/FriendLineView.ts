import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { FRIENDS_ICON, FRIENDS_MOTION, FRIENDS_SHEET, FRIENDS_TEXT } from '../../constants/friends'
import { MENU, MENU_LAYER } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { WoodButton } from '../kit/WoodButton'
import { addScreenText } from '../paperSlice'
import type { FriendLine } from './friendLines'

/** What a person's line asks the sheet to do. */
export interface FriendLineActions {
  accept(name: string): void
  refuse(name: string): void
  /** The line moved, sprang or folded a step: the sheet lays it out again. */
  moved(): void
}

/**
 * One line of the friends list: a section's heading over a hairline, or a person (their icon, their name, and on the
 * right their Nível, "esperando", or accept and refuse buttons). The sheet keeps one view per key and moves it when
 * the list changes, so a request accepted rides down into the friends.
 */
export class FriendLineView {
  line: FriendLine
  /** Where the line belongs in the list (from the list's top), and where it is shown while it moves there. */
  target = 0
  shownY = 0
  private readonly icon: Phaser.GameObjects.Image
  private readonly text: Phaser.GameObjects.BitmapText
  private readonly side: Phaser.GameObjects.BitmapText
  private readonly rule: Phaser.GameObjects.Rectangle
  private readonly accept: WoodButton
  private readonly refuse: WoodButton
  /** The fold or pop's horizontal squash, and a flash over the line (an accepted friend). */
  private squash = 1
  private readonly glow: Phaser.GameObjects.Rectangle
  private inWindow = false
  private sheetVisible = false

  constructor(
    private readonly scene: Phaser.Scene,
    line: FriendLine,
    private readonly actions: FriendLineActions,
  ) {
    const depth = UI_DEPTH + MENU_LAYER.content
    this.line = line
    this.glow = scene.add
      .rectangle(0, 0, 1, FRIENDS_SHEET.line, FRIENDS_MOTION.acceptedFlash)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(UI_DEPTH + MENU_LAYER.slot)
      .setAlpha(0)
    this.icon = scene.add.image(0, 0, ICONS_KEY).setScrollFactor(0).setDepth(depth)
    this.text = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth)
    this.side = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth)
    this.rule = scene.add
      .rectangle(0, 0, 1, FRIENDS_SHEET.rule.width, FRIENDS_SHEET.rule.colour)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.slot)
    this.accept = new WoodButton(scene, FRIENDS_ICON.accept, UI_DEPTH + MENU_LAYER.close, () =>
      this.whenPerson((name) => actions.accept(name)),
    )
    this.refuse = new WoodButton(scene, FRIENDS_ICON.refuse, UI_DEPTH + MENU_LAYER.close, () =>
      this.whenPerson((name) => actions.refuse(name)),
    )
    this.setLine(line)
  }

  get height(): number {
    if (this.line.kind === 'heading') return FRIENDS_SHEET.heading
    return this.line.kind === 'empty' ? FRIENDS_SHEET.empty.height : FRIENDS_SHEET.line
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.accept.owns(gameObject) || this.refuse.owns(gameObject)
  }

  /** The middle of the line's icon on the screen (an accepted friend's hearts rise from it). */
  iconCentre(): { x: number; y: number } {
    return { x: this.icon.x, y: this.icon.y }
  }

  /** The accept button's middle on the screen while it shows (scripted checks tap it). */
  acceptCentre(): { x: number; y: number } | null {
    return this.line.kind === 'received' && this.inWindow ? this.accept.centre() : null
  }

  refuseCentre(): { x: number; y: number } | null {
    return this.line.kind === 'received' && this.inWindow ? this.refuse.centre() : null
  }

  /** Shows what the line says now (a request that became a friendship changes its right side). */
  setLine(line: FriendLine): void {
    this.line = line
    const heart = line.kind === 'friend' || line.kind === 'empty'
    this.icon.setFrame(iconFrame(this.scene, heart ? FRIENDS_ICON.friend : FRIENDS_ICON.request))
    this.text.setText('name' in line ? line.name : line.text)
    this.side.setText(
      line.kind === 'friend' ? FRIENDS_TEXT.level(line.level) : line.kind === 'sent' ? FRIENDS_TEXT.waiting : '',
    )
  }

  /** A new line springs open from nothing (after `delayMs`: a line folding away first). */
  popIn(delayMs = 0): void {
    this.squash = 0
    this.scene.tweens.add({
      targets: this,
      squash: 1,
      delay: delayMs,
      duration: FRIENDS_MOTION.popMs,
      ease: 'Back.easeOut',
      onUpdate: () => this.actions.moved(),
    })
  }

  /** A line going (a request refused, a person who moved away) folds flat, then is gone. */
  foldAway(onDone: () => void): void {
    this.scene.tweens.killTweensOf(this)
    this.scene.tweens.add({
      targets: this,
      squash: 0,
      duration: FRIENDS_MOTION.foldMs,
      ease: 'Quad.easeIn',
      onUpdate: () => this.actions.moved(),
      onComplete: () => {
        this.destroy()
        onDone()
      },
    })
  }

  /**
   * Rides to its new place in the list; `glow` lights it on the way (a friend just made). It waits `delayMs` while a
   * line folds out of its way.
   */
  moveTo(target: number, glow = false, delayMs = 0): void {
    this.target = target
    if (glow) {
      this.glow.setAlpha(1)
      this.scene.tweens.add({
        targets: this.glow,
        alpha: 0,
        duration: FRIENDS_MOTION.flashMs,
        ease: 'Quad.easeIn',
        onUpdate: () => this.actions.moved(),
      })
    }
    if (this.shownY === target) return
    this.scene.tweens.add({
      targets: this,
      shownY: target,
      delay: delayMs,
      duration: FRIENDS_MOTION.moveMs,
      ease: 'Back.easeOut',
      onUpdate: () => this.actions.moved(),
    })
  }

  /**
   * Lays the line out in the list's window: `left`, `width` and `top` of the line on the screen. A line not wholly in
   * the window is hidden (the list scrolls by whole drags, never half a name).
   */
  place(left: number, width: number, top: number, alpha: number, inWindow: boolean, sheetVisible: boolean): void {
    this.inWindow = inWindow
    this.sheetVisible = sheetVisible
    const shown = inWindow && sheetVisible
    const line = this.line
    const middle = Math.round(top + this.height / 2)
    const person = line.kind === 'received' || line.kind === 'sent' || line.kind === 'friend'
    const quiet = line.kind === 'sent' || line.kind === 'empty' ? FRIENDS_SHEET.quietAlpha : 1
    const a = alpha * this.squash

    this.glow
      .setPosition(left, Math.round(top))
      .setSize(width, FRIENDS_SHEET.line)
      .setVisible(shown && person)
    if (line.kind === 'empty') {
      // An empty list says "no friends yet": a faded heart over the hint, both in the middle.
      const { gap, heartAlpha } = FRIENDS_SHEET.empty
      const centre = Math.round(left + width / 2)
      const heartY = Math.round(middle - (this.text.height + gap) / 2)
      this.icon
        .setVisible(shown)
        .setScale(this.squash, 1)
        .setPosition(centre, heartY)
        .setAlpha(a * heartAlpha)
      this.text
        .setVisible(shown)
        .setPosition(Math.round(centre - this.text.width / 2), Math.round(heartY + this.icon.height / 2 + gap))
        .setAlpha(a * quiet)
    } else {
      this.icon.setVisible(shown && person).setScale(this.squash, 1)
      this.icon.setPosition(left + this.icon.width / 2, middle).setAlpha(a * quiet)
      const textLeft = person ? left + this.icon.width + FRIENDS_SHEET.gap : left
      this.text
        .setVisible(shown)
        .setPosition(textLeft, Math.round(middle - this.text.height / 2))
        .setAlpha(a * quiet)
    }
    this.side
      .setVisible(shown && this.side.text !== '')
      .setPosition(Math.round(left + width - this.side.width), Math.round(middle - this.side.height / 2))
      .setAlpha(a * FRIENDS_SHEET.quietAlpha)
    this.rule
      .setVisible(shown && line.kind === 'heading')
      .setPosition(left, Math.round(top + this.height - MENU.divider.width))
      .setSize(width, FRIENDS_SHEET.rule.width)
      .setAlpha(a)

    const buttons = shown && line.kind === 'received'
    this.accept.setVisible(buttons)
    this.refuse.setVisible(buttons)
    const size = this.accept.size
    this.refuse.setCentre(left + width - size / 2, middle, a)
    this.accept.setCentre(left + width - size - FRIENDS_SHEET.gap - size / 2, middle, a)
  }

  /** The sheet is gone: nothing shows until it is laid out again. */
  hide(): void {
    this.place(0, 0, 0, 0, false, false)
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this)
    for (const part of [this.icon, this.text, this.side, this.rule, this.glow]) part.destroy()
    this.accept.destroy()
    this.refuse.destroy()
  }

  private whenPerson(act: (name: string) => void): void {
    const line = this.line
    if (line.kind !== 'received' || !this.inWindow || !this.sheetVisible) return
    act(line.name)
  }
}
