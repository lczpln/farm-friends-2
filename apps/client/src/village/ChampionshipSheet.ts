import { cmWords, fishItemId, fishOf, type ChampionshipReply, type ChampionshipRow } from '@ff2/shared'
import Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import {
  CHAMPIONSHIP_ICON,
  CHAMPIONSHIP_LOOK,
  CHAMPIONSHIP_PICTURES,
  CHAMPIONSHIP_TEXT,
  championshipTimeLeft,
} from '../constants/championship'
import { RANKING_ROW } from '../constants/rankingRow'
import { BAG_SHEET, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { BagSheet } from '../ui/bag/BagSheet'
import { DURATION_ICON } from '../ui/duration'
import { FriendPortraits } from '../ui/friends/FriendPortraits'
import { addIcon, iconFrame } from '../ui/icons'
import { prefersReducedMotion, pulseFeel } from '../ui/kit/feel'
import { addScreenText } from '../ui/paperSlice'
import { RankingRow } from '../ui/ranking/RankingRow'

/**
 * Ana's championship on paper (#930): the week's fish and how long is left, then who is first, the reader's own
 * biggest under a thin line when it is not among them. What the server sent does not change while it is open.
 */
export class ChampionshipSheet {
  private readonly sheet: BagSheet
  private readonly portraits: FriendPortraits
  private readonly fish: Phaser.GameObjects.Image
  private readonly clock: Phaser.GameObjects.Image
  private readonly name: Phaser.GameObjects.BitmapText
  private readonly ends: Phaser.GameObjects.BitmapText
  private readonly wait: Phaser.GameObjects.BitmapText
  private readonly emptyText: Phaser.GameObjects.BitmapText
  private readonly pinLine: Phaser.GameObjects.Rectangle
  private rows: RankingRow[] = []
  private pinned: RankingRow | undefined

  constructor(
    scene: Phaser.Scene,
    corner: () => { right: number; top: number },
    private readonly play: (id: string) => void,
    private readonly now: () => number,
  ) {
    this.scene = scene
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
    this.ends = ink(CHAMPIONSHIP_TEXT.ends)
    this.wait = ink()
    this.emptyText = ink(CHAMPIONSHIP_TEXT.empty).setCenterAlign()
    const { colour, height } = CHAMPIONSHIP_LOOK.pinLine
    this.pinLine = scene.add.rectangle(0, 0, 1, height, colour).setOrigin(0, 0).setScrollFactor(0).setDepth(depth)
    this.clear()
  }

  private readonly scene: Phaser.Scene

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
    const { short, tall } = CHAMPIONSHIP_PICTURES
    this.sheet.show([{ iconId: CHAMPIONSHIP_ICON, title: CHAMPIONSHIP_TEXT.tab }], 0, reply.pinned ? tall : short, {
      layout: (left, top, alpha) => this.layout(left, top, alpha),
      onTap: () => undefined,
    })
    this.sheet.setFooter(undefined)
    this.fish.setFrame(iconFrame(this.scene, fishItemId(fish))).setScale(CHAMPIONSHIP_LOOK.fish.scale)
    this.name.setText(fish.name)
    this.wait.setText(championshipTimeLeft(reply.endsAt - this.now()))
    this.rows = reply.rows.map((row) => this.makeRow(row))
    this.pinned = reply.pinned ? this.makeRow(reply.pinned) : undefined
    this.pinLine.setVisible(!!this.pinned)
    this.emptyText.setVisible(this.rows.length === 0)
    for (const part of this.head) part.setVisible(true)
    this.allRows.forEach((row, i) => row.pop(i))
    if (!prefersReducedMotion()) pulseFeel(this.scene, [this.fish])
  }

  close(): void {
    this.sheet.hide()
  }

  private makeRow({ place, look, name, cm, own }: ChampionshipRow): RankingRow {
    return new RankingRow(this.scene, this.portraits, { place, look, name, amount: cmWords(cm), own }, this.width)
  }

  private get width(): number {
    return this.sheet.paperWidth - BAG_SHEET.padding * 2
  }

  private get allRows(): RankingRow[] {
    return [...this.rows, ...(this.pinned ? [this.pinned] : [])]
  }

  private get head() {
    return [this.fish, this.clock, this.name, this.ends, this.wait] as const
  }

  private layout(left: number, top: number, alpha: number): void {
    const { fish, lineGap, listTop, clockGap, pinLine } = CHAMPIONSHIP_LOOK
    const middle = top + fish.size / 2
    this.fish.setPosition(left + fish.size / 2, middle)
    const textLeft = left + fish.size + fish.gap
    const block = this.name.height + lineGap + this.ends.height + lineGap + this.clock.displayHeight
    let y = Math.round(middle - block / 2)
    this.name.setPosition(textLeft, y)
    y += this.name.height + lineGap
    this.ends.setPosition(textLeft, y)
    y += this.ends.height + lineGap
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
    const step = RANKING_ROW.height + RANKING_ROW.gap
    this.rows.forEach((row, i) => row.place(left, rowsTop + i * step, alpha))
    if (!this.pinned) return
    const lineTop = rowsTop + this.rows.length * step - RANKING_ROW.gap + pinLine.gap
    this.pinLine.setPosition(left, lineTop).setSize(this.width, pinLine.height)
    this.pinned.place(left, lineTop + pinLine.gap, alpha)
  }

  private clear(): void {
    for (const row of this.allRows) row.destroy()
    this.rows = []
    this.pinned = undefined
    for (const part of [...this.head, this.emptyText, this.pinLine]) part.setVisible(false)
  }
}
