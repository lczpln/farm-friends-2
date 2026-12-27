import type Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { EdgePin, type FreeBand } from '../ui/EdgePin'
import type { PinSpot, ScreenBox } from '../ui/farmerPinPlacement'
import { iconFrame } from '../ui/icons'
import { PinBeside } from '../ui/pinBeside'

/** What a place's pin shows, and how much of the world around the place's foot counts as it (world px). */
export interface PlacePinLook {
  icon: string
  halfWidth: number
  height: number
}

/**
 * Half a texel off each side of the icon: as the pin breathes it is drawn smoothed at a scale that is not whole, and its
 * outermost edge would mix in the next icon of the sheet as a thin line.
 */
const ICON_EDGE_PX = 0.5

/**
 * An edge pin for a place that stands still: while no part of it is on the screen, the pin wears its icon and points at
 * it. Where it would meet one of the `others` on the edge it stands beside that one, so update it after them.
 */
export abstract class PlacePin extends EdgePin {
  private readonly beside = new PinBeside()

  constructor(
    scene: Phaser.Scene,
    private readonly look: PlacePinLook,
    /** The place's foot on the ground, in world px. */
    private readonly foot: Readonly<{ x: number; y: number }>,
    private readonly others: readonly (EdgePin | undefined)[],
    freeBand: FreeBand,
    onTap: () => void,
  ) {
    super(scene, freeBand, onTap)
    const { width, height } = this.face.setTexture(ICONS_KEY, iconFrame(scene, look.icon))
    this.face.setCrop(ICON_EDGE_PX, ICON_EDGE_PX, width - 2 * ICON_EDGE_PX, height - 2 * ICON_EDGE_PX)
  }

  protected readTarget(scrollX: number, scrollY: number): void {
    const x = this.foot.x - scrollX
    const y = this.foot.y - scrollY
    this.setBox(this.target, x - this.look.halfWidth, y - this.look.height, x + this.look.halfWidth, y)
  }

  protected override makeRoom(free: ScreenBox, spot: PinSpot, isFresh: boolean): void {
    const others = this.others.map((pin) => pin?.place)
    this.beside.place(free, spot, others, this.scene.game.loop.delta, isFresh)
  }
}
