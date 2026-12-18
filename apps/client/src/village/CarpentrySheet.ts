import type { EpochMs, PlayerDoc, RepairId } from '@ff2/shared'
import Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import {
  CARPENTRY_LOOK,
  CARPENTRY_TAB_ICON,
  CARPENTRY_TEXT,
  REPAIR_ICON,
  REPAIR_NAME,
  REPAIR_UNLOCK_WORDS,
} from '../constants/carpentry'
import { ICONS_KEY, NAME_FONT_KEY, RECEIPT_FONT_KEY } from '../constants/entry'
import { CARPENTRY_SCENE, CARPENTRY_SHEET_ART } from '../constants/entryArt'
import { BAG_LAYER, BAG_SHEET, COIN_ICON, LABEL_FONT_KEY, PAPER_LABEL, UI_DEPTH } from '../constants/ui'
import { BagSheet } from '../ui/bag/BagSheet'
import { receiptDigits, type FooterContent, type ReceiptPart } from '../ui/bag/footerDeal'
import { formatReis } from '../ui/formatReis'
import { iconFrame } from '../ui/icons'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { PlankButton } from '../ui/kit/PlankButton'
import { drawPaperBar } from '../ui/kit/paperBar'
import { addScreenText } from '../ui/paperSlice'
import { centreInkOn } from '../ui/textInk'
import {
  CARPENTRY_ROW,
  carpentryRows,
  jobShare,
  readyAtIfOrdered,
  readyWhen,
  timeLeft,
  type CarpentryRow,
} from './carpentryRows'

/** A cost on a row: its icon and its digits. */
export type CostKind = 'reis' | 'wood' | 'stone' | 'bars'
const COST_ICON: Readonly<Record<CostKind, string>> = {
  reis: COIN_ICON,
  wood: 'lenha',
  stone: 'pedra',
  bars: 'barra-cobre',
}
const COST_KINDS: readonly CostKind[] = ['reis', 'wood', 'stone', 'bars']

interface CostView {
  icon: Phaser.GameObjects.Image
  digits: Phaser.GameObjects.BitmapText
}

/** One row's objects: drawn from a pool, one per repair. */
interface RowView {
  wash: Phaser.GameObjects.Rectangle
  rule: Phaser.GameObjects.Rectangle
  icon: Phaser.GameObjects.Image
  name: Phaser.GameObjects.BitmapText
  costs: Record<CostKind, CostView>
  hours: Phaser.GameObjects.BitmapText
  hourMark: Phaser.GameObjects.BitmapText
  plank: PlankButton
  state: Phaser.GameObjects.BitmapText
  /** The padlock before a locked row's Nível. */
  lock: Phaser.GameObjects.Image
  /** A running job's time left on its bar: hours, H, minutes (or minutes, MIN). */
  left: [Phaser.GameObjects.BitmapText, Phaser.GameObjects.BitmapText, Phaser.GameObjects.BitmapText]
  check: Phaser.GameObjects.Image
  bar: Phaser.GameObjects.Graphics
}

const ICON_SIZE = PAPER_LABEL.iconSize
const ROW_HEIGHT = CARPENTRY_SHEET_ART.row * 2

/** The words of a finishing time (the receipt's word font has capitals only, so the hour is digits + "H"). */
function readyReceipt(now: EpochMs, readyAt: EpochMs): ReceiptPart[] {
  const { days, hour, minute } = readyWhen(now, readyAt)
  const { ready, hourMark } = CARPENTRY_TEXT
  const day = days <= 0 ? ready.today : days === 1 ? ready.tomorrow : ready.inDays(days)
  const parts: ReceiptPart[] = [
    { kind: 'word', text: day },
    { kind: 'digits', text: String(hour) },
    { kind: 'word', text: hourMark },
  ]
  if (minute > 0) parts.push({ kind: 'digits', text: String(minute).padStart(2, '0') })
  return parts
}

/** A running job's working time left as receipt texts: "1 H 20", or "45 MIN" under an hour. */
function timeLeftParts(now: EpochMs, readyAt: EpochMs): [string, string, string] {
  const { hours, minutes } = timeLeft(now, readyAt)
  if (hours === 0) return [String(minutes), CARPENTRY_TEXT.minuteMark, '']
  return [String(hours), CARPENTRY_TEXT.hourMark, minutes > 0 ? String(minutes).padStart(2, '0') : '']
}

/** What a row's level costs, by kind. */
function costAmounts(row: CarpentryRow): Record<CostKind, number> {
  return { reis: row.cost.reis, wood: row.cost.wood, stone: row.cost.stone, bars: row.cost.copperBars ?? 0 }
}

