import { THEFT_REFUSAL, type CharacterLook } from '@ff2/shared'
import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import {
  FRIEND_LEVEL_PIP,
  FRIEND_ONLINE_PIP,
  FRIEND_PORTRAIT,
  FRIENDS_ICON,
  FRIENDS_MOTION,
  FRIENDS_SHEET,
  FRIENDS_TEXT,
  UNFRIEND_MARK,
} from '../../constants/friends'
import { MENU, MENU_LAYER } from '../../constants/hud'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { ensureRingedDisc } from '../headPortrait'
import { iconFrame } from '../icons'
import { Pip } from '../kit/Pip'
import { ensurePixelTexture } from '../kit/pixelTexture'
import { GIFT_LOOK } from '../../constants/gifts'
import { WoodButton } from '../kit/WoodButton'
import { addScreenText } from '../paperSlice'
import { TheftBadge } from '../theft/TheftBadge'
import { fitText, type FriendLine } from './friendLines'
import type { FriendPortraits } from './FriendPortraits'

/** What a person's line asks the sheet to do. */
export interface FriendLineActions {
  accept(name: string): void
  refuse(name: string): void
  /** Presentear on a friend's line: pick something of the Bolsa for them (#195). */
  gift(name: string): void
  /** Whether a gift is left today (the button is faint when not). */
  canGift(): boolean
  /** The X on a friend's line: ask whether to end the friendship. */
  unfriend(name: string): void
  /** A tap on the thief: why, or how much is left. */
  explainTheft(name: string): void
  /** The line moved, sprang or folded a step: the sheet lays it out again. */
  moved(): void
}

/**
 * One line of the friends list: a section's heading over a hairline, or a person (their icon, their name, and on the
 * right "esperando", or accept and refuse buttons). A friend's line (#166) is taller: their head cut from their look
 * with a green dot while they play, the name over their farm and Nível, and the gift button. The sheet keeps one
 * view per key and moves it when the list changes, so a request accepted rides down into the friends.
 */
export class FriendLineView {
  line: FriendLine
  /** Where the line belongs in the list (from the list's top), and where it is shown while it moves there. */
  target = 0
  shownY = 0
  private readonly icon: Phaser.GameObjects.Image
  private readonly text: Phaser.GameObjects.BitmapText
  /** A friend's farm, under the name. */
  private readonly farm: Phaser.GameObjects.BitmapText
  private readonly side: Phaser.GameObjects.BitmapText
  /** A friend's head on its ringed disc, and the green dot while they play. */
  private readonly backdrop: Phaser.GameObjects.Image
  private readonly portrait: Phaser.GameObjects.Image
  private portraitShown = ''
  /** What the name and farm were last cut for. */
  private fitted = ''
  private readonly online: Pip
  /** The friend's Nível, a small medal on the head. */
  private readonly level: Pip
  /** How many times today the player may still take from this farm (#651). */
  private readonly theft: TheftBadge
  /** The small X that ends the friendship. */
  private readonly unfriend: Phaser.GameObjects.Image
  private readonly rule: Phaser.GameObjects.Rectangle
  private readonly accept: WoodButton
  private readonly refuse: WoodButton
  private readonly gift: WoodButton
  /** The fold or pop's horizontal squash, and a flash over the line (an accepted friend). */
  private squash = 1
  /** The head fades in once it is painted. */
  private portraitAlpha = 0
  private readonly glow: Phaser.GameObjects.Rectangle
  private inWindow = false
  private sheetVisible = false

