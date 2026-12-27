import { estufaOf } from './plotSpace'
import { WORK_AREA_SHAPES, worldToTile, vec2, type AreaTool, type WorkAreaShape } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import type { ActionId } from '../constants/interaction'
import { AREA_FEEL, AREA_TOOL_OF } from '../constants/workArea'
import type { Player } from '../entities/Player'
import type { Cell, SoilPainter } from '../interaction/SoilPainter'
import type { PlayerStore } from '../state/PlayerStore'
import type { EnergyCostTag } from '../ui/EnergyCostTag'
import { AreaFan } from '../ui/hud/AreaFan'
import type { WorkQueue } from '../work/WorkQueue'
import { AreaPreview } from './AreaPreview'
import type { FarmPlots } from './FarmPlots'
import type { FarmWorkFlow } from './FarmWorkFlow'
import type { ToolAreas } from './ToolAreas'

export interface AreaControlParts {
  scene: Phaser.Scene
  areas: ToolAreas
  store: PlayerStore
  audio: GameAudio
  painter: SoilPainter
  player: Player
  plots: FarmPlots | undefined
  work: WorkQueue
  workFlow: FarmWorkFlow
  costTag: EnergyCostTag
  /** The tool chip shows the new pick. */
  refreshChip: () => void
  /** Where the fan must stop on the right (the microphone's left edge). */
  fanRight: () => number
}

/**
 * The work area of the hoe and the can in play (#401): picking it on the chip's slot (tap to cycle, long press for the
 * fan, the mouse wheel over the field), and its outline with the cost before the work lands (following the cursor on
 * PC, under the finger on a phone).
 */
export class AreaControl {
  private readonly fan: AreaFan
  private readonly preview: AreaPreview
  private readonly scratch = vec2()

  constructor(private readonly parts: AreaControlParts) {
    this.fan = new AreaFan(parts.scene, (shape) => this.pick(shape))
    this.preview = new AreaPreview(parts.scene)
  }

  /** The area tool in hand and its tier, or undefined (no tool, or not the hoe or the can). */
  private toolInHand(): { tool: AreaTool; tier: number; action: ActionId } | undefined {
    const action = this.parts.painter.action
    const tool = action ? AREA_TOOL_OF[action] : undefined
    if (!action || !tool) return undefined
    return { tool, tier: this.parts.store.doc.tools.tiers[tool], action }
  }

  /** The shape the chip's slot shows for an action's tool, or undefined while the tool has no choice (ferro). */
  slotShape(action: ActionId): WorkAreaShape | undefined {
    const tool = AREA_TOOL_OF[action]
    if (!tool) return undefined
    const tier = this.parts.store.doc.tools.tiers[tool]
    return this.parts.areas.hasChoice(tier) ? this.parts.areas.current(tool, tier) : undefined
  }

  get fanOpen(): boolean {
    return this.fan.isOpen
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.fan.owns(gameObject)
  }

  /** A tap on the chip's slot: the next shape. */
  cycle(): void {
    const hand = this.toolInHand()
    if (!hand) return
    this.fan.close()
    this.changed(this.parts.areas.cycle(hand.tool, hand.tier))
  }

  /** A long press on the slot: the fan of shapes over it. */
  openFan(centreX: number, chipTop: number): void {
    const hand = this.toolInHand()
    if (!hand) return
    this.parts.audio.play(SOUND.bubbles)
    this.fan.open(this.parts.areas.choices(hand.tool, hand.tier), centreX, chipTop, this.parts.fanRight())
  }

  closeFan(): void {
    this.fan.close()
  }

  /** The mouse wheel over the field: one size up (wheel up) or down. */
  wheel(deltaY: number): boolean {
    const hand = this.toolInHand()
    if (!hand || deltaY === 0 || !this.parts.areas.hasChoice(hand.tier)) return false
    const before = this.parts.areas.current(hand.tool, hand.tier)
    const shape = this.parts.areas.step(hand.tool, hand.tier, deltaY < 0 ? 1 : -1)
    if (shape !== before) this.changed(shape)
    return true
  }

  private pick(shape: WorkAreaShape): void {
    const hand = this.toolInHand()
    this.fan.close()
    if (hand && this.parts.areas.pick(hand.tool, hand.tier, shape)) this.changed(shape)
  }

  /** A new pick: the tap sound a little higher per size, the chip's glyph pops, its shape flashes under the farmer. */
  private changed(shape: WorkAreaShape): void {
    const size = WORK_AREA_SHAPES.indexOf(shape)
    this.parts.audio.play(SOUND.tap, size * AREA_FEEL.semitonesPerSize)
    this.parts.refreshChip()
    const hand = this.toolInHand()
    const { x, y } = this.parts.player.position
    if (hand) this.flashAt({ u: Math.floor(x), v: Math.floor(y) }, hand.action)
  }

  private flashAt(cell: Cell, action: ActionId): void {
    const plan = this.plan(cell, action)
    if (plan) this.preview.flash(plan.cells, AREA_FEEL.flashMs)
  }

  /**
   * The outline (and the cost by the pointer) of the area the tool in hand would work around the cell under a pointer;
   * hidden while no bigger area is picked.
   */
  showAt(pointer: Phaser.Input.Pointer): void {
    const hand = this.toolInHand()
    if (!hand || !this.parts.painter.isHolding) {
      this.hide()
      return
    }
    const world = pointer.positionToCamera(this.parts.scene.cameras.main) as Phaser.Math.Vector2
    const tile = worldToTile(world.x, world.y, this.scratch)
    const scale = estufaOf(this.parts.scene)?.scale ?? 1
    const cell = { u: Math.floor(tile.x / scale), v: Math.floor(tile.y / scale) }
    const plan = this.parts.workFlow.isFieldCell(cell) ? this.plan(cell, hand.action) : undefined
    if (!plan) {
      this.hide()
      return
    }
    this.preview.show(plan.cells)
    this.parts.costTag.show(plan.energy, pointer.x, pointer.y)
  }

  hide(): void {
    if (!this.preview.isShown) return
    this.preview.hide()
    this.parts.costTag.hide()
  }

  /** The cells outlined now (scripted checks). */
  get outlined(): string {
    return this.preview.shown
  }

  private plan(cell: Cell, action: ActionId) {
    const area = this.parts.workFlow.areaFor(action)
    if (!area || !this.parts.plots) return undefined
    return this.parts.plots.previewArea({ ...cell, action, area }, this.parts.work.pending)
  }
}
