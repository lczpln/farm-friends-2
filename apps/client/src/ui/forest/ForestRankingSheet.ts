import type { ForestRankingReply, ForestRankingRow, ForestRankingTab } from '@ff2/shared'
import Phaser from 'phaser'
import { SOUND } from '../../constants/audio'
import { FRIEND_PORTRAIT } from '../../constants/friends'
import {
  FOREST_RANKING_FEEL,
  FOREST_RANKING_LAYER,
  FOREST_RANKING_LOOK,
  FOREST_RANKING_PICTURES,
  FOREST_RANKING_TABS,
  FOREST_RANKING_TEXT,
} from '../../constants/forestRanking'
import { BAG_SHEET, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { SKETCH } from '../../constants/rainSketch'
import { BagSheet } from '../bag/BagSheet'
import { fitText } from '../friends/friendLines'
import { FriendPortraits } from '../friends/FriendPortraits'
import { ensureRingedDisc } from '../headPortrait'
import { addIcon, iconFrame } from '../icons'
import { prefersReducedMotion, pulseFeel } from '../kit/feel'
import { addScreenText } from '../paperSlice'
import { forestBarOf } from './forestBar'
import { RainSketch } from './RainSketch'
import { nearSketch, openingSketch } from './sketchSteps'

type PlaySound = (id: string) => void

type RowObject = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Transform &
  Phaser.GameObjects.Components.AlphaSingle &
  Phaser.GameObjects.Components.Visible

/** A part of a row, placed from the row's top left; `ready` false keeps it hidden (a head still being painted). */
interface RowPart {
  object: RowObject
  dx: number
  dy: number
  ready?: () => boolean
}

/** One row as drawn: its parts placed relative to the row's top left, and its pop-in motion. */
interface RowView {
  parts: RowPart[]
  band?: Phaser.GameObjects.Rectangle
  /** 0 hidden to 1 in place. */
  shown: number
  y: number
}

/**
 * The forest sign's sheet (#321): the Bolsa's wood sheet with two folder tabs, Plantaram and Cortaram. On the paper
 * how the forest stands ("Morro de todos: 148 de 200 árvores" over a leafy bar in segments of 20, green above half and
 * dry brown below), then the players by trees, most first: place, head, name over farm, count. The reader's own row
 * is on warmer paper and swells once; when they are below the shown rows it is pinned at the paper's foot under a thin
 * line. The rows the server sent do not change while the sheet is open.
 */
export class ForestRankingSheet {
  private readonly sheet: BagSheet
  private readonly portraits: FriendPortraits
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly emptyText: Phaser.GameObjects.BitmapText
  private readonly bar: Phaser.GameObjects.Graphics
  private readonly scrollBar: Phaser.GameObjects.Graphics
  private readonly pinLine: Phaser.GameObjects.Rectangle
  private readonly drop: Phaser.GameObjects.Image
  private sketch?: RainSketch
  private touchingDrop = false
  private reply: ForestRankingReply | undefined
  private tab = 0
  private rows: RowView[] = []
  private pinned: RowView | undefined
  /** The bar's fill as it rolls in (segments). */
  private barFill = 0
  private alpha = 1
  private origin = { x: 0, y: 0 }
  /** The first row shown: the list scrolls by whole rows with a drag. */
  private first = 0
  private drag: { y: number; first: number } | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    /** Where the sheet rises from (the Bolsa button's corner, like the Bolsa). */
    corner: () => { right: number; top: number },
    private readonly play: PlaySound,
    private readonly story: { unlocked: () => boolean; seen: () => boolean; finish: () => void },
  ) {
    this.sheet = new BagSheet(
      scene,
      corner,
      (index) => this.showTab(index),
      () => this.play(SOUND.close),
      () => this.clear(),
    )
    this.portraits = new FriendPortraits(scene)
    const { backdropKey, radius, ring, colours } = FRIEND_PORTRAIT
    ensureRingedDisc(scene, backdropKey, radius + ring, ring, { ring: colours.ring, fill: colours.backdrop })
    const ink = (text: Phaser.GameObjects.BitmapText) =>
      text.setTintMode(Phaser.TintModes.FILL).setTint(FOREST_RANKING_LOOK.ink).setDepth(this.depth('ink'))
    this.title = ink(addScreenText(scene, LABEL_FONT_KEY))
    this.drop = addIcon(scene, 0, 0, SKETCH.icons.night).setScrollFactor(0).setDepth(this.depth('ink'))
    this.emptyText = ink(addScreenText(scene, LABEL_FONT_KEY)).setCenterAlign()
    this.bar = scene.add.graphics().setScrollFactor(0).setDepth(this.depth('bar'))
    this.scrollBar = scene.add.graphics().setScrollFactor(0).setDepth(this.depth('bar'))
    const { pinLine } = FOREST_RANKING_LOOK
    this.pinLine = scene.add
      .rectangle(0, 0, 1, pinLine.height, pinLine.colour)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(this.depth('bar'))
    this.setExtrasVisible(false)
    scene.input.on(Phaser.Input.Events.POINTER_WHEEL, this.wheel, this)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      scene.input.off(Phaser.Input.Events.POINTER_WHEEL, this.wheel, this),
    )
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

  tabCentre(index: number): { x: number; y: number } | null {
    return this.sheet.tabCentre(index)
  }

  /** The names in the open tab, top first (scripted checks read them). */
  get shownNames(): string[] {
    const tab = this.openTab
    return tab ? [...tab.rows, ...(tab.pinned ? [tab.pinned] : [])].map((row) => row.name) : []
  }

  get openTabIndex(): number {
    return this.tab
  }

  /** Opens on Plantaram with the server's answer. */
  open(reply: ForestRankingReply): void {
    this.reply = reply
    this.play(SOUND.open)
    this.showTab(0)
  }

  close(): void {
    this.sheet.hide()
  }

  private get openTab(): ForestRankingTab | undefined {
    const tally = FOREST_RANKING_TABS[this.tab]?.tally
    return this.reply && tally ? this.reply[tally] : undefined
  }

  private showTab(index: number): void {
    if (!this.reply) return
    this.sketch?.destroy()
    this.sketch = undefined
    this.drag = undefined
    this.touchingDrop = false
    const switching = this.sheet.isOpen && index !== this.tab
    if (switching) this.play(SOUND.tap)
    this.tab = index
    this.first = 0
    this.clearRows()
    const unlocked = this.story.unlocked()
    this.drop
      .setFrame(iconFrame(this.scene, unlocked ? SKETCH.icons.drop : SKETCH.icons.night))
      .setScale(unlocked ? 2 : 1)
      .setFlipY(unlocked)
    const opening = this.sheet.show(FOREST_RANKING_TABS, index, FOREST_RANKING_PICTURES, {
      layout: (left, top, alpha) => this.layout(left, top, alpha),
      onTap: (x, y) => {
        this.drag = undefined
        if (this.touchingDrop && nearSketch({ x, y }, SKETCH.mark, SKETCH.markRadius)) this.turnPaper()
        this.touchingDrop = false
      },
      onPointerDown: (x, y) => {
        this.touchingDrop = unlocked && this.isSettled && nearSketch({ x, y }, SKETCH.mark, SKETCH.markRadius)
        if (!this.touchingDrop) this.drag = { y, first: this.first }
      },
      onPointerMove: (_x, y) => this.dragTo(y),
      onPointerCancel: () => {
        this.drag = undefined
        this.touchingDrop = false
      },
    })
    this.sheet.setFooter(undefined)
    const tab = this.openTab!
    const untouched = this.reply.planted.rows.length === 0 && this.reply.felled.rows.length === 0
    this.title.setText(FOREST_RANKING_TEXT.standing(this.reply.standing))
    const { empty, emptyTab } = FOREST_RANKING_TEXT
    this.emptyText.setText(untouched ? empty : emptyTab[FOREST_RANKING_TABS[index]!.tally])
    this.emptyText.setVisible(tab.rows.length === 0)
    this.rows = tab.rows.map((row) => this.makeRow(row))
    this.pinned = tab.pinned ? this.makeRow(tab.pinned) : undefined
    this.setExtrasVisible(true)
    if (opening && unlocked && !prefersReducedMotion()) {
      this.scene.tweens.add({
        targets: this.drop,
        originY: 0.6,
        duration: SKETCH.hoverMs,
        ease: 'Sine.easeInOut',
        yoyo: true,
        repeat: 2,
        onUpdate: () => this.drop.updateDisplayOrigin(),
      })
    }
    this.pinLine.setVisible(!!this.pinned)
    const bar = forestBarOf(this.reply.standing)
    if (opening) this.rollBar(bar.filled)
    else this.barFill = bar.filled
    this.popRows()
    this.layout(this.origin.x, this.origin.y, this.alpha)
  }

  /** Both tabs still lead back to their unchanged copy of the ranking. */
  private turnPaper(): void {
    if (!this.reply || !this.isSettled || !this.story.unlocked()) return
    this.clear()
    this.tab = FOREST_RANKING_TABS.length
    this.play(SOUND.quill)
    this.sketch = new RainSketch(
      this.scene,
      openingSketch(this.story.seen(), this.reply.planted),
      this.play,
      this.story.finish,
    )
    this.sheet.show([...FOREST_RANKING_TABS, SKETCH.tab], this.tab, FOREST_RANKING_PICTURES, this.sketch)
  }

  private rollBar(to: number): void {
    this.scene.tweens.killTweensOf(this)
    if (prefersReducedMotion()) {
      this.barFill = to
      return
    }
    this.barFill = 0
    this.scene.tweens.add({
      targets: this,
      barFill: to,
      delay: FOREST_RANKING_FEEL.barFillDelayMs,
      duration: FOREST_RANKING_FEEL.barFillMs,
      ease: 'Quad.easeOut',
      onUpdate: () => this.drawBar(),
    })
  }

  /** Rows pop in one after another; the reader's own row swells once after. */
  private popRows(): void {
    const all = [...this.rows, ...(this.pinned ? [this.pinned] : [])]
    const { rowStaggerMs, rowPopMs, ownPulseDelayMs } = FOREST_RANKING_FEEL
    all.forEach((row, i) => {
      if (prefersReducedMotion()) {
        row.shown = 1
        return
      }
      row.shown = 0
      this.scene.tweens.add({
        targets: row,
        shown: 1,
        delay: i * rowStaggerMs,
        duration: rowPopMs,
        ease: 'Back.easeOut',
        onUpdate: () => this.layoutRows(),
      })
    })
    const own = all.find((row) => row.band)
    if (own?.band && !prefersReducedMotion())
      this.scene.time.delayedCall(all.indexOf(own) * rowStaggerMs + ownPulseDelayMs, () => {
        if (own.band?.visible) pulseFeel(this.scene, [own.band])
      })
  }

  private makeRow(row: ForestRankingRow): RowView {
    const { rowHeight, lineGap, placeWidth, cellGap, ownBand, farmInk } = FOREST_RANKING_LOOK
    const width = this.listWidth
    const middle = rowHeight / 2
    const view: RowView = { parts: [], shown: 1, y: 0 }
    const add = (object: RowObject, dx: number, dy: number, ready?: () => boolean) =>
      view.parts.push({ object, dx, dy, ready })
    if (row.own) {
      view.band = this.scene.add
        .rectangle(0, 0, width + ownBand.inset * 2, rowHeight, ownBand.colour, ownBand.alpha)
        .setStrokeStyle(ownBand.edge.width, ownBand.edge.colour)
        .setScrollFactor(0)
        .setDepth(this.depth('band'))
      add(view.band, width / 2, middle)
    }
    const place = this.ink(addScreenText(this.scene, LABEL_FONT_KEY, FOREST_RANKING_TEXT.place(row.place)))
    add(place, Math.round(placeWidth / 2 - place.width / 2), Math.round(middle - place.height / 2))
    const disc = FRIEND_PORTRAIT.radius + FRIEND_PORTRAIT.ring
    const headX = placeWidth + cellGap + disc
    const backdrop = this.scene.add
      .image(0, 0, FRIEND_PORTRAIT.backdropKey)
      .setScrollFactor(0)
      .setDepth(this.depth('ink'))
    add(backdrop, headX, middle)
    const head = this.scene.add.image(0, 0, FRIEND_PORTRAIT.backdropKey).setScrollFactor(0).setDepth(this.depth('ink'))
    let painted = false
    add(head, headX, middle, () => painted)
    void this.portraits.portraitOf(row.look).then((key) => {
      if (!key || !head.active) return
      head.setTexture(key)
      painted = true
      this.layoutRows()
    })
    const count = this.ink(addScreenText(this.scene, LABEL_FONT_KEY, String(row.count)))
    const textLeft = headX + disc + cellGap
    const room = width - count.width - cellGap - textLeft
    const name = this.ink(this.fitted(addScreenText(this.scene, LABEL_FONT_KEY, row.name), room))
    const farm = this.fitted(addScreenText(this.scene, LABEL_FONT_KEY, row.farm), width - textLeft)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(farmInk)
      .setDepth(this.depth('ink'))
    const block = name.height + lineGap + farm.height
    // The count stands on the name's line, so the farm has the whole width under both (critic).
    add(name, textLeft, Math.round(middle - block / 2))
    add(count, width - count.width, Math.round(middle - block / 2))
    add(farm, textLeft, Math.round(middle - block / 2 + name.height + lineGap))
    return view
  }

  /** A long text loses letters until it fits. */
  private fitted(text: Phaser.GameObjects.BitmapText, room: number): Phaser.GameObjects.BitmapText {
    return text.setText(fitText(text.text, room, (words) => text.setText(words).width))
  }

  private ink(text: Phaser.GameObjects.BitmapText): Phaser.GameObjects.BitmapText {
    return text.setTintMode(Phaser.TintModes.FILL).setTint(FOREST_RANKING_LOOK.ink).setDepth(this.depth('ink'))
  }

  private get listWidth(): number {
    return this.sheet.paperWidth - BAG_SHEET.padding * 2
  }

  /** Rows the list's window holds between the bar and the paper's foot (less the pinned row). */
  private get visibleRows(): number {
    const { rowHeight, rowGap, pinLine } = FOREST_RANKING_LOOK
    const pinned = this.pinned ? rowHeight + pinLine.gap * 2 : 0
    const room = this.sheet.paperHeight - BAG_SHEET.padding * 2 - this.listTop - pinned
    return Math.max(1, Math.floor((room + rowGap) / (rowHeight + rowGap)))
  }

  /** The list's top below the paper's grid origin. */
  private get listTop(): number {
    const { headerGap, barHeight, listGap } = FOREST_RANKING_LOOK
    return this.title.height + headerGap + barHeight + listGap
  }

  private dragTo(y: number): void {
    if (!this.drag) return
    const step = FOREST_RANKING_LOOK.rowHeight + FOREST_RANKING_LOOK.rowGap
    this.scrollTo(this.drag.first + Math.round((this.drag.y - y) / step))
  }

  private wheel(_pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number): void {
    if (this.isSettled) this.scrollTo(this.first + Math.sign(dy))
  }

  private scrollTo(row: number): void {
    const first = Phaser.Math.Clamp(row, 0, Math.max(0, this.rows.length - this.visibleRows))
    if (first === this.first) return
    this.first = first
    this.layoutRows()
  }

  private layout(left: number, top: number, alpha: number): void {
    this.origin = { x: left, y: top }
    this.alpha = alpha
    this.title.setPosition(left, top).setAlpha(alpha)
    this.drop.setPosition(left + SKETCH.mark.x, top + SKETCH.mark.y).setAlpha(alpha)
    this.emptyText
      .setPosition(
        Math.round(left + this.listWidth / 2 - this.emptyText.width / 2),
        Math.round(top + this.listTop + FOREST_RANKING_LOOK.rowHeight),
      )
      .setAlpha(alpha)
    this.drawBar()
    this.layoutRows()
  }

  private drawBar(): void {
    const { barHeight, segmentGap, headerGap, bar: colours } = FOREST_RANKING_LOOK
    const reply = this.reply
    this.bar.clear()
    if (!reply) return
    const { segments, dry } = forestBarOf(reply.standing)
    const x0 = this.origin.x
    const y0 = this.origin.y + this.title.height + headerGap
    const width = (this.listWidth - segmentGap * (segments - 1)) / segments
    this.bar.setAlpha(this.alpha)
    for (let i = 0; i < segments; i++) {
      const x = Math.round(x0 + i * (width + segmentGap))
      const w = Math.round(x0 + i * (width + segmentGap) + width) - x
      this.bar.fillStyle(colours.edge, 1).fillRect(x, y0, w, barHeight)
      this.bar.fillStyle(colours.empty, 1).fillRect(x + 1, y0 + 1, w - 2, barHeight - 2)
      const share = Phaser.Math.Clamp(this.barFill - i, 0, 1)
      if (share > 0)
        this.bar
          .fillStyle(dry ? colours.dry : colours.green, 1)
          .fillRect(x + 1, y0 + 1, Math.round((w - 2) * share), barHeight - 2)
    }
  }

  private layoutRows(): void {
    const { rowHeight, rowGap, pinLine, rowRise } = { ...FOREST_RANKING_LOOK, ...FOREST_RANKING_FEEL }
    const left = this.origin.x
    const listTop = this.origin.y + this.listTop
    const shownRows = this.visibleRows
    this.rows.forEach((row, i) => {
      const slot = i - this.first
      const inWindow = slot >= 0 && slot < shownRows
      this.placeRow(row, left, listTop + slot * (rowHeight + rowGap), inWindow, rowRise)
    })
    this.drawScroll(left + this.listWidth, listTop, shownRows)
    if (!this.pinned) return
    const paperFoot = this.origin.y + this.sheet.paperHeight - BAG_SHEET.padding * 2
    const pinTop = paperFoot - rowHeight
    this.pinLine
      .setPosition(left, pinTop - pinLine.gap)
      .setSize(this.listWidth, pinLine.height)
      .setAlpha(this.alpha)
    this.placeRow(this.pinned, left, pinTop, true, rowRise)
  }

  /** Where the window stands in a list longer than it, in the paper's right margin. */
  private drawScroll(listRight: number, top: number, shownRows: number): void {
    const { rowHeight, rowGap, scroll } = FOREST_RANKING_LOOK
    this.scrollBar.clear()
    if (this.rows.length <= shownRows) return
    const height = shownRows * (rowHeight + rowGap) - rowGap
    const x = Math.round(listRight + scroll.gap)
    const share = height / this.rows.length
    this.scrollBar
      .setAlpha(this.alpha)
      .fillStyle(scroll.track, 1)
      .fillRect(x, top, scroll.width, height)
      .fillStyle(scroll.thumb, 1)
      .fillRect(x, Math.round(top + this.first * share), scroll.width, Math.round(shownRows * share))
  }

  private placeRow(row: RowView, left: number, top: number, visible: boolean, rise: number): void {
    const lift = Math.round((1 - row.shown) * rise)
    for (const { object, dx, dy, ready } of row.parts)
      object
        .setVisible(visible && (ready?.() ?? true))
        .setPosition(Math.round(left + dx), Math.round(top + dy + lift))
        .setAlpha(this.alpha * row.shown)
  }

  private clearRows(): void {
    for (const row of [...this.rows, ...(this.pinned ? [this.pinned] : [])])
      for (const { object } of row.parts) object.destroy()
    this.rows = []
    this.pinned = undefined
  }

  private clear(): void {
    this.scene.tweens.killTweensOf([this, this.drop])
    this.drop.setOrigin(0.5)
    this.sketch?.destroy()
    this.sketch = undefined
    this.clearRows()
    this.setExtrasVisible(false)
    this.bar.clear()
    this.scrollBar.clear()
  }

  private setExtrasVisible(visible: boolean): void {
    this.title.setVisible(visible)
    this.drop.setVisible(visible)
    this.emptyText.setVisible(visible && this.openTab?.rows.length === 0)
    this.bar.setVisible(visible)
    this.pinLine.setVisible(visible && !!this.pinned)
  }

  private depth(layer: keyof typeof FOREST_RANKING_LAYER): number {
    return UI_DEPTH + FOREST_RANKING_LAYER[layer]
  }
}
