import { CHARACTER_NAME_MAX_LENGTH, type FriendList } from '@ff2/shared'
import Phaser from 'phaser'
import { AccountError } from '../../account/AccountGateway'
import { SOUND } from '../../constants/audio'
import { BUTTON_FONT_KEY } from '../../constants/entry'
import { FRIENDS_SCENE, MENU_SCENE } from '../../constants/entryArt'
import { FRIENDS_ICON, FRIENDS_MOTION, FRIENDS_REFRESH_MS, FRIENDS_SHEET, FRIENDS_TEXT } from '../../constants/friends'
import { MENU, MENU_LAYER } from '../../constants/hud'
import { FEEL, UI_DEPTH } from '../../constants/ui'
import type { FriendBook } from '../../state/FriendBook'
import { pressFeel } from '../kit/feel'
import { FlyingIcons } from '../kit/FlyingIcons'
import { Sparks } from '../kit/Sparks'
import { Toast } from '../kit/Toast'
import { GIFT_TEXT } from '../../constants/gifts'
import { WoodButton } from '../kit/WoodButton'
import { WoodSheet } from '../kit/WoodSheet'
import { addScreenText } from '../paperSlice'
import { TextField } from '../TextField'
import { friendLines, maxScroll, personKey } from './friendLines'
import { FriendLineView } from './FriendLineView'
import { FriendPortraits } from './FriendPortraits'

/** Plays a sound by its id (GameAudio). */
type PlaySound = (id: string) => void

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
 * FRIENDS_REFRESH_MS while open) and Visitar, which takes the player to their farm.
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
  private drag: { startY: number; startScroll: number; moved: boolean } | undefined
  private busy = false
  /** A line moved, sprang or folded this frame: the sheet lays its lines out again before drawing. */
  private dirty = false
  private stopWatching: (() => void) | undefined
  /** Asks for the list again while the sheet is open, so who is online stays true. */
  private refresher: Phaser.Time.TimerEvent | undefined
  private readonly portraits: FriendPortraits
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
    /** Visitar on a friend's line: the scene takes the player to that farm. */
    private readonly onVisit: (farm: string) => void,
    /** Presentear on a friend's line (#195): the scene opens the Bolsa to pick the gift. */
    private readonly onGift: (name: string) => void,
    /** Whether a gift is left today: Presentear is faint when not (a tap still says why). */
    private readonly canGift: () => boolean,
  ) {
    this.portraits = new FriendPortraits(scene)
    this.sheet = new WoodSheet(scene, {
      layers: MENU_LAYER,
      frameKey: FRIENDS_SCENE.frame,
      paperKey: FRIENDS_SCENE.paper,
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
    this.sheet.paper.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (pointer: Phaser.Input.Pointer) =>
      this.startDrag(pointer),
    )
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.relayoutIfMoved, this)
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onDrag, this)
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.endDrag, this)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stopWatching?.()
      this.refresher?.remove()
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.relayoutIfMoved, this)
      scene.input.off(Phaser.Input.Events.POINTER_MOVE, this.onDrag, this)
      scene.input.off(Phaser.Input.Events.POINTER_UP, this.endDrag, this)
    })
    this.setContentVisible(false)
  }

  get isOpen(): boolean {
    return this.sheet.isOpen
  }

  get isSettled(): boolean {
    return this.sheet.isSettled
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (
      this.sheet.owns(gameObject) ||
      this.back.owns(gameObject) ||
      gameObject === this.askButton ||
      [...this.lines.values()].some((line) => line.owns(gameObject))
    )
  }

  /** Slides in from the right in the menu's place, and asks the server for the list again. */
  open(anchor: FriendsSheetAnchor): void {
    this.anchor = anchor
    this.scroll = 0
    this.showList(this.book.list, false)
    this.popLinesIn()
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
    this.play(SOUND.open)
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

  /** Scripted checks: the field, and the middle of a person's accept or refuse button. */
  get nameField(): TextField | undefined {
    return this.field
  }

  buttonOf(name: string, which: 'accept' | 'refuse' | 'visit' | 'gift'): { x: number; y: number } | null {
    const line = this.lines.get(personKey(name))
    if (!line || !this.isSettled) return null
    if (which === 'visit') return line.visitCentre()
    if (which === 'gift') return line.giftCentre()
    return which === 'accept' ? line.acceptCentre() : line.refuseCentre()
  }

  /** Visitar: the sheet closes and the scene takes the player to the friend's farm. */
  private visit(farm: string): void {
    if (!this.sheet.isOpen) return
    this.play(SOUND.confirm)
    this.sheet.hide()
    this.onVisit(farm)
  }

  /** Presentear: the sheet closes and the scene opens the Bolsa for the friend's gift. */
  private gift(name: string): void {
    if (!this.sheet.isOpen) return
    if (!this.canGift()) return this.refused(GIFT_TEXT.noneLeft)
    this.play(SOUND.tap)
    this.sheet.hide()
    this.onClosed()
    this.onGift(name)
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
            visit: (farm) => this.visit(farm),
            gift: (name) => this.gift(name),
            canGift: () => this.canGift(),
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
    this.scroll = Math.min(this.scroll, maxScroll(y, FRIENDS_SHEET.window))
    if (this.sheet.isOpen) this.sheet.layout()
  }

  private cleared(): void {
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
  }

  private relayoutIfMoved(): void {
    if (!this.dirty) return
    this.dirty = false
    if (this.sheet.isOpen) this.sheet.layout()
  }

  private startDrag(pointer: Phaser.Input.Pointer): void {
    const w = this.window
    const inList =
      pointer.x >= w.left && pointer.x <= w.left + w.width && pointer.y >= w.top && pointer.y <= w.top + w.height
    if (inList) this.drag = { startY: pointer.y, startScroll: this.scroll, moved: false }
  }

  private onDrag(pointer: Phaser.Input.Pointer): void {
    if (!this.drag || !pointer.isDown) return
    const dy = pointer.y - this.drag.startY
    if (!this.drag.moved && Math.abs(dy) < FRIENDS_MOTION.dragSlop) return
    this.drag.moved = true
    const contentHeight = [...this.lines.values()].reduce((sum, line) => sum + line.height, 0)
    this.scroll = Phaser.Math.Clamp(this.drag.startScroll - dy, 0, maxScroll(contentHeight, FRIENDS_SHEET.window))
    this.sheet.layout()
  }

  private endDrag(): void {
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
    this.askButton.setPosition(Math.round(right - this.askButton.width / 2), askMiddle).setAlpha(alpha)
    this.askWord.setPosition(this.askButton.x, this.askButton.y).setAlpha(alpha)
    top += FRIENDS_SHEET.askHeight + FRIENDS_SHEET.listGap

    this.window = { left, top, width, height: FRIENDS_SHEET.window }
    const shown = this.sheet.isOpen || alpha > 0
    for (const line of this.lines.values()) {
      const lineTop = top + line.shownY - this.scroll
      const inWindow = lineTop >= top - 1 && lineTop + line.height <= top + FRIENDS_SHEET.window + 1
      line.place(left, width, lineTop, alpha, inWindow, shown)
    }
  }
}

/** The words for a refusal the server (or the network) gave. */
function refusalText(error: unknown): string {
  if (!(error instanceof AccountError)) return FRIENDS_TEXT.offline
  const code = error.code
  return code in FRIENDS_TEXT.refusal
    ? FRIENDS_TEXT.refusal[code as keyof typeof FRIENDS_TEXT.refusal]
    : FRIENDS_TEXT.offline
}
