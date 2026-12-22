import { DURATION_ICON } from '../duration'
import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { MENU_SCENE } from '../../constants/entryArt'
import { REPAIR_COST_ICON, REPAIR_NOTE, REPAIR_TEXT } from '../../constants/repairs'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import type { RepairCard } from '../../farm/repairCard'
import { formatReis } from '../formatReis'
import { iconFrame } from '../icons'
import { CutPaper } from '../kit/CutPaper'
import type { ScreenPoint } from '../kit/FlyingIcons'
import { addScreenText } from '../paperSlice'

/** One cost on the paper: its icon and its number. */
interface CostPart {
  icon: Phaser.GameObjects.Image
  text: Phaser.GameObjects.BitmapText
}

/**
 * The paper over a tapped broken piece (#272): the piece's name, then what mending it costs (réis, wood, stone and
 * Tio's hours; faint while the Nível does not reach it) and a line under it, Tio's, the Nível or "Em breve". It only
 * shows: the order is taken at the carpentry (#273). It fades in over the piece and goes on the next tap or after a while.
 */
export class RepairNote {
  private readonly paper: CutPaper
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly costs: readonly CostPart[]
  private readonly line: Phaser.GameObjects.BitmapText
  private timer: Phaser.Time.TimerEvent | undefined
  private shownCard: RepairCard | null = null

