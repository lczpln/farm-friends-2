import type Phaser from 'phaser'
import { HOME_PIN } from '../constants/trail'
import { EdgePin, type FreeBand } from '../ui/EdgePin'
import { ICONS_KEY } from '../constants/entry'
import { iconFrame } from '../ui/icons'

/**
 * The way home on the trail (#337, Lucas 2026-12-18): while the player's own gate is off the screen, the edge pin wears a
 * house and points at it, like the farmer's pin; a tap glides the view to the gate.
 */
export class HomePin extends EdgePin {
  constructor(
    scene: Phaser.Scene,
    /** The own gate's middle on the ground, in world px. */
    private readonly gate: { x: number; y: number },
    freeBand: FreeBand,
    onTap: () => void,
  ) {
    super(scene, freeBand, onTap)
    this.face.setTexture(ICONS_KEY, iconFrame(scene, HOME_PIN.icon))
  }

  /** The gate and its posts on the screen: the pin shows once none of it does. */
  protected readTarget(scrollX: number, scrollY: number): void {
    const x = this.gate.x - scrollX
    const y = this.gate.y - scrollY
    this.setBox(this.target, x - HOME_PIN.halfWidth, y - HOME_PIN.height, x + HOME_PIN.halfWidth, y)
  }
}
