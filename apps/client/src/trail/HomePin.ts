import type Phaser from 'phaser'
import { HOME_PIN } from '../constants/trail'
import { EdgePin, type FreeBand } from '../ui/EdgePin'
import { ICONS_KEY } from '../constants/entry'
import type { FarmerPin } from '../ui/FarmerPin'
import type { PinSpot, ScreenBox } from '../ui/farmerPinPlacement'
import { iconFrame } from '../ui/icons'
import { PinBeside } from '../ui/pinBeside'

/**
 * The way home on the trail (#337, Lucas 2026-12-18): while the player's own gate is off the screen, the edge pin wears a
 * house and points at it, like the farmer's pin; a tap glides the view to the gate. Where the two would meet on the edge
 * it stands beside the farmer's, so update it after that one.
 */
export class HomePin extends EdgePin {
  private readonly beside = new PinBeside()

  constructor(
    scene: Phaser.Scene,
    /** The own gate's middle on the ground, in world px. */
    private readonly gate: { x: number; y: number },
    private readonly farmerPin: FarmerPin,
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

  protected override makeRoom(free: ScreenBox, spot: PinSpot, isFresh: boolean): void {
    this.beside.place(free, spot, this.farmerPin.place, this.scene.game.loop.delta, isFresh)
  }
}