/** A row's footer: the repair and what it opens, then when Tio would finish (or why not) and its réis. */
export function carpentryFooter(row: CarpentryRow, now: EpochMs): FooterContent {
  const name = CARPENTRY_TEXT.footerName(REPAIR_NAME[row.repair], REPAIR_UNLOCK_WORDS[row.cost.unlocks])
  const word = (text: string): ReceiptPart[] => [{ kind: 'word', text }]
  switch (row.state) {
    case CARPENTRY_ROW.done:
      return { name, receipt: word(CARPENTRY_TEXT.doneNote) }
    case CARPENTRY_ROW.soon:
      return { name, receipt: word(CARPENTRY_TEXT.soonNote) }
    case CARPENTRY_ROW.running:
      return { name, receipt: readyReceipt(now, row.job!.readyAt) }
    case CARPENTRY_ROW.level:
      return {
        name,
        receipt: [{ kind: 'word', text: CARPENTRY_TEXT.levelNote }, receiptDigits(row.cost.nivel)],
        amount: row.cost.reis,
      }
    case CARPENTRY_ROW.busy:
      return { name, receipt: word(CARPENTRY_TEXT.busyNote), amount: row.cost.reis }
    case CARPENTRY_ROW.orderable:
      return { name, receipt: readyReceipt(now, readyAtIfOrdered(row, now)), amount: row.cost.reis }
  }
}

/**
 * Tio Cedinho's carpentry sheet (#273): the Bolsa's wood sheet with one tab, Consertos, and one row per repair (pure
 * rows from `carpentryRows`). A tap on a row names it in the footer with when Tio would finish; its Consertar (or
 * Aumentar) plank asks the owner to order it. It only draws: TioCarpentry decides what an order does.
 */
