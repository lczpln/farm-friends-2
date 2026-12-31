import { HOUSE_PIECE, houseFileOf } from '@ff2/shared'
import type Phaser from 'phaser'
import { HOUSE_LOOK } from '../../constants/interiors'
import { FarmRoom, type RoomPiece } from './FarmRoom'

/** The inside of the farmhouse as its renovations left it (#201): the bedroom, then the kitchen beside it (#803). */
export class HouseRoom extends FarmRoom {
  constructor(
    scene: Phaser.Scene,
    readonly tier: number,
    depth: number,
  ) {
    super(scene, houseFileOf(tier), depth, HOUSE_LOOK)
  }

  /** The kitchen's wood stove, once there is a kitchen. */
  get stove(): RoomPiece | undefined {
    return this.pieces.find(({ piece }) => piece.piece === HOUSE_PIECE.stove)
  }

  /** Its pieces' pictures: the bed takes its own from here, and the lights hang on them. */
  get images(): Phaser.GameObjects.Image[] {
    return this.pieces.map(({ image }) => image)
  }

  /** The bedroom alone shrinks to fit a narrow phone; from the kitchen on the view follows the farmer at full size. */
  override scaleFor(viewWidth: number): number {
    return this.tier === 0 ? super.scaleFor(viewWidth) : 1
  }
}