  constructor(private readonly scene: Phaser.Scene) {
    const depth = UI_DEPTH + 1
    this.paper = new CutPaper(scene, MENU_SCENE.paper, FEEL.toastCorner, depth)
    const ink = (text: Phaser.GameObjects.BitmapText) =>
      text
        .setTintMode(Phaser.TintModes.FILL)
        .setTint(REPAIR_NOTE.ink)
        .setDepth(depth + 1)
    this.title = ink(addScreenText(scene, LABEL_FONT_KEY))
    this.costs = [
      REPAIR_COST_ICON.reis,
      REPAIR_COST_ICON.wood,
      REPAIR_COST_ICON.stone,
      REPAIR_COST_ICON.bars,
      DURATION_ICON,
    ].map((iconId) => ({
      icon: scene.add
        .image(0, 0, ICONS_KEY, iconFrame(scene, iconId))
        .setOrigin(0, 0.5)
        .setScrollFactor(0)
        .setDepth(depth + 1),
      text: ink(addScreenText(scene, LABEL_FONT_KEY)),
    }))
    this.line = ink(addScreenText(scene, LABEL_FONT_KEY)).setMaxWidth(REPAIR_NOTE.width - REPAIR_NOTE.padding * 2)
    this.setVisible(false)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.timer?.remove())
  }

  /** The card shown now (scripted checks), or null. */
  get shown(): RepairCard | null {
    return this.shownCard
  }

  /** Shows the card with its foot over `pieceTop` (screen px), kept on the screen; the next tap takes it away. */
  show(card: RepairCard, pieceTop: ScreenPoint): void {
    const { padding, lineGap, abovePiece, holdMs } = REPAIR_NOTE
    this.shownCard = card
    this.title.setText(card.name)
    this.line.setText(card.line ?? '')
    const rowHeight = card.cost ? this.fillCosts(card) : 0
    // As wide as its cost row needs, never narrower than the line's column.
    const width = Math.max(REPAIR_NOTE.width, (card.cost ? this.rowWidth(card) : 0) + padding * 2)
    const lines = [this.title.height, rowHeight, card.line ? this.line.height : 0].filter((h) => h > 0)
    const height = padding * 2 + lines.reduce((sum, h) => sum + h, 0) + lineGap * (lines.length - 1)
    const screenW = this.scene.scale.width
    const x = Math.round(
      Phaser.Math.Clamp(pieceTop.x - width / 2, padding, Math.max(padding, screenW - width - padding)),
    )
    const y = Math.round(Math.max(padding, pieceTop.y - abovePiece - height))
    this.paper.place(x, y, width, height)
    this.layout(x, y, width, rowHeight, card)
    this.setVisible(true, card)
    this.fadeIn()
    this.timer?.remove()
    this.timer = this.scene.time.delayedCall(holdMs, () => this.hide())
    // Taken away by the next tap anywhere (this one is still going up).
    this.scene.time.delayedCall(0, () => this.scene.input.once(Phaser.Input.Events.POINTER_DOWN, () => this.hide()))
  }

  hide(): void {
    this.timer?.remove()
    this.timer = undefined
    this.shownCard = null
    this.setVisible(false)
  }

  /** Sets the cost numbers and fades them when out of reach; returns the row's height. */
  private fillCosts(card: RepairCard): number {
    const cost = card.cost!
    const values = [
      formatReis(cost.reis),
      String(cost.wood),
      String(cost.stone),
      String(cost.copperBars ?? 0),
      REPAIR_TEXT.hours(cost.hours),
    ]
    this.costs.forEach((part, i) => part.text.setText(values[i]!))
    const alpha = card.greyed ? REPAIR_NOTE.greyAlpha : 1
    for (const p of this.costs) {
      p.icon.setScale(1)
      p.text.setScale(1)
    }
    const { padding, iconGap, costGap } = REPAIR_NOTE
    const gaps = this.shownCosts(card).length * (iconGap + costGap) - costGap
    const scale = Math.min(1, (this.scene.scale.width - 4 * padding - gaps) / (this.rowWidth(card) - gaps))
    for (const part of this.costs) {
      part.icon.setScale(scale).setAlpha(alpha)
      part.text.setScale(scale).setAlpha(alpha)
    }
    return Math.max(this.costs[0]!.icon.height, this.costs[0]!.text.height)
  }

  /** Name centred on top, the costs in one centred row (a cost of 0 is left out), the line centred under them. */
  private layout(x: number, y: number, width: number, rowHeight: number, card: RepairCard): void {
    const { padding, lineGap, iconGap, costGap } = REPAIR_NOTE
    const centreX = x + width / 2
    let top = y + padding
    this.title.setPosition(Math.round(centreX - this.title.width / 2), top)
    top += this.title.height + lineGap
    if (card.cost) {
      const shown = this.shownCosts(card)
      const partWidth = (part: CostPart) => part.icon.displayWidth + iconGap + part.text.displayWidth
      let left = Math.round(centreX - this.rowWidth(card) / 2)
      const middle = Math.round(top + rowHeight / 2)
      for (const part of shown) {
        part.icon.setPosition(left, middle)
        part.text.setPosition(left + part.icon.displayWidth + iconGap, Math.round(middle - part.text.displayHeight / 2))
        left += partWidth(part) + costGap
      }
      top += rowHeight + lineGap
    }
    this.line.setPosition(Math.round(centreX - this.line.width / 2), top)
  }

  /** The cost row's width: each cost's icon and number, then the hours. */
  private rowWidth(card: RepairCard): number {
    const { iconGap, costGap } = REPAIR_NOTE
    const parts = this.shownCosts(card)
    return (
      parts.reduce((sum, part) => sum + part.icon.displayWidth + iconGap + part.text.displayWidth + costGap, 0) -
      costGap
    )
  }

  /** The costs the card asks for: réis always, wood and stone only when the level needs some. */
  private shownCosts(card: RepairCard): CostPart[] {
    const cost = card.cost!
    const amounts = [cost.reis, cost.wood, cost.stone, cost.copperBars ?? 0, cost.hours]
    return this.costs.filter((_, i) => i === 0 || amounts[i]! > 0)
  }

  private parts(): readonly { setAlpha: (alpha: number) => unknown; alpha: number }[] {
    return [...this.paper.parts, this.title, ...this.costs.flatMap((part) => [part.icon, part.text]), this.line]
  }

  /** Fades in (a cut paper does not scale cleanly: its parts are crops of one picture). */
  private fadeIn(): void {
    const parts = this.parts()
    const targets = parts.map((part) => ({ part, to: part.alpha }))
    const progress = { share: 0 }
    const apply = () => {
      for (const { part, to } of targets) part.setAlpha(to * progress.share)
    }
    apply()
    this.scene.tweens.add({ targets: progress, share: 1, duration: REPAIR_NOTE.fadeMs, onUpdate: apply })
  }

  private setVisible(shown: boolean, card?: RepairCard): void {
    this.paper.setVisible(shown)
    this.title.setVisible(shown)
    const costShown = shown && card?.cost != null
    const visibleCosts = costShown ? this.shownCosts(card) : []
    for (const part of this.costs) {
      const on = visibleCosts.includes(part)
      part.icon.setVisible(on)
      part.text.setVisible(on)
    }
    this.line.setVisible(shown && card?.line != null)
  }
}
