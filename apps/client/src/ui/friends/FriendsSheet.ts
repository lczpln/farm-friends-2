import { CHARACTER_NAME_MAX_LENGTH, friendsAreFull, GIFT, type FriendList } from '@ff2/shared'
import Phaser from 'phaser'
import { SOUND } from '../../constants/audio'
import { BUTTON_FONT_KEY } from '../../constants/entry'
import { CARPENTRY_SCENE, FRIENDS_SCENE, MENU_SCENE } from '../../constants/entryArt'
import { FRIENDS_ICON, FRIENDS_MOTION, FRIENDS_REFRESH_MS, FRIENDS_SHEET, FRIENDS_TEXT } from '../../constants/friends'
import { LIST_THUMB, MENU, MENU_LAYER } from '../../constants/hud'
import { TRADE_FEEL } from '../../constants/shop'
import { FEEL, UI_DEPTH } from '../../constants/ui'
import type { FriendBook } from '../../state/FriendBook'
import { pressFeel } from '../kit/feel'
import { FlyingIcons } from '../kit/FlyingIcons'
import { Sparks } from '../kit/Sparks'
import { Toast } from '../kit/Toast'
import { GIFT_TEXT } from '../../constants/gifts'
import { THEFT_ICON, THEFT_REFUSAL_TEXT, THEFT_TEXT } from '../../constants/theft'
import { WoodButton } from '../kit/WoodButton'
import { WoodSheet } from '../kit/WoodSheet'
import { addScreenText } from '../paperSlice'
import { TextField } from '../TextField'
import { friendLines, friendStops, personKey } from './friendLines'
import { friendRefusalText as refusalText } from './friendRefusal'
import { FriendLineView } from './FriendLineView'
import { FriendPortraits } from './FriendPortraits'
import { GiftQuotaRow } from './GiftQuotaRow'
import { UnfriendPaper } from './UnfriendPaper'

/** Plays a sound by its id (GameAudio). */
type PlaySound = (id: string) => void

/** A button on a person's line. */
export type FriendButton = 'accept' | 'refuse' | 'gift' | 'unfriend'

/** Where the sheet hangs: the same place as the menu (under the medal, its strap from the medal's middle). */
export interface FriendsSheetAnchor {
  medalX: number
  left: number
  top: number
}

/**
 * The friends sheet (#165, Lucas 2026-12-16): the Nível menu slides away and this takes its place. On top the back
 * arrow and the title; the name field with its Pedir button; then the list (requests to answer, friends with their
 * Nível, requests sent), which scrolls by drag. The server decides every change; the sheet shows each answer with
 * motion: a request sent flies a letter into the list, an accepted one rides down to the friends with hearts, a refused
 * one folds away. Its notices hang just under it.
 *
 * A friend's line (#166) shows their head, their farm, a green dot while they play (the list asks again every
 * FRIENDS_REFRESH_MS while open), a gift button and a trash can that ends the friendship once a paper asked.
 */