  constructor(
    private readonly scene: Phaser.Scene,
    line: FriendLine,
    private readonly actions: FriendLineActions,
    private readonly portraits: FriendPortraits,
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
    this.farm = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth)
    this.side = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth)
    const { backdropKey, radius, ring, colours } = FRIEND_PORTRAIT
    ensureRingedDisc(scene, backdropKey, radius + ring, ring, { ring: colours.ring, fill: colours.backdrop })
    this.backdrop = scene.add.image(0, 0, backdropKey).setScrollFactor(0).setDepth(depth)
    this.portrait = scene.add.image(0, 0, backdropKey).setScrollFactor(0).setDepth(depth).setAlpha(0)
    this.online = new Pip(scene, FRIEND_ONLINE_PIP, depth + 1)
    this.level = new Pip(scene, FRIEND_LEVEL_PIP, depth + 1, true)
    this.theft = new TheftBadge(scene, depth, () => this.whenFriend((name) => actions.explainTheft(name)))
    this.unfriend = this.addUnfriend(depth)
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
    this.gift = new WoodButton(scene, FRIENDS_ICON.gift, UI_DEPTH + MENU_LAYER.close, () =>
      this.whenFriend((name) => actions.gift(name)),
    )
    this.setLine(line)
  }

  get height(): number {
    if (this.line.kind === 'heading') return FRIENDS_SHEET.heading
    if (this.line.kind === 'friend') return FRIENDS_SHEET.friendLine
    return this.line.kind === 'empty' ? FRIENDS_SHEET.empty.height : FRIENDS_SHEET.line
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (
      gameObject === this.unfriend ||
      this.theft.owns(gameObject) ||
      this.accept.owns(gameObject) ||
      this.refuse.owns(gameObject) ||
      this.gift.owns(gameObject)
    )
  }

  /** The middle of the line's icon (a friend's head) on the screen: an accepted friend's hearts rise from it. */
  iconCentre(): { x: number; y: number } {
    const icon = this.line.kind === 'friend' ? this.backdrop : this.icon
    return { x: icon.x, y: icon.y }
  }

  /** The accept button's middle on the screen while it shows (scripted checks tap it). */
  acceptCentre(): { x: number; y: number } | null {
    return this.line.kind === 'received' && this.inWindow ? this.accept.centre() : null
  }

  refuseCentre(): { x: number; y: number } | null {
    return this.line.kind === 'received' && this.inWindow ? this.refuse.centre() : null
  }

  giftCentre(): { x: number; y: number } | null {
    return this.line.kind === 'friend' && this.inWindow ? this.gift.centre() : null
  }

  unfriendCentre(): { x: number; y: number } | null {
    return this.line.kind === 'friend' && this.inWindow ? { x: this.unfriend.x, y: this.unfriend.y } : null
  }

  /** Shows what the line says now (a request that became a friendship changes its right side). */
  setLine(line: FriendLine): void {
    this.line = line
    const heart = line.kind === 'friend' || line.kind === 'empty'
    this.icon.setFrame(iconFrame(this.scene, heart ? FRIENDS_ICON.friend : FRIENDS_ICON.request))
    this.text.setText('name' in line ? line.name : line.text)
    this.farm.setText(line.kind === 'friend' ? line.farm : '')
    this.fitted = ''
    this.side.setText(line.kind === 'sent' ? FRIENDS_TEXT.waiting : '')
    if (line.kind === 'friend' && line.online) this.online.show()
    else this.online.hide()
    if (line.kind === 'friend') this.level.show(line.level)
    else this.level.hide()
    if (line.kind === 'friend') this.showHead(line.look)
  }

  /** A new line springs open from nothing (after `delayMs`: a line folding away first). */
  popIn(delayMs = 0, durationMs: number = FRIENDS_MOTION.popMs): void {
    this.squash = 0
    this.scene.tweens.add({
      targets: this,
      squash: 1,
      delay: delayMs,
      duration: durationMs,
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
    } else if (line.kind === 'friend') {
      this.placeFriend(line, left, width, middle, a, shown)
    } else {
      this.icon.setVisible(shown && person).setScale(this.squash, 1)
      this.icon.setPosition(left + this.icon.width / 2, middle).setAlpha(a * quiet)
      const textLeft = person ? left + this.icon.width + FRIENDS_SHEET.gap : left
      this.text
        .setVisible(shown)
        .setPosition(textLeft, Math.round(middle - this.text.height / 2))
        .setAlpha(a * quiet)
    }
    if (line.kind !== 'friend') {
      this.side
        .setVisible(shown && this.side.text !== '')
        .setPosition(Math.round(left + width - this.side.width), Math.round(middle - this.side.height / 2))
        .setAlpha(a * FRIENDS_SHEET.quietAlpha)
      for (const part of [this.backdrop, this.portrait, this.farm]) part.setVisible(false)
      this.online.setPosition(0, 0, 0, false)
      this.level.setPosition(0, 0, 0, false)
      this.gift.setVisible(false)
      this.theft.place(0, 0, 0, false)
      this.unfriend.setVisible(false)
    }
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

  /**
   * A friend's line: the head on the left (the green dot on its rim while they play), the name over the farm's name
   * and the Nível, the gift button on the right. Long names and farms are cut to fit, never under the button.
   */
  private placeFriend(
    line: Extract<FriendLine, { kind: 'friend' }>,
    left: number,
    width: number,
    middle: number,
    alpha: number,
    shown: boolean,
  ): void {
    this.icon.setVisible(false)
    if (!shown) {
      for (const part of [this.backdrop, this.portrait, this.text, this.side, this.farm]) part.setVisible(false)
      this.online.setPosition(0, 0, 0, false)
      this.level.setPosition(0, 0, 0, false)
      this.gift.setVisible(false)
      this.theft.place(0, 0, 0, false)
      this.unfriend.setVisible(false)
      return
    }
    const disc = this.backdrop.width
    const headX = Math.round(left + disc / 2)
    this.backdrop.setVisible(shown).setScale(this.squash, 1).setPosition(headX, middle).setAlpha(alpha)
    this.portrait
      .setVisible(shown && this.portraitShown !== '')
      .setScale(this.squash, 1)
      .setPosition(headX, middle)
      .setAlpha(alpha * this.portraitAlpha)
    this.online.setPosition(headX + FRIEND_ONLINE_PIP.offsetX, middle + FRIEND_ONLINE_PIP.offsetY, alpha, shown)
    this.level.setPosition(headX + FRIEND_LEVEL_PIP.offsetX, middle + FRIEND_LEVEL_PIP.offsetY, alpha, shown)

    const { width: unfriendWidth, gap: unfriendGap, alpha: unfriendAlpha } = FRIENDS_SHEET.unfriend
    const unfriendX = Math.round(left + width - unfriendWidth / 2)
    this.unfriend
      .setVisible(shown)
      .setPosition(unfriendX, middle)
      .setAlpha(alpha * unfriendAlpha)
    const size = this.gift.size
    this.gift.setVisible(shown)
    const canGift = this.actions.canGift()
    const giftLeft = left + width - unfriendWidth - unfriendGap - size
    const giftX = giftLeft + size / 2
    this.gift.setCentre(giftX, middle, canGift ? alpha : alpha * GIFT_LOOK.noneLeftAlpha)
    const textLeft = left + disc + FRIENDS_SHEET.headGap
    this.side.setVisible(false)
    // The thief stands on the farm's row, so the name has the whole width up to the gift.
    const textRight = giftLeft - FRIENDS_SHEET.gap
    const theftWidth = this.showTheft(line)
    this.fitTexts(line, textRight - textLeft, textRight - textLeft - theftWidth)
    const textTop = Math.round(middle - (this.text.height + FRIENDS_SHEET.lineGap + this.farm.height) / 2)
    this.text.setVisible(shown).setPosition(textLeft, textTop).setAlpha(alpha)
    const secondTop = textTop + this.text.height + FRIENDS_SHEET.lineGap
    this.farm
      .setVisible(shown)
      .setPosition(textLeft, secondTop)
      .setAlpha(alpha * FRIENDS_SHEET.farmAlpha)
    const farmMiddle = Math.round(secondTop + this.farm.height / 2)
    this.theft.place(textRight - this.theft.width, farmMiddle, alpha, theftWidth > 0)
  }

  /**
   * What the thief says, and the width it takes from the farm's name: none when the player is under the theft level
   * (there is nothing to tell them yet).
   */
  private showTheft({ steal }: Extract<FriendLine, { kind: 'friend' }>): number {
    if (!steal || steal.block === THEFT_REFUSAL.visitorLevel) return 0
    this.theft.set(steal.left)
    return this.theft.width + FRIENDS_SHEET.gap
  }

  /** The X at the line's end: drawn small, tapped as tall as the line. */
  private addUnfriend(depth: number): Phaser.GameObjects.Image {
    ensurePixelTexture(this.scene, UNFRIEND_MARK)
    const image = this.scene.add.image(0, 0, UNFRIEND_MARK.key).setScrollFactor(0).setDepth(depth)
    const { width, gap } = FRIENDS_SHEET.unfriend
    const h = FRIENDS_SHEET.friendLine
    const hitLeft = (image.width - width - gap) / 2
    const hitWidth = gap / 2 + width + FRIENDS_SHEET.padding
    const hitArea = new Phaser.Geom.Rectangle(hitLeft, (image.height - h) / 2, hitWidth, h)
    return image
      .setInteractive({ hitArea, hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.whenFriend((name) => this.actions.unfriend(name)))
  }

  /** The friend's head: painted once per look, faded in over the backdrop when it is ready. */
  private showHead(look: CharacterLook): void {
    void this.portraits.portraitOf(look).then((key) => {
      const line = this.line
      if (!key || !this.portrait.active || line.kind !== 'friend' || key === this.portraitShown) return
      this.portraitShown = key
      this.portrait.setTexture(key)
      this.portraitAlpha = 0
      this.scene.tweens.add({
        targets: this,
        portraitAlpha: 1,
        duration: FEEL.popMs,
        onUpdate: () => this.actions.moved(),
      })
    })
  }

  /**
   * Cuts the name and the farm to the room each has. Measured only when the words or the room change, not on every
   * frame of a motion.
   */
  private fitTexts(line: Extract<FriendLine, { kind: 'friend' }>, nameRoom: number, farmRoom: number): void {
    const fitting = `${line.name}|${line.farm}|${nameRoom}|${farmRoom}`
    if (fitting === this.fitted) return
    this.fitted = fitting
    const measure = (font: Phaser.GameObjects.BitmapText) => (text: string) => font.setText(text).width
    this.text.setText(fitText(line.name, nameRoom, measure(this.text)))
    this.farm.setText(fitText(line.farm, farmRoom, measure(this.farm)))
  }

  /** The sheet is gone: nothing shows until it is laid out again. */
  hide(): void {
    this.place(0, 0, 0, 0, false, false)
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this)
    for (const part of [this.icon, this.text, this.farm, this.side, this.rule, this.glow, this.backdrop, this.portrait])
      part.destroy()
    this.online.destroy()
    this.level.destroy()
    this.accept.destroy()
    this.refuse.destroy()
    this.gift.destroy()
    this.theft.destroy()
    this.unfriend.destroy()
  }

  private whenFriend(act: (name: string) => void): void {
    const line = this.line
    if (line.kind === 'friend' && this.inWindow && this.sheetVisible) act(line.name)
  }

  private whenPerson(act: (name: string) => void): void {
    const line = this.line
    if (line.kind !== 'received' || !this.inWindow || !this.sheetVisible) return
    act(line.name)
  }
}
