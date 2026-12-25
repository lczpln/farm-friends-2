import { doorCentre, tileToWorld, vec2, type MapDoor } from '@ff2/shared'
import type Phaser from 'phaser'
import { BUBBLE_ARC_RADIUS, BUBBLE_RADIUS, BUBBLE_SCREEN_MARGIN_PX } from '../constants/interaction'
import { GATE_TAP_SIDE_ROOM_PX } from '../constants/trail'
import type { Interactable } from '../interaction/Interactable'
import type { WorldWalker } from '../world/WorldWalker'
import { gateFitsView } from './gateSight'

/** From the bubbles' anchor to the top of the highest one, with the screen's margin (screen px). */
const BUBBLES_ABOVE_ANCHOR_PX = BUBBLE_ARC_RADIUS + BUBBLE_RADIUS + BUBBLE_SCREEN_MARGIN_PX

/**
 * A tap on a gate's plaque selects the gate itself (Lucas 2026-12-25). The plaque may be held at the screen's edge while
 * its gate is out of view: the view then glides to the gate, and only there the bubbles open.
 */
export class GateOpening {
  private waiting: Interactable | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly walker: WorldWalker,
    private readonly hudBottom: () => number,
    private readonly show: (target: Interactable) => void,
  ) {}

  open(door: MapDoor, target: Interactable): void {
    const { worldView, zoom } = this.scene.cameras.main
    const centre = doorCentre(door)
    const foot = tileToWorld(centre.x, centre.y, vec2())
    const room = {
      side: GATE_TAP_SIDE_ROOM_PX,
      aboveAnchor: BUBBLES_ABOVE_ANCHOR_PX,
      hudBottom: this.hudBottom(),
    }
    if (gateFitsView(foot, target.anchor, worldView, zoom, room)) {
      this.show(target)
      return
    }
    this.waiting = target
    this.walker.lookAt(foot.x, foot.y)
  }

  /** Another tap, a drag or the keyboard took over before the view got there: it stops on its way. */
  cancel(): void {
    if (!this.waiting) return
    this.waiting = undefined
    this.walker.stopFollowing()
  }

  /** Once a frame, after the camera moved. */
  update(): void {
    if (!this.waiting || this.walker.viewGlides) return
    const target = this.waiting
    this.waiting = undefined
    // Let go of the gate, so the view follows the farmer again on their next walk.
    this.walker.stopFollowing()
    this.show(target)
  }
}
