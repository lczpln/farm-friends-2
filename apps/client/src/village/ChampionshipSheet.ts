import { cmWords, fishItemId, fishOf, type ChampionshipReply, type ChampionshipRow } from '@ff2/shared'
import Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import {
  CHAMPIONSHIP_ICON,
  CHAMPIONSHIP_LOOK,
  CHAMPIONSHIP_PAPERS,
  CHAMPIONSHIP_TEXT,
  championshipTimeLeft,
} from '../constants/championship'
import { LIST_THUMB } from '../constants/hud'
import { RANKING_ROW } from '../constants/rankingRow'
import { BAG_SHEET, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { BagSheet } from '../ui/bag/BagSheet'
import { DURATION_ICON } from '../ui/duration'
import { FriendPortraits } from '../ui/friends/FriendPortraits'
import { addIcon, iconFrame } from '../ui/icons'
import { prefersReducedMotion, pulseFeel } from '../ui/kit/feel'
import { RowScroll } from '../ui/kit/RowScroll'
import type { ListRows } from '../ui/menu/listRows'
import { addScreenText } from '../ui/paperSlice'
import { RankingRow } from '../ui/ranking/RankingRow'

const ROW_STEP = RANKING_ROW.height + RANKING_ROW.gap

/**
 * Ana's championship on paper (#930): the week's fish and how long is left, then the places, scrolled by whole rows when
 * the paper can't hold them, the reader's own under a thin line until the list reaches it. What the server sent does not change while it is open.
 */
export class ChampionshipSheet {
  private readonly sheet: BagSheet
  private readonly portraits: FriendPortraits
  private readonly fish: Phaser.GameObjects.Image
  private readonly clock: Phaser.GameObjects.Image
  private readonly name: Phaser.GameObjects.BitmapText
  private readonly wait: Phaser.GameObjects.BitmapText
  private readonly emptyText: Phaser.GameObjects.BitmapText
  private readonly pinLine: Phaser.GameObjects.Rectangle
  private rows: RankingRow[] = []
  /** The reader's own row at the foot, for when the list does not show it. */
  private pinned: RankingRow | undefined
  /** The reader's place in the list, -1 when it is not in it. */
  private ownIndex = -1
  /** The list's window: its top left is `listAt`'s. */
  private readonly window: ListRows = { visible: 1, height: ROW_STEP }
  private readonly track = { top: 0, height: 0 }
  private readonly listAt: Phaser.GameObjects.Container
  private readonly scroll: RowScroll
  private alpha = 1

  constructor(
    private readonly scene: Phaser.Scene,
    corner: () => { right: number; top: number },
    private readonly play: (id: string) => void,
    private readonly now: () => number,
  ) {
    this.sheet = new BagSheet(
      scene,
      corner,
      () => undefined,
      () => this.play(SOUND.close),
      () => this.clear(),
    )
    this.portraits = new FriendPortraits(scene)
    const depth = UI_DEPTH + RANKING_ROW.layer.ink
    const ink = (words = '') =>
      addScreenText(scene, LABEL_FONT_KEY, words)
        .setTintMode(Phaser.TintModes.FILL)
        .setTint(RANKING_ROW.ink)
        .setDepth(depth)
    this.fish = addIcon(scene, 0, 0, CHAMPIONSHIP_ICON).setScrollFactor(0).setDepth(depth)
    this.clock = addIcon(scene, 0, 0, DURATION_ICON).setScrollFactor(0).setDepth(depth)
    this.name = ink()
    this.wait = ink()
    this.emptyText = ink(CHAMPIONSHIP_TEXT.empty).setCenterAlign()
    const { colour, height } = CHAMPIONSHIP_LOOK.pinLine
    this.pinLine = scene.add.rectangle(0, 0, 1, height, colour).setOrigin(0, 0).setScrollFactor(0).setDepth(depth)
    const thumb = scene.add.rectangle(0, 0, LIST_THUMB.width, 1, LIST_THUMB.colour).setOrigin(0)
    this.listAt = scene.add.container(0, 0, [thumb]).setScrollFactor(0).setDepth(depth)
    this.scroll = new RowScroll(
      scene,
      this.window,
      this.width,
      () => (this.isSettled && this.listAt.visible ? this.listAt : undefined),
      thumb.setX(this.rowWidth + RANKING_ROW.ownBand.inset + CHAMPIONSHIP_LOOK.thumbGap),
      this.track,
      () => this.layoutRows(),
    )
    this.clear()
  }

  get isOpen(): boolean {
    return this.sheet.isOpen
  }

  get isSettled(): boolean {
    return this.sheet.isSettled
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.sheet.owns(gameObject)
  }

  open(reply: ChampionshipReply): void {
    const fish = fishOf(reply.fishId)!
    this.clear()
    this.play(SOUND.open)
    this.ownIndex = reply.rows.findIndex(({ own }) => own)
    const own = reply.pinned ?? reply.rows[this.ownIndex]
    const total = reply.rows.length + (reply.pinned ? 1 : 0)
    const paper = CHAMPIONSHIP_PAPERS.find(({ rows }) => rows >= total) ?? CHAMPIONSHIP_PAPERS.at(-1)!
    // The reader's own row takes the last place of the paper when the list does not open on it.
    const hidesOwn = !!own && (!!reply.pinned || this.ownIndex >= paper.rows)
    this.window.visible = paper.rows - (reply.pinned ? 1 : 0)
    this.track.height = this.window.visible * ROW_STEP - RANKING_ROW.gap
    this.sheet.show([{ iconId: CHAMPIONSHIP_ICON, title: CHAMPIONSHIP_TEXT.tab }], 0, paper.picture, {
      layout: (left, top, alpha) => this.layout(left, top, alpha),
      onTap: () => undefined,
    })
    this.sheet.setFooter(undefined)
    this.fish.setFrame(iconFrame(this.scene, fishItemId(fish))).setScale(CHAMPIONSHIP_LOOK.fish.scale)
    this.name.setText(fish.name)
    this.wait.setText(championshipTimeLeft(reply.endsAt - this.now()))
    this.rows = reply.rows.map((row) => this.makeRow(row))
    this.pinned = hidesOwn ? this.makeRow(own) : undefined
    this.listAt.setVisible(true)
    this.scroll.show(this.rows.length)
    this.emptyText.setVisible(this.rows.length === 0)
    for (const part of this.head) part.setVisible(true)
    const popped = [...this.rows.slice(0, paper.rows - (hidesOwn ? 1 : 0)), ...(this.pinned ? [this.pinned] : [])]
    popped.forEach((row, i) => row.pop(i))
    if (!prefersReducedMotion()) pulseFeel(this.scene, [this.fish], CHAMPIONSHIP_LOOK.fish.scale)
  }

  close(): void {
    this.sheet.hide()
  }

  private makeRow({ place, look, name, cm, own }: ChampionshipRow): RankingRow {
    return new RankingRow(
      this.scene,
      this.portraits,
      {
        place,
        badge: place === 1 ? CHAMPIONSHIP_ICON : undefined,
        look,
        name,
        detail: cmWords(cm),
        own,
        placeWidth: CHAMPIONSHIP_LOOK.placeWidth,
      },
      this.rowWidth,
    )
  }

  private get width(): number {
    return this.sheet.paperWidth - BAG_SHEET.padding * 2
  }

  private get rowWidth(): number {
    return this.width - CHAMPIONSHIP_LOOK.rowsShort
  }

  private get allRows(): RankingRow[] {
    return [...this.rows, ...(this.pinned ? [this.pinned] : [])]
  }

  private get head() {
    return [this.fish, this.clock, this.name, this.wait] as const
  }

  private layout(left: number, top: number, alpha: number): void {
    const { fish, lineGap, headTop, listTop, clockGap } = CHAMPIONSHIP_LOOK
    const middle = top + headTop + fish.size / 2
    this.fish.setPosition(left + fish.size / 2, middle)
    const textLeft = left + fish.size + fish.gap
    const block = this.name.height + lineGap + this.clock.displayHeight
    let y = Math.round(middle - block / 2)
    this.name.setPosition(textLeft, y)
    y += this.name.height + lineGap
    this.clock.setPosition(textLeft + this.clock.displayWidth / 2, y + this.clock.displayHeight / 2)
    this.wait.setPosition(
      textLeft + this.clock.displayWidth + clockGap,
      Math.round(y + (this.clock.displayHeight - this.wait.height) / 2),
    )
    for (const part of [...this.head, this.emptyText, this.pinLine]) part.setAlpha(alpha)
    const rowsTop = top + listTop
    this.emptyText.setPosition(
      Math.round(left + (this.width - this.emptyText.width) / 2),
      Math.round(rowsTop + RANKING_ROW.height),
    )
    this.alpha = alpha
    this.listAt.setPosition(left, rowsTop).setAlpha(alpha)
    this.layoutRows()
  }

  /** The rows of the window; the reader's own takes the place of the last one until the list comes down to it. */
  private layoutRows(): void {
    const { x: left, y: top } = this.listAt
    const { visible } = this.window
    const { start } = this.scroll
    const isBelow = !!this.pinned && (this.ownIndex < 0 || this.ownIndex >= start + visible)
    const shown = visible - (isBelow && this.ownIndex >= 0 ? 1 : 0)
    this.rows.forEach((row, i) =>
      row.place(left, top + (i - start) * ROW_STEP, this.alpha, i >= start && i < start + shown),
    )
    if (!this.pinned) return
    const { pinLine } = CHAMPIONSHIP_LOOK
    const lineTop = top + shown * ROW_STEP - RANKING_ROW.gap + pinLine.gap
    this.pinLine.setPosition(left, lineTop).setSize(this.rowWidth, pinLine.height).setVisible(isBelow)
    this.pinned.place(left, lineTop + pinLine.gap, this.alpha, isBelow)
  }

  private clear(): void {
    for (const row of this.allRows) row.destroy()
    this.rows = []
    this.pinned = undefined
    this.scroll.release()
    this.listAt.setVisible(false)
    for (const part of [...this.head, this.emptyText, this.pinLine]) part.setVisible(false)
  }
}
