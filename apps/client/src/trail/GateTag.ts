import { TRAIL_GATE_KIND, type TrailGate } from '@ff2/shared'
import type Phaser from 'phaser'
import { NAME_FONT_KEY } from '../constants/entry'
import { BUBBLE_PAPER_COLOURS } from '../constants/interaction'
import { GATE_TAG } from '../constants/trail'
import { PAPER_PANEL_CORNER, PAPER_PANEL_KEY } from '../constants/ui'
import { addIcon } from '../ui/icons'
import { shortName } from './gateTagName'

/**
 * One neighbour's living name tag over their gate on the trail (#337, Lucas 2026-12-18): the farm's name on the game's
 * paper, a heart for a friend (and a pulsing green dot while they play), paler paper with a "+" for a suggested
 * neighbour. It springs up from its foot, bobs by whole pixels while shown and folds away.
 */
export class GateTag {
  private readonly box: Phaser.GameObjects.Container
  private readonly footY: number
  private shown = false
  private online: Phaser.GameObjects.Graphics | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    gate: TrailGate,
    footX: number,
    footY: number,
    depth: number,
  ) {
    this.footY = Math.round(footY)
    const text = scene.add.bitmapText(0, 0, NAME_FONT_KEY, shortName(gate.farm).toLocaleUpperCase('pt-BR'))
    const c = PAPER_PANEL_CORNER
    const width = Math.max(c * 2, text.width + GATE_TAG.padX * 2)
    const height = Math.max(c * 2, text.height + GATE_TAG.padY * 2)
    const left = -Math.round(width / 2)
    const paper = scene.add.nineslice(left, -height, PAPER_PANEL_KEY, undefined, width, height, c, c, c, c)
    paper.setOrigin(0, 0)
    text.setPosition(left + Math.round((width - text.width) / 2), -height + GATE_TAG.padY)
    const parts: Phaser.GameObjects.GameObject[] = [paper, text]
    const middleY = -Math.round(height / 2)
    if (gate.kind === TRAIL_GATE_KIND.friend) {
      parts.push(addIcon(scene, left - GATE_TAG.heartOut, middleY, GATE_TAG.heartIcon))
      if (gate.online) {
        this.online = this.onlineDot(left + width, -height)
        parts.push(this.online)
      }
    } else {
      paper.setAlpha(GATE_TAG.suggestedAlpha)
      text.setAlpha(GATE_TAG.suggestedAlpha)
      parts.push(this.plusBadge(left + width + GATE_TAG.plusRadius - GATE_TAG.plusIn, middleY))
    }
    this.box = scene.add.container(Math.round(footX), this.footY, parts).setDepth(depth).setAlpha(0).setVisible(false)
  }

  /** Whether the tag is up (scripted checks). */
  get isShown(): boolean {
    return this.shown
  }

  /**
   * Once a frame: springs up within `showTiles` of the farmer and folds beyond `hideTiles` (or while bubbles are open,
   * which open there); bobs, and stands higher when its gate is the nearest.
   */
  update(distanceTiles: number, nearest: boolean, bubblesOpen: boolean, timeMs: number): void {
    const reach = this.shown ? GATE_TAG.hideTiles : GATE_TAG.showTiles
    const want = !bubblesOpen && distanceTiles <= reach
    if (want !== this.shown) {
      if (want) this.springUp()
      else this.fold()
    }
    const bob = Math.round(Math.sin((timeMs / GATE_TAG.bobMs) * Math.PI * 2) * GATE_TAG.bobPx)
    this.box.y = this.footY - bob - (nearest ? GATE_TAG.nearestLift : 0)
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.box)
    if (this.online) this.scene.tweens.killTweensOf(this.online)
    this.box.destroy()
  }

  private springUp(): void {
    this.shown = true
    this.scene.tweens.killTweensOf(this.box)
    this.box.setVisible(true).setScale(GATE_TAG.springFrom).setAlpha(0)
    this.scene.tweens.add({
      targets: this.box,
      scale: 1,
      alpha: 1,
      duration: GATE_TAG.springMs,
      ease: GATE_TAG.springEase,
    })
  }

  private fold(): void {
    this.shown = false
    this.scene.tweens.killTweensOf(this.box)
    this.scene.tweens.add({
      targets: this.box,
      scale: GATE_TAG.foldScale,
      alpha: 0,
      duration: GATE_TAG.foldMs,
      ease: 'Quad.easeIn',
      onComplete: () => this.box.setVisible(false),
    })
  }

  /** A friend playing now: a green dot with the paper's outline, breathing. */
  private onlineDot(x: number, y: number): Phaser.GameObjects.Graphics {
    const r = GATE_TAG.onlineRadius
    const dot = this.scene.add.graphics({ x, y })
    dot.fillStyle(BUBBLE_PAPER_COLOURS.outline).fillCircle(0, 0, r)
    dot.fillStyle(GATE_TAG.onlineColour).fillCircle(0, 0, r - GATE_TAG.plusStroke)
    this.scene.tweens.add({
      targets: dot,
      scale: GATE_TAG.onlinePulse,
      duration: GATE_TAG.onlinePulseMs / 2,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    })
    return dot
  }

  /** "Not a friend yet": a paper disc with a cross, on the tag's right end. */
  private plusBadge(x: number, y: number): Phaser.GameObjects.Graphics {
    const r = GATE_TAG.plusRadius
    const arm = GATE_TAG.plusArm
    const stroke = GATE_TAG.plusStroke
    const badge = this.scene.add.graphics({ x, y })
    badge.fillStyle(BUBBLE_PAPER_COLOURS.outline).fillCircle(0, 0, r)
    badge.fillStyle(BUBBLE_PAPER_COLOURS.light).fillCircle(0, 0, r - stroke)
    badge.fillStyle(BUBBLE_PAPER_COLOURS.outline)
    badge.fillRect(-arm, -stroke, arm * 2, stroke * 2)
    badge.fillRect(-stroke, -arm, stroke * 2, arm * 2)
    return badge
  }
}
