import {
  countOf,
  forgeShortfall,
  nextForgeTier,
  openForgeOrder,
  type ForgeRequestKind,
  type ForgeTool,
  type PlayerDoc,
} from '@ff2/shared'
import Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { MENU_SCENE } from '../constants/entryArt'
import { FORGE_FEEL, FORGE_LOOK, FORGE_TEXT } from '../constants/forge'
import { COIN_ICON, FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { toolTierIcon } from '../constants/wilds'
import { formatReis } from '../ui/formatReis'
import { iconFrame } from '../ui/icons'
import { CutPaper } from '../ui/kit/CutPaper'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { PlankButton } from '../ui/kit/PlankButton'
import { addScreenText } from '../ui/paperSlice'

/** Which cost a blink points at. */
export type ForgeCost = 'reis' | 'bars'

/**
 * The paper above the Bolsa for the tool chosen in the 'Forja' tab (#170): the tool at its next tier in ink, its
 * picture, what it costs (coin and réis, bar and count; brick red what the player lacks) and the Forjar plank (faint
 * with 'Nível N' until the tier's Nível; at gold only 'No máximo'; Encomendar on the board at her door, #171, and once
 * ordered 'Encomendada' and when it comes). It only draws; CidaForge sends.
 */
export class ForgePaper {
  private readonly paper: CutPaper
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly tool: Phaser.GameObjects.Image
  private readonly coin: Phaser.GameObjects.Image
  private readonly reis: Phaser.GameObjects.BitmapText
  private readonly bar: Phaser.GameObjects.Image
  private readonly bars: Phaser.GameObjects.BitmapText
  private readonly maxed: Phaser.GameObjects.BitmapText
  private readonly forgeButton: PlankButton
  /** "Nível 13" in brick red over the faint Forjar while the tier waits for it. */
  private readonly levelLine: Phaser.GameObjects.BitmapText
  private shown: ForgeTool | null = null
  private locked = false
  /** Forjar at her anvil, or Encomendar on the board at her door (#171). */
  private kind: ForgeRequestKind = 'upgrade'
  /** What the player lacks for the shown tier: its cost stays brick red. */
  private shortNow: Record<ForgeCost, boolean> = { reis: false, bars: false }

  constructor(
    private readonly scene: Phaser.Scene,
    onForge: (tool: ForgeTool, from: ScreenPoint) => void,
    onLocked: (tool: ForgeTool) => void,
  ) {
    const depth = UI_DEPTH + FORGE_LOOK.depth
    this.paper = new CutPaper(scene, MENU_SCENE.paper, FEEL.toastCorner, depth)
    // The paper takes taps, so one on it never reaches the Bolsa under it.
    this.paper.takeTaps()
    const ink = () =>
      addScreenText(scene, LABEL_FONT_KEY)
        .setTintMode(Phaser.TintModes.FILL)
        .setTint(FORGE_LOOK.ink)
        .setDepth(depth + 1)
    const icon = (id: string) =>
      scene.add
        .image(0, 0, ICONS_KEY, iconFrame(scene, id))
        .setScrollFactor(0)
        .setDepth(depth + 1)
    this.title = ink()
    this.tool = icon(COIN_ICON)
    this.coin = icon(COIN_ICON)
    this.reis = ink()
    this.bar = icon(COIN_ICON)
    this.bars = ink()
    this.maxed = ink().setText(FORGE_TEXT.maxed)
    const { button } = FORGE_LOOK
    this.forgeButton = new PlankButton(scene, { text: FORGE_TEXT.forge }, button, depth + 2, () => {
      if (!this.shown) return
      if (this.locked) onLocked(this.shown)
      else onForge(this.shown, { x: this.tool.x, y: this.tool.y })
    })
    this.levelLine = ink().setTint(FORGE_LOOK.shortInk)
    this.setVisible(false)
  }

  get isOpen(): boolean {
    return this.shown !== null
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    if (!this.isOpen) return false
    const onPaper = this.paper.parts.includes(gameObject as Phaser.GameObjects.Image)
    return onPaper || this.forgeButton.owns(gameObject)
  }

  /** The Forjar plank on the screen (scripted checks), while it can be pressed. */
  buttonCentre(): ScreenPoint | undefined {
    return this.isOpen && this.forgeButton.visible ? this.forgeButton.centre() : undefined
  }

  /** Where the costs are on the screen: coins and bars fly from them to Dona Cida. */
  costCentre(cost: ForgeCost): ScreenPoint {
    const icon = cost === 'reis' ? this.coin : this.bar
    return { x: icon.x, y: icon.y }
  }

  /** Opens (or redraws) for a tool, centred over `centreX` with its foot above the Bolsa's top (screen px). */
  show(tool: ForgeTool, doc: PlayerDoc, centreX: number, bagTop: number, kind: ForgeRequestKind): void {
    const opening = this.shown === null
    if (kind !== this.kind) {
      this.kind = kind
      this.forgeButton.setLabel(kind === 'order' ? FORGE_TEXT.order : FORGE_TEXT.forge)
    }
    this.shown = tool
    this.write(tool, doc)
    const { width, padding, lineGap, button, aboveBag } = FORGE_LOOK
    const rowHeight = this.tool.displayHeight
    const hasButton = this.forgeButton.visible
    const levelLine = this.levelLine.visible ? lineGap + this.levelLine.height : 0
    const height = Math.ceil(
      padding * 2 + this.title.height + lineGap + rowHeight + levelLine + (hasButton ? lineGap + button.h : 0),
    )
    const screenW = this.scene.scale.width
    const x = Math.round(Phaser.Math.Clamp(centreX - width / 2, padding, Math.max(padding, screenW - width - padding)))
    const y = Math.round(Math.max(padding, bagTop - aboveBag - height))
    this.paper.place(x, y, width, height)
    this.layout(x, y)
    this.setVisible(true)
    if (opening) this.pop()
  }

  hide(): void {
    this.shown = null
    this.setVisible(false)
  }

  /** The missing cost blinks brick red (the purse or the Bolsa is short). */
  blink(cost: ForgeCost): void {
    const text = cost === 'reis' ? this.reis : this.bars
    const { blinks, blinkMs } = FORGE_FEEL
    for (let i = 0; i < blinks; i++) {
      this.scene.time.delayedCall(i * blinkMs * 2, () => text.setTint(FORGE_LOOK.shortInk))
      this.scene.time.delayedCall(i * blinkMs * 2 + blinkMs, () => text.setTint(FORGE_LOOK.ink))
    }
    this.scene.time.delayedCall(blinks * blinkMs * 2, () => text.setTint(this.costInk(cost)))
  }

  private costInk(cost: ForgeCost): number {
    return this.shortNow[cost] ? FORGE_LOOK.shortInk : FORGE_LOOK.ink
  }

  /** The words and pictures for the tool's next tier (or its gold, when it is at the top). */
  private write(tool: ForgeTool, doc: PlayerDoc): void {
    const current = doc.tools.tiers[tool] ?? 0
    const tier = nextForgeTier(doc, tool)
    const shownTier = tier ? current + 1 : current
    // Paid and waiting for Danilo (#171): no costs, no plank, only when it comes.
    const ordered = openForgeOrder(doc, tool) !== undefined
    this.title.setText(FORGE_TEXT.toolAt(tool, shownTier))
    this.tool.setFrame(iconFrame(this.scene, toolTierIcon(tool, shownTier)))
    this.maxed.setText(ordered ? FORGE_TEXT.ordered : FORGE_TEXT.maxed).setVisible(!tier || ordered)
    for (const part of [this.coin, this.reis, this.bar, this.bars]) part.setVisible(tier !== undefined && !ordered)
    if (!tier || ordered) {
      this.locked = false
      this.forgeButton.setVisible(false)
      this.levelLine.setText(FORGE_TEXT.arrives).setTint(FORGE_LOOK.ink).setVisible(ordered)
      return
    }
    const short = forgeShortfall(doc, tool)
    this.shortNow = { reis: short.reis > 0, bars: short.bars > 0 }
    this.reis.setText(formatReis(tier.reis)).setTint(this.costInk('reis'))
    this.bar.setFrame(iconFrame(this.scene, tier.bars.itemId))
    const have = Math.min(countOf(doc.inventory, tier.bars.itemId), tier.bars.qty)
    this.bars.setText(`${have}/${tier.bars.qty}`).setTint(this.costInk('bars'))
    this.locked = doc.progress.level < tier.level
    this.levelLine.setText(FORGE_TEXT.level(tier.level)).setTint(FORGE_LOOK.shortInk).setVisible(this.locked)
    this.forgeButton.setVisible(true).setAlpha(this.locked ? FORGE_LOOK.lockedAlpha : 1)
  }

  /** The title on top; the tool and its costs in a row; the plank at the foot. */
  private layout(x: number, y: number): void {
    const { width, padding, lineGap, iconGap, costGap, button } = FORGE_LOOK
    const centreX = x + width / 2
    this.title.setPosition(Math.round(centreX - this.title.width / 2), y + padding)
    const middle = Math.round(this.title.y + this.title.height + lineGap + this.tool.displayHeight / 2)
    const parts: { width: number; place: (left: number) => void }[] = [
      { width: this.tool.displayWidth, place: (left) => this.placeIcon(this.tool, left, middle) },
    ]
    if (this.maxed.visible) {
      parts.push({ width: this.maxed.width, place: (left) => this.placeText(this.maxed, left, middle) })
    } else {
      for (const [icon, text] of [
        [this.coin, this.reis],
        [this.bar, this.bars],
      ] as const) {
        parts.push({
          width: icon.displayWidth + iconGap + text.width,
          place: (left) => {
            this.placeIcon(icon, left, middle)
            this.placeText(text, left + icon.displayWidth + iconGap, middle)
          },
        })
      }
    }
    const rowWidth = parts.reduce((sum, part) => sum + part.width, 0) + costGap * (parts.length - 1)
    let left = Math.round(centreX - rowWidth / 2)
    for (const part of parts) {
      part.place(left)
      left += part.width + costGap
    }
    let below = middle + this.tool.displayHeight / 2 + lineGap
    if (this.levelLine.visible) {
      this.levelLine.setPosition(Math.round(centreX - this.levelLine.width / 2), Math.round(below))
      below += this.levelLine.height + lineGap
    }
    this.forgeButton.setCentre(centreX, below + button.h / 2)
  }

  private placeIcon(icon: Phaser.GameObjects.Image, left: number, middle: number): void {
    icon.setPosition(Math.round(left + icon.displayWidth / 2), middle)
  }

  private placeText(text: Phaser.GameObjects.BitmapText, left: number, middle: number): void {
    text.setPosition(Math.round(left), Math.round(middle - text.height / 2))
  }

  /** The paper rises a little as it fades in, like the other panels. */
  private pop(): void {
    for (const part of [...this.paper.parts, ...this.words()]) {
      const home = part.y
      this.scene.tweens.killTweensOf(part)
      part.setAlpha(0).setY(home + FEEL.popOffset)
      this.scene.tweens.add({ targets: part, y: home, alpha: 1, duration: FEEL.popMs, ease: 'Quad.easeOut' })
    }
  }

  private words(): (Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText)[] {
    return [this.title, this.tool, this.coin, this.reis, this.bar, this.bars, this.maxed, this.levelLine]
  }

  private setVisible(visible: boolean): void {
    this.paper.setVisible(visible)
    if (!visible) {
      for (const part of this.words()) part.setVisible(false)
      this.forgeButton.setVisible(false)
      return
    }
    this.title.setVisible(true)
    this.tool.setVisible(true)
  }
}