export class CarpentrySheet {
  private readonly sheet: BagSheet
  private readonly views: RowView[] = []
  private rows: CarpentryRow[] = []
  private selected = 0
  /** The row just touched: its wash shows and fades out (critic r2: no wash that stays). */
  private touched = -1
  private touchWash = 0
  private washTween: Phaser.Tweens.Tween | undefined
  private origin = { left: 0, top: 0, alpha: 1 }
  private readonly width: number
  private ticker: Phaser.Time.TimerEvent | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    corner: () => { right: number; top: number },
    private readonly play: (id: string) => void,
    private readonly now: () => EpochMs,
    private readonly onOrder: (repair: RepairId) => void,
    /** The sheet has dropped out, however it was closed. */
    private readonly onClosed: () => void,
  ) {
    this.sheet = new BagSheet(
      scene,
      corner,
      () => undefined,
      () => play(SOUND.close),
      () => this.hidden(),
    )
    this.width = scene.textures.getFrame(CARPENTRY_SCENE.paper).width - BAG_SHEET.padding * 2
  }

  get isOpen(): boolean {
    return this.sheet.isOpen
  }

  get isSettled(): boolean {
    return this.sheet.isSettled
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.sheet.owns(gameObject) || this.views.some((view) => view.plank.owns(gameObject))
  }

  /** Opens (or redraws) the sheet on the doc's rows, the first one Tio can take now selected. */
  open(doc: PlayerDoc): void {
    this.rows = carpentryRows(doc)
    const first = this.rows.findIndex((row) => row.state === CARPENTRY_ROW.orderable)
    this.selected = Math.max(0, first)
    this.show()
    this.ticker ??= this.scene.time.addEvent({
      delay: CARPENTRY_LOOK.barRefreshMs,
      loop: true,
      callback: () => this.layoutRows(),
    })
  }

  /** Draws the rows again from a new doc (an answer came), keeping the selected repair. */
  refresh(doc: PlayerDoc): void {
    if (!this.isOpen) return
    const repair = this.rows[this.selected]?.repair
    this.rows = carpentryRows(doc)
    this.selected = Math.max(
      0,
      this.rows.findIndex((row) => row.repair === repair),
    )
    this.show()
  }

  close(): void {
    this.sheet.hide()
  }

  /** Where a row's cost sits on the screen (where paid coins and materials land). */
  costCentre(repair: RepairId, kind: CostKind): ScreenPoint | undefined {
    const index = this.rows.findIndex((row) => row.repair === repair)
    const view = this.views[index]
    if (!view || !this.isOpen) return undefined
    const icon = view.costs[kind].icon
    return { x: icon.x + icon.displayWidth / 2, y: icon.y }
  }

  /** Pulses the costs the Bolsa lacks on a repair's row (Tio refused it for them). */
  pulseShort(repair: RepairId): void {
    const index = this.rows.findIndex((row) => row.repair === repair)
    const row = this.rows[index]
    const view = this.views[index]
    if (!row || !view || !this.isOpen) return
    const { scale, ms, repeats } = CARPENTRY_LOOK.shortPulse
    for (const kind of COST_KINDS) {
      if (!row.short[kind]) continue
      const { icon, digits } = view.costs[kind]
      this.scene.tweens.add({
        targets: icon,
        scale: { from: CARPENTRY_LOOK.costIconScale, to: CARPENTRY_LOOK.costIconScale * scale },
        duration: ms,
        yoyo: true,
        repeat: repeats,
      })
      this.scene.tweens.add({ targets: digits, alpha: { from: 1, to: 0.3 }, duration: ms, yoyo: true, repeat: repeats })
    }
  }

  /** A row's plank on the screen (scripted checks). */
  plankCentre(repair: RepairId): ScreenPoint | undefined {
    const index = this.rows.findIndex((row) => row.repair === repair)
    const view = this.views[index]
    return view?.plank.visible && this.isOpen ? view.plank.centre() : undefined
  }

  private show(): void {
    while (this.views.length < this.rows.length) this.views.push(this.makeView())
    const tab = { iconId: CARPENTRY_TAB_ICON, title: CARPENTRY_TEXT.tab }
    this.sheet.show(
      [tab],
      0,
      { ...CARPENTRY_SCENE, footerInset: CARPENTRY_LOOK.footerInset },
      {
        layout: (left, top, alpha) => {
          this.origin = { left, top, alpha }
          this.layoutRows()
        },
        onTap: (_x, y) => this.select(Math.floor(y / ROW_HEIGHT)),
      },
    )
    this.writeRows()
    this.writeFooter()
    this.layoutRows()
  }

  private select(index: number): void {
    if (index < 0 || index >= this.rows.length || index === this.selected) return
    this.play(SOUND.tap)
    this.selected = index
    this.touch(index)
    this.writeFooter()
    this.layoutRows()
  }

  /** Washes a touched row and fades the wash out. */
  private touch(index: number): void {
    this.touched = index
    this.washTween?.stop()
    this.washTween = this.scene.tweens.addCounter({
      from: 1,
      to: 0,
      duration: CARPENTRY_LOOK.selected.fadeMs,
      onUpdate: (tween) => {
        this.touchWash = tween.getValue() ?? 0
        this.layoutRows()
      },
    })
  }

  private writeFooter(): void {
    const row = this.rows[this.selected]
    this.sheet.setFooter(row ? carpentryFooter(row, this.now()) : undefined, 0)
  }

  /** Sets each row's texts, tints and what stands at its right. */
  private writeRows(): void {
    this.views.forEach((view, index) => {
      const row = this.rows[index]
      if (!row) return
      view.icon.setFrame(iconFrame(this.scene, REPAIR_ICON[row.repair]))
      view.name.setText(REPAIR_NAME[row.repair])
      const amounts = costAmounts(row)
      for (const kind of COST_KINDS) {
        const cost = view.costs[kind]
        cost.digits.setText(kind === 'reis' ? formatReis(amounts[kind]) : String(amounts[kind]))
        const short = row.short[kind] && row.state === CARPENTRY_ROW.orderable
        if (short) cost.digits.setTintMode(Phaser.TintModes.FILL).setTint(CARPENTRY_LOOK.shortInk)
        else cost.digits.setTintMode(Phaser.TintModes.MULTIPLY).clearTint()
      }
      view.hours.setText(String(row.cost.hours))
      view.plank.setLabel(row.upgrade ? CARPENTRY_TEXT.upgrade : CARPENTRY_TEXT.repair)
      const stateWord =
        row.state === CARPENTRY_ROW.level
          ? String(row.cost.nivel)
          : row.state === CARPENTRY_ROW.soon
            ? CARPENTRY_TEXT.soon
            : row.state === CARPENTRY_ROW.busy
              ? CARPENTRY_TEXT.busy
              : ''
      view.state.setText(stateWord)
    })
  }

  /** Places every row at the sheet's place and fade. */
  private layoutRows(): void {
    const { left, top, alpha } = this.origin
    const shown = this.isOpen
    const look = CARPENTRY_LOOK
    const now = this.now()
    this.views.forEach((view, index) => {
      const row = this.rows[index]
      const visible = shown && row !== undefined
      this.setViewVisible(view, visible, row)
      if (!visible || !row) return
      const y = top + index * ROW_HEIGHT
      const grey =
        row.state === CARPENTRY_ROW.level || row.state === CARPENTRY_ROW.soon || row.state === CARPENTRY_ROW.busy
      const faint = alpha * (grey ? look.greyAlpha : 1)
      view.wash
        .setPosition(left - look.rule.width, y)
        .setSize(this.width + look.rule.width * 2, ROW_HEIGHT)
        .setVisible(index === this.touched && this.touchWash > 0)
        .setAlpha(alpha * look.selected.alpha * this.touchWash)
      view.rule
        .setPosition(left, y + ROW_HEIGHT - look.rule.width)
        .setSize(this.width, look.rule.width)
        .setVisible(index < this.rows.length - 1)
        .setAlpha(alpha)
      view.icon.setPosition(left, y + Math.round((ROW_HEIGHT - ICON_SIZE) / 2)).setAlpha(faint)
      const textLeft = left + ICON_SIZE + look.iconGap
      view.name.setPosition(textLeft, y + look.nameTop).setAlpha(faint)
      // The costs line: each cost a half-size icon and its digits; stone and bars only when the level asks for them.
      let cursor = textLeft
      const middle = y + look.costsMiddle
      const costIcon = ICON_SIZE * look.costIconScale
      for (const kind of COST_KINDS) {
        const cost = view.costs[kind]
        const used = kind === 'reis' || kind === 'wood' || costAmounts(row)[kind] > 0
        cost.icon.setVisible(used)
        cost.digits.setVisible(used)
        if (!used) continue
        cost.icon.setPosition(cursor, middle - costIcon / 2).setAlpha(faint)
        cursor += costIcon + look.costGap
        centreInkOn(cost.digits, cursor + cost.digits.width / 2, middle)
        cost.digits.setAlpha(faint)
        cursor += cost.digits.width + look.costSpacing
      }
      centreInkOn(view.hours, cursor + view.hours.width / 2, middle)
      view.hours.setAlpha(faint)
      cursor += view.hours.width + look.costGap
      centreInkOn(view.hourMark, cursor + view.hourMark.width / 2, middle)
      view.hourMark.setAlpha(faint)
      // The right: the plank, the state's word, the running job's bar or the done check.
      const right = left + this.width
      const rightMiddle = y + look.plankMiddle
      view.plank.setCentre(right - look.plank.w / 2, rightMiddle)
      view.plank.setAlpha(alpha)
      centreInkOn(view.state, right - view.state.width / 2, rightMiddle)
      view.state.setAlpha(faint)
      const lockWidth = ICON_SIZE * look.lockScale
      view.lock.setPosition(right - view.state.width - look.lockGap - lockWidth / 2, rightMiddle).setAlpha(faint)
      view.check.setPosition(right - (ICON_SIZE * look.doneScale) / 2, rightMiddle).setAlpha(alpha)
      if (row.state === CARPENTRY_ROW.running && row.job) {
        view.bar.setPosition(right - look.bar.width / 2, rightMiddle).setAlpha(alpha)
        drawPaperBar(view.bar, look.bar, Math.max(look.barMinShare, jobShare(row.job, now)))
        this.layoutTimeLeft(view, timeLeftParts(now, row.job.readyAt), right - look.bar.width, rightMiddle, alpha)
      }
    })
    if (shown && this.rows[this.selected]?.state === CARPENTRY_ROW.running) this.writeFooter()
  }

  /** The time left on a running bar, from its left. */
  private layoutTimeLeft(
    view: RowView,
    texts: readonly string[],
    barLeft: number,
    middle: number,
    alpha: number,
  ): void {
    view.left.forEach((part, index) => part.setText(texts[index] ?? ''))
    const shown = view.left.filter((part) => part.text !== '')
    const width = shown.reduce((sum, part) => sum + part.width, 0) + CARPENTRY_LOOK.costGap * (shown.length - 1)
    // Centred on the bar, clear of the small fill at its start.
    let cursor = barLeft + Math.round((CARPENTRY_LOOK.bar.width - width) / 2)
    view.left.forEach((part) => {
      centreInkOn(part, cursor + part.width / 2, middle)
      part.setAlpha(alpha)
      cursor += part.width + CARPENTRY_LOOK.costGap
    })
  }

  private setViewVisible(view: RowView, visible: boolean, row: CarpentryRow | undefined): void {
    for (const part of [view.icon, view.name, view.hours, view.hourMark]) part.setVisible(visible)
    for (const kind of COST_KINDS) {
      view.costs[kind].icon.setVisible(visible)
      view.costs[kind].digits.setVisible(visible)
    }
    if (!visible) {
      view.wash.setVisible(false)
      view.rule.setVisible(false)
    }
    const state = row?.state
    view.plank.setVisible(visible && state === CARPENTRY_ROW.orderable)
    view.state.setVisible(
      visible && (state === CARPENTRY_ROW.level || state === CARPENTRY_ROW.soon || state === CARPENTRY_ROW.busy),
    )
    view.check.setVisible(visible && state === CARPENTRY_ROW.done)
    view.bar.setVisible(visible && state === CARPENTRY_ROW.running)
    for (const part of view.left) part.setVisible(visible && state === CARPENTRY_ROW.running)
    view.lock.setVisible(visible && state === CARPENTRY_ROW.level)
  }

  private makeView(): RowView {
    const { scene } = this
    const depth = (layer: number) => UI_DEPTH + layer
    const fixed = <T extends Phaser.GameObjects.Components.ScrollFactor>(o: T) => o.setScrollFactor(0)
    const index = this.views.length
    const costs = {} as Record<CostKind, CostView>
    for (const kind of COST_KINDS) {
      costs[kind] = {
        icon: fixed(scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, COST_ICON[kind])))
          .setOrigin(0, 0)
          .setScale(CARPENTRY_LOOK.costIconScale)
          .setDepth(depth(BAG_LAYER.icon)),
        digits: addScreenText(scene, RECEIPT_FONT_KEY).setDepth(depth(BAG_LAYER.icon)),
      }
    }
    const view: RowView = {
      wash: fixed(scene.add.rectangle(0, 0, 1, 1, CARPENTRY_LOOK.selected.colour))
        .setOrigin(0, 0)
        .setDepth(depth(BAG_LAYER.slot)),
      rule: fixed(scene.add.rectangle(0, 0, 1, 1, CARPENTRY_LOOK.rule.colour))
        .setOrigin(0, 0)
        .setDepth(depth(BAG_LAYER.slot)),
      icon: fixed(scene.add.image(0, 0, ICONS_KEY))
        .setOrigin(0, 0)
        .setDepth(depth(BAG_LAYER.icon)),
      name: addScreenText(scene, LABEL_FONT_KEY).setDepth(depth(BAG_LAYER.icon)),
      costs,
      hours: addScreenText(scene, RECEIPT_FONT_KEY).setDepth(depth(BAG_LAYER.icon)),
      hourMark: addScreenText(scene, NAME_FONT_KEY, CARPENTRY_TEXT.hourMark).setDepth(depth(BAG_LAYER.icon)),
      plank: new PlankButton(scene, { text: CARPENTRY_TEXT.repair }, CARPENTRY_LOOK.plank, depth(BAG_LAYER.badge), () =>
        this.press(index),
      ),
      state: addScreenText(scene, LABEL_FONT_KEY).setDepth(depth(BAG_LAYER.icon)),
      check: fixed(scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, CARPENTRY_LOOK.doneIcon)))
        .setScale(CARPENTRY_LOOK.doneScale)
        .setDepth(depth(BAG_LAYER.icon)),
      bar: fixed(scene.add.graphics()).setDepth(depth(BAG_LAYER.icon)),
      lock: fixed(scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, CARPENTRY_LOOK.lockIcon)))
        .setScale(CARPENTRY_LOOK.lockScale)
        .setDepth(depth(BAG_LAYER.icon)),
      left: [
        addScreenText(scene, RECEIPT_FONT_KEY).setDepth(depth(BAG_LAYER.badge)),
        addScreenText(scene, NAME_FONT_KEY).setDepth(depth(BAG_LAYER.badge)),
        addScreenText(scene, RECEIPT_FONT_KEY).setDepth(depth(BAG_LAYER.badge)),
      ],
    }
    this.setViewVisible(view, false, undefined)
    return view
  }

  /** A row's plank: it selects the row and asks for the order. */
  private press(index: number): void {
    const row = this.rows[index]
    if (!row || row.state !== CARPENTRY_ROW.orderable || !this.isOpen) return
    this.selected = index
    this.touch(index)
    this.writeFooter()
    this.layoutRows()
    this.onOrder(row.repair)
  }

  private hidden(): void {
    this.washTween?.stop()
    this.touched = -1
    this.ticker?.remove()
    this.ticker = undefined
    for (const view of this.views) this.setViewVisible(view, false, undefined)
    this.onClosed()
  }
}
