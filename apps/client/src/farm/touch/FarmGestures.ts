import { vec2, worldToTile } from '@ff2/shared'
import type Phaser from 'phaser'
import { TAP_MAX_TRAVEL_ART_PX } from '../../constants/input'
import type { ChosenAction } from '../../interaction/Interactable'
import type { FarmTouchParts } from './FarmTouchParts'
import type { HeldTool } from './HeldTool'
import { cellOf } from './PlotTouch'
import { isPaint } from './isPaint'

/** A finger or a mouse on the farm's ground: the tool in hand paints as it drags, the fence is laid, the feed is spread. */
export class FarmGestures {
  private readonly scratch = vec2()

  constructor(
    private readonly parts: FarmTouchParts,
    private readonly held: HeldTool,
  ) {}

  /** Feed is in the hand: a drag spreads it along the feeders. */
  get feeding() {
    return this.parts.interior?.coop.painting
  }

  /**
   * A finger (or the mouse button) went down: with the hoe or the can in hand, the area it would work shows under it
   * with its cost before it lifts (#401).
   */
  onPointerDown(pointer: Phaser.Input.Pointer, over: readonly Phaser.GameObjects.GameObject[]): void {
    const p = this.parts
    if (this.held.laysFence) {
      // A second finger moves the view: the line under the first one is given up.
      if (p.pan.consumedGesture) p.fence()?.laying.cancel()
      else if (!p.playBlocked() && !p.bag.isOpen && !p.hud.isMenuOpen && !p.startsOnUi(over))
        p.fence()?.laying.down(pointer)
      return
    }
    if (this.feeding && p.interior && !p.playBlocked() && !p.startsOnUi(over)) {
      const point = pointer.positionToCamera(p.scene.cameras.main) as Phaser.Math.Vector2
      p.interior.coop.drag(point.x, point.y, p.interior.roomScale)
      return
    }
    if (p.playBlocked() || !p.painter.isHolding || p.startsOnUi(over)) return
    p.area()?.showAt(pointer)
  }

  /** The mouse wheel over the field steps the hoe's or the can's area (#401). */
  onWheel(deltaY: number): boolean {
    return !this.parts.playBlocked() && !!this.parts.area()?.wheel(deltaY)
  }

  /**
   * One finger down and travelling while painting: mark the cell under it. Two fingers pan instead. A mouse moving
   * with no button down carries the area's outline (#401).
   */
  onPointerMove(pointer: Phaser.Input.Pointer): void {
    const p = this.parts
    if (this.held.laysFence) {
      if (pointer.isDown && !p.pan.consumedGesture) p.fence()?.laying.move(pointer)
      return
    }
    if (!pointer.isDown) {
      if (p.painter.isHolding && !p.playBlocked()) p.area()?.showAt(pointer)
      return
    }
    if (this.feeding && p.interior && !p.playBlocked() && !p.pan.consumedGesture) {
      const point = pointer.positionToCamera(p.scene.cameras.main) as Phaser.Math.Vector2
      p.interior.coop.drag(point.x, point.y, p.interior.roomScale)
      return
    }
    if (!p.painter.paintsOnDrag || p.pan.consumedGesture) return
    if (Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY) <= TAP_MAX_TRAVEL_ART_PX) return
    p.area()?.hide()
    p.bubbles.close()
    const world = pointer.positionToCamera(p.scene.cameras.main) as Phaser.Math.Vector2
    const tile = worldToTile(world.x, world.y, this.scratch)
    const scale = p.interior?.estufa?.scale ?? 1
    p.painter.dragOver(cellOf(tile.x / scale, tile.y / scale))
    p.costTag.show(p.workFlow.markedEnergy(), pointer.x, pointer.y)
  }

  /** The finger lifted: a paint gesture ends, and the energy it counted goes with it. */
  onPointerUp(pointer: Phaser.Input.Pointer): void {
    this.parts.interior?.coop.release()
    const p = this.parts
    if (this.held.laysFence) {
      if (p.playBlocked()) p.fence()?.laying.cancel()
      else p.fence()?.laying.up(pointer)
      return
    }
    p.area()?.hide()
    p.workFlow.startGesture()
    p.painter.release()
    p.costTag.hide()
  }

  /** The finger went down on a paint bubble. */
  onBubblePress(choice: ChosenAction): void {
    const p = this.parts
    if (!isPaint(choice)) return
    p.workFlow.startGesture()
    this.held.putToolDown()
    // The camera holds still while painting: the farmer starts working at once, and a camera that followed them
    // would slide the ground under the finger.
    p.walker.stopFollowing()
    p.painter.press(choice.action, cellOf(choice.tile.x, choice.tile.y), choice.seedId)
  }
}