export class FriendsSheet {
  private readonly sheet: WoodSheet
  private readonly strap: Phaser.GameObjects.Image
  private readonly back: WoodButton
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly askButton: Phaser.GameObjects.Image
  private readonly askWord: Phaser.GameObjects.BitmapText
  private readonly notice: Toast
  private readonly hearts: Sparks
  private readonly letters: FlyingIcons
  private field: TextField | undefined
  private readonly lines = new Map<string, FriendLineView>()
  private anchor: FriendsSheetAnchor = { medalX: 0, left: 0, top: 0 }
  private scroll = 0
  private stops = [0]
  private drag: { pointer: Phaser.Input.Pointer; startIndex: number } | undefined
  private readonly shield: Phaser.GameObjects.Zone
  private readonly thumb: Phaser.GameObjects.Rectangle
  private busy = false
  /** A line moved, sprang or folded this frame: the sheet lays its lines out again before drawing. */
  private dirty = false
  private stopWatching: (() => void) | undefined
  /** Asks for the list again while the sheet is open, so who is online stays true. */
  private refresher: Phaser.Time.TimerEvent | undefined
  private readonly portraits: FriendPortraits
  private readonly quota: GiftQuotaRow
  private readonly unfriendPaper: UnfriendPaper
  /** The gift units left as last shown: a change (a gift sent, midnight) lays the sheet out again. */
  private shownLeft: number = GIFT.perSenderDay
  /** What the gift just sent leaves for today, until the sheet goes. */
  private leftAfterGift = Infinity
  private shieldTimer: Phaser.Time.TimerEvent | undefined
  /** Where the list's window is on the screen, from the last layout. */
  private window = { left: 0, top: 0, width: 0, height: 0 }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly book: FriendBook,
    private readonly play: PlaySound,
    /** The back arrow: the menu slides in again. */
    private readonly onBack: () => void,
    /** The sheet was closed (its X or the dim): the HUD lowers the medal. */
    private readonly onClosed: () => void,
    /** Presentear on a friend's line (#195): the scene opens the Bolsa to pick the gift. */
    private readonly onGift: (name: string) => void,
    /** Item units that may still go today: with none, Presentear is faint (a tap still says why). */
    private readonly giftsLeft: () => number,
  ) {
    this.portraits = new FriendPortraits(scene)
    this.quota = new GiftQuotaRow(scene)
    this.sheet = new WoodSheet(scene, {
      layers: MENU_LAYER,
      frameKey: CARPENTRY_SCENE.frame,
      paperKey: CARPENTRY_SCENE.paper,
      border: FRIENDS_SHEET.border,
      from: 'above',
      dimAlpha: MENU.dimAlpha,
      layout: (x, y, alpha) => this.layout(x, y, alpha),
      onClose: () => {
        this.play(SOUND.close)
        this.onClosed()
      },
      onHidden: () => this.cleared(),
    })
    this.strap = scene.add
      .image(0, 0, MENU_SCENE.strap)
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.strap)
    this.back = new WoodButton(scene, FRIENDS_ICON.back, UI_DEPTH + MENU_LAYER.close, () => this.goBack())
    // The menu's card name: the button face filled with the paper's ink.
    this.title = addScreenText(scene, BUTTON_FONT_KEY, FRIENDS_TEXT.title)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(MENU.card.ink)
      .setDepth(UI_DEPTH + MENU_LAYER.content)
    this.askButton = scene.add
      .image(0, 0, FRIENDS_SCENE.askButton)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.slot)
    // The medal's number face: cream with its dark outline, read on wood.
    this.askWord = addScreenText(scene, BUTTON_FONT_KEY, FRIENDS_TEXT.ask)
      .setOrigin(0.5, 0.5)
      .setDepth(UI_DEPTH + MENU_LAYER.content)
    this.askButton
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => pressFeel(this.scene, [this.askButton, this.askWord]))
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => void this.ask())
    const over = UI_DEPTH + MENU_LAYER.closeIcon + 1
    this.notice = new Toast(scene, 0, over)
    this.hearts = new Sparks(scene, FRIENDS_MOTION.hearts.count, over, FRIENDS_ICON.friend, FRIENDS_MOTION.hearts.scale)
    this.letters = new FlyingIcons(scene, over)
    // A swipe can start on a gift and end on another control, even on the dim outside the list.
    this.shield = scene.add.zone(0, 0, 1, 1).setScrollFactor(0).setDepth(over).setVisible(false).setInteractive()
    this.thumb = scene.add
      .rectangle(0, 0, LIST_THUMB.width, 1, LIST_THUMB.colour)
      .setScrollFactor(0)
      .setDepth(over)
      .setOrigin(0.5, 0)
      .setVisible(false)
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.startDrag, this)
    scene.input.on(Phaser.Input.Events.POINTER_WHEEL, this.wheel, this)
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.endDrag, this)
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.relayoutIfMoved, this)
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onDrag, this)
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.endDrag, this)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stopWatching?.()
      this.refresher?.remove()
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.relayoutIfMoved, this)
      scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.startDrag, this)
      scene.input.off(Phaser.Input.Events.POINTER_WHEEL, this.wheel, this)
      scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.endDrag, this)
      scene.input.off(Phaser.Input.Events.POINTER_MOVE, this.onDrag, this)
      scene.input.off(Phaser.Input.Events.POINTER_UP, this.endDrag, this)
    })
    this.unfriendPaper = new UnfriendPaper(
      scene,
      (name) => void this.unfriend(name),
      () => this.play(SOUND.close),
    )
    this.setContentVisible(false)
  }

  get isOpen(): boolean {
    return this.sheet.isOpen
  }

  get isSettled(): boolean {
    return this.sheet.isSettled && !this.shieldTimer
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (
      gameObject === this.shield ||
      this.unfriendPaper.owns(gameObject) ||
      this.sheet.owns(gameObject) ||
      this.back.owns(gameObject) ||
      gameObject === this.askButton ||
      [...this.lines.values()].some((line) => line.owns(gameObject))
    )
  }

  /** Slides in from the right in the menu's place, and asks the server for the list again. */
  open(anchor: FriendsSheetAnchor): void {
    this.scroll = 0
    this.slideIn(anchor)
    this.popLinesIn()
    this.play(SOUND.open)
  }

  /**
   * Back from the Bolsa after a gift: the list stands where it was scrolled to, and the gift's own sound is enough. The
   * meter counts the gift at once (`giftsLeft` units may still go), even when the room's doc is late. A second tap
   * meant for Enviar does nothing here.
   */
  comeBack(anchor: FriendsSheetAnchor, giftsLeft: number): void {
    this.leftAfterGift = giftsLeft
    this.slideIn(anchor)
    this.coverWithShield()
    this.shieldTimer = this.scene.time.delayedCall(TRADE_FEEL.doubleTapMs, () => this.uncover())
  }

  private slideIn(anchor: FriendsSheetAnchor): void {
    this.anchor = anchor
    this.showQuota()
    this.showList(this.book.list, false)
    this.field = new TextField(
      this.scene,
      0,
      0,
      FRIENDS_TEXT.placeholder,
      CHARACTER_NAME_MAX_LENGTH,
      () => void this.ask(),
      { slotKey: FRIENDS_SCENE.field, fixed: true },
    ).setDepth(UI_DEPTH + MENU_LAYER.slot)
    this.stopWatching?.()
    this.stopWatching = this.book.watch((list) => this.showList(list, true))
    this.setContentVisible(true)
    this.sheet.slideIn({ x: anchor.left, y: anchor.top }, 1)
    void this.book.refresh()
    this.refresher?.remove()
    this.refresher = this.scene.time.addEvent({
      delay: FRIENDS_REFRESH_MS,
      loop: true,
      callback: () => void this.book.refresh(),
    })
  }

  /** Opening: the lines spring in one after another, from the top. */
  private popLinesIn(): void {
    let delay = 0
    for (const line of this.lines.values()) {
      line.popIn(delay, FEEL.popMs)
      delay += FRIENDS_MOTION.popStaggerMs
    }
  }

  /** Closes the sheet (the HUD closes it when something else takes the screen). */
  close(): void {
    this.sheet.hide()
  }

  /** A notice from elsewhere (the room) while the sheet is open: it hangs under the sheet, over the dim. */
  notify(text: string, iconId: string): void {
    this.say(text, iconId)
  }

  /** Scripted checks: a plank of the question before a friendship ends. */
  unfriendPlank(which: 'no' | 'yes'): { x: number; y: number } | null {
    return this.unfriendPaper.buttonCentre(which)
  }

  /** Scripted checks: the field, and the middle of one of a person's buttons. */
  get nameField(): TextField | undefined {
    return this.field
  }

  buttonOf(name: string, which: FriendButton): { x: number; y: number } | null {
    const line = this.lines.get(personKey(name))
    if (!line || !this.isSettled) return null
    if (which === 'gift') return line.giftCentre()
    if (which === 'unfriend') return line.unfriendCentre()
    return which === 'accept' ? line.acceptCentre() : line.refuseCentre()
  }

  /** Presentear: the sheet closes and the scene opens the Bolsa for the friend's gift. */
  private gift(name: string): void {
    if (!this.sheet.isOpen) return
    if (this.unitsLeft() <= 0) return this.refused(GIFT_TEXT.noneLeft)
    this.play(SOUND.tap)
    this.sheet.hide()
    this.onClosed()
    this.onGift(name)
  }

  /** The trash can on a friend's line: a paper over the sheet asks first. */
  private askUnfriend(name: string): void {
    if (this.busy || !this.isSettled) return
    this.play(SOUND.tap)
    const { x, y, width, height } = this.sheet.frame
    this.unfriendPaper.askAbout(name, { x: x + width / 2, y: y + height / 2 })
  }

  private async unfriend(name: string): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      await this.book.unfriend(name)
      this.play(SOUND.close)
      this.say(FRIENDS_TEXT.unfriended(name))
    } catch (error) {
      this.refused(refusalText(error))
      void this.book.refresh()
    } finally {
      this.busy = false
    }
  }

  /** The thief on a friend's line (#651): what is left to take on their farm, or why nothing is. */
  private explainTheft(name: string): void {
    const line = this.lines.get(personKey(name))?.line
    const steal = line?.kind === 'friend' ? line.steal : undefined
    if (!steal) return
    this.play(SOUND.tap)
    this.say(steal.block ? THEFT_REFUSAL_TEXT[steal.block]! : THEFT_TEXT.stillLeft(steal.left), THEFT_ICON)
  }

  /** The back arrow: this slides out to the right as the menu slides back in from the left. */
  private goBack(): void {
    this.play(SOUND.tap)
    this.sheet.slideOut(1)
    this.onBack()
  }

  private async ask(): Promise<void> {
    const field = this.field
    if (!field || this.busy || !this.sheet.isOpen) return
    const name = field.value.trim()
    if (!name) return this.refused(FRIENDS_TEXT.typeName)
    this.busy = true
    try {
      const reply = await this.book.request(name)
      if (reply.outcome === 'amigos') {
        this.play(SOUND.tap)
        this.say(FRIENDS_TEXT.alreadyFriends(reply.name), FRIENDS_ICON.friend)
      } else if (reply.outcome === 'aceito') {
        this.play(SOUND.confirm)
        this.say(FRIENDS_TEXT.nowFriends(reply.name), FRIENDS_ICON.friend)
        this.heartsOver(reply.name)
      } else {
        this.play(SOUND.confirm)
        this.say(FRIENDS_TEXT.sentTo(reply.name), FRIENDS_ICON.request)
        this.letterTo(reply.name)
      }
      field.value = ''
    } catch (error) {
      this.refused(refusalText(error))
    } finally {
      this.busy = false
    }
  }

  private async answer(name: string, accept: boolean): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      if (accept) {
        await this.book.accept(name)
        this.play(SOUND.confirm)
        this.say(FRIENDS_TEXT.nowFriends(name), FRIENDS_ICON.friend)
        this.heartsOver(name)
      } else {
        await this.book.refuse(name)
        this.play(SOUND.close)
        this.say(FRIENDS_TEXT.refused(name))
      }
    } catch (error) {
      this.refused(refusalText(error))
      void this.book.refresh()
    } finally {
      this.busy = false
    }
  }

  private refused(text: string): void {
    this.play(SOUND.denied)
    this.field?.shake()
    this.say(text)
  }

  private say(text: string, iconId?: string): void {
    this.notice.setTop(this.sheet.frame.y + this.sheet.frame.height + FRIENDS_SHEET.noticeBelow)
    this.notice.show(text, iconId)
  }

  /** A letter flies from the Pedir button to the request's line once it is there. */
  private letterTo(name: string): void {
    const from = { x: this.askButton.x, y: this.askButton.y }
    this.letters.fly(
      FRIENDS_ICON.request,
      from,
      () => this.lineMiddle(name) ?? from,
      1,
      () => this.play(SOUND.itemIn),
    )
  }

  /** Hearts sprout from a new friend's own heart icon once their line has ridden to its place, and rise out of it. */
  private heartsOver(name: string): void {
    this.scene.time.delayedCall(FRIENDS_MOTION.moveMs, () => {
      const line = this.lines.get(personKey(name))
      if (!line || !this.sheet.isOpen) return
      const { reach, spread, ms, fromAngle, toAngle } = FRIENDS_MOTION.hearts
      const { x, y } = line.iconCentre()
      this.hearts.burst({ x, y, halfWidth: spread, halfHeight: spread, reach, ms, fromAngle, toAngle })
    })
  }

  private lineMiddle(name: string): { x: number; y: number } | null {
    const line = this.lines.get(personKey(name))
    if (!line) return null
    return {
      x: Math.round(this.window.left + this.window.width / 2),
      y: Math.round(this.window.top + line.target - this.scroll + line.height / 2),
    }
  }

  /**
   * Shows a list: each person keeps their line and rides to their new place (lit when a request became a friend),
   * new lines spring in, lines gone fold away. Without `animate` (opening) everything stands where it belongs.
   */
  private showList(list: FriendList, animate: boolean): void {
    const next = friendLines(list)
    const keep = new Set(next.map((line) => line.key))
    let folding = false
    for (const [key, view] of this.lines) {
      if (keep.has(key)) continue
      this.lines.delete(key)
      folding = true
      if (animate) view.foldAway(() => (this.dirty = true))
      else view.destroy()
    }
    // The others close the gap once a line has folded out of their way.
    const waitMs = animate && folding ? FRIENDS_MOTION.foldMs : 0
    let y = 0
    for (const line of next) {
      let view = this.lines.get(line.key)
      if (!view) {
        view = new FriendLineView(
          this.scene,
          line,
          {
            accept: (name) => void this.answer(name, true),
            refuse: (name) => void this.answer(name, false),
            gift: (name) => this.gift(name),
            unfriend: (name) => this.askUnfriend(name),
            canGift: () => this.unitsLeft() > 0,
            explainTheft: (name) => this.explainTheft(name),
            moved: () => (this.dirty = true),
          },
          this.portraits,
        )
        view.target = view.shownY = y
        this.lines.set(line.key, view)
        if (animate) view.popIn(waitMs)
      } else {
        const madeFriend = view.line.kind === 'received' && line.kind === 'friend'
        view.setLine(line)
        if (animate) view.moveTo(y, madeFriend, waitMs)
        else view.target = view.shownY = y
      }
      y += view.height
    }
    // Lines come back in the list's order (a map keeps the order keys were added).
    const ordered = next.map((line) => [line.key, this.lines.get(line.key)!] as const)
    this.lines.clear()
    for (const [key, view] of ordered) this.lines.set(key, view)
    const index = this.stops.indexOf(this.scroll)
    this.stops = friendStops(
      [...this.lines.values()].map((view) => ({ heading: view.line.kind === 'heading', height: view.height })),
      FRIENDS_SHEET.window,
    )
    this.scroll = this.stops[Math.min(index, this.stops.length - 1)]!
    if (this.sheet.isOpen) this.sheet.layout()
  }

  private cleared(): void {
    this.endDrag()
    this.uncover()
    this.leftAfterGift = Infinity
    this.unfriendPaper.hide()
    this.thumb.setVisible(false)
    this.stopWatching?.()
    this.stopWatching = undefined
    this.refresher?.remove()
    this.refresher = undefined
    this.field?.destroy()
    this.field = undefined
    this.setContentVisible(false)
    this.notice.hide()
    for (const view of this.lines.values()) view.hide()
  }

  private setContentVisible(visible: boolean): void {
    this.strap.setVisible(visible)
    this.back.setVisible(visible)
    this.title.setVisible(visible)
    this.askButton.setVisible(visible)
    this.askWord.setVisible(visible)
    this.quota.setVisible(visible)
  }

  private unitsLeft(): number {
    return Math.min(this.giftsLeft(), this.leftAfterGift)
  }

  private showQuota(): void {
    this.shownLeft = this.unitsLeft()
    this.quota.set(Math.max(0, GIFT.perSenderDay - this.shownLeft))
  }

  private relayoutIfMoved(): void {
    if (this.sheet.isOpen && this.unitsLeft() !== this.shownLeft) {
      this.showQuota()
      this.quota.setVisible(true)
      this.dirty = true
    }
    if (!this.dirty) return
    this.dirty = false
    if (this.sheet.isOpen) this.sheet.layout()
  }

  private inList(pointer: Phaser.Input.Pointer): boolean {
    const w = this.window
    return (
      this.isSettled &&
      pointer.x >= w.left &&
      pointer.x <= w.left + w.width &&
      pointer.y >= w.top &&
      pointer.y <= w.top + w.height
    )
  }

  private startDrag(pointer: Phaser.Input.Pointer): void {
    if (this.inList(pointer)) this.drag = { pointer, startIndex: this.stops.indexOf(this.scroll) }
  }

  private wheel(pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number): void {
    if (this.inList(pointer)) this.scrollTo(this.stops.indexOf(this.scroll) + Math.sign(dy))
  }

  private scrollTo(index: number): void {
    const next = this.stops[Phaser.Math.Clamp(index, 0, this.stops.length - 1)]!
    if (this.scroll === next) return
    this.scroll = next
    this.sheet.layout()
  }

  private onDrag(pointer: Phaser.Input.Pointer): void {
    if (this.drag?.pointer !== pointer || !pointer.isDown) return
    if (!this.shield.visible && pointer.getDistance() < FRIENDS_MOTION.dragSlop) return
    this.coverWithShield()
    this.scrollTo(this.drag.startIndex + Math.round((pointer.downY - pointer.y) / FRIENDS_SHEET.friendLine))
  }

  /** Takes every tap on the screen. */
  private coverWithShield(): void {
    const { width, height } = this.scene.scale
    this.shield
      .setPosition(width / 2, height / 2)
      .setSize(width, height)
      .setVisible(true)
  }

  private uncover(): void {
    this.shieldTimer?.remove()
    this.shieldTimer = undefined
    this.shield.setVisible(false)
  }

  private endDrag(pointer?: Phaser.Input.Pointer): void {
    if (pointer && this.drag?.pointer !== pointer) return
    this.shield.setVisible(false)
    this.drag = undefined
  }

  /** Lays the content out with the frame's top left at (x, y), at the motion's fade. */
  private layout(x: number, y: number, alpha: number): void {
    const { border, padding } = FRIENDS_SHEET
    const left = x + border + padding
    const right = x + this.sheet.frame.width - border - padding
    const width = right - left
    let top = y + border + padding
    this.strap.setPosition(this.anchor.medalX, y + border).setAlpha(alpha)

    const topMiddle = top + Math.round(FRIENDS_SHEET.top / 2)
    this.back.setCentre(left + this.back.size / 2, topMiddle, alpha)
    this.title
      .setPosition(left + this.back.size + FRIENDS_SHEET.gap * 2, Math.round(topMiddle - this.title.height / 2))
      .setAlpha(alpha)
    top += FRIENDS_SHEET.top + FRIENDS_SHEET.topGap

    this.field?.moveTo(left + width / 2, top + Math.round(FRIENDS_SHEET.fieldHeight / 2), alpha)
    top += FRIENDS_SHEET.fieldHeight + FRIENDS_SHEET.askGap
    const askMiddle = top + Math.round(FRIENDS_SHEET.askHeight / 2)
    const askAlpha = friendsAreFull(this.book.list.friends.length) ? alpha * FRIENDS_SHEET.fullAlpha : alpha
    this.askButton.setPosition(Math.round(right - this.askButton.width / 2), askMiddle).setAlpha(askAlpha)
    this.askWord.setPosition(this.askButton.x, this.askButton.y).setAlpha(askAlpha)
    top += FRIENDS_SHEET.askHeight
    this.quota.place(left, top, alpha)
    top += FRIENDS_SHEET.quota

    this.window = { left, top, width, height: FRIENDS_SHEET.window }
    const windowFoot = top + FRIENDS_SHEET.window
    const shown = this.sheet.isOpen || alpha > 0
    let pinned: FriendLineView | undefined
    for (const line of this.lines.values()) {
      if (line.target > this.scroll) break
      if (line.line.kind === 'heading') pinned = line
    }
    const start = top + FRIENDS_SHEET.heading
    const height = FRIENDS_SHEET.window - FRIENDS_SHEET.heading
    const last = this.stops[this.stops.length - 1]!
    const thumbHeight = Math.max(FRIENDS_SHEET.heading, Math.round((height * height) / (height + last)))
    this.thumb
      .setVisible(shown && last > 0)
      .setAlpha(alpha)
      .setDisplaySize(LIST_THUMB.width, thumbHeight)
      .setPosition(right + padding / 2, start + Math.round(((height - thumbHeight) * this.scroll) / (last || 1)))
    for (const line of this.lines.values()) {
      const lineTop = line === pinned ? top : top + line.shownY - this.scroll
      const inWindow =
        line === pinned || (lineTop >= (pinned ? start : top) - 1 && lineTop + line.height <= windowFoot + 1)
      line.place(left, width, lineTop, alpha, inWindow, shown)
    }
  }
}
