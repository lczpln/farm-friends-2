import type Phaser from 'phaser'
import { FOUNTAIN_JETS, FOUNTAIN_PIECE, FOUNTAIN_WATER_OVER_PIECE, WATER_KINDS } from '../../constants/water'
import { pieceNameOf } from '../pieceName'
import { readBowl } from './fountainBowl'
import { createPixelReader } from './tilePixels'
import type { WaterSky } from './waterLook'
import { WaterPicture } from './WaterPicture'
import { jetRings } from './waterRings'

/** The village fountain's water: the streams' paint in its stone bowl, ringed where the jets fall. */
export class FountainWater {
  /** Undefined on a map without the fountain. */
  static in(scene: Phaser.Scene, pieces: readonly Phaser.GameObjects.Image[]): FountainWater | undefined {
    const fountain = pieces.find((piece) => pieceNameOf(piece) === FOUNTAIN_PIECE)
    return fountain && new FountainWater(scene, fountain)
  }

  private readonly picture: WaterPicture
  private readonly jets: readonly { x: number; y: number }[]

  private constructor(scene: Phaser.Scene, fountain: Phaser.GameObjects.Image) {
    const { cutX, cutY, cutWidth, cutHeight, realWidth, realHeight, source } = fountain.frame
    const left = Math.round(fountain.x - fountain.originX * realWidth)
    const top = Math.round(fountain.y - fountain.originY * realHeight)
    const px = createPixelReader()(source.image as CanvasImageSource, cutX, cutY, cutWidth, cutHeight)
    this.jets = FOUNTAIN_JETS.map(({ x, y }) => ({ x: left + x, y: top + y }))
    const depth = fountain.depth + FOUNTAIN_WATER_OVER_PIECE
    this.picture = new WaterPicture(scene, readBowl(px, left, top, cutWidth, cutHeight), depth, WATER_KINDS.bowl)
  }

  /** Once a frame, after the light. */
  update(deltaMs: number, sky: WaterSky): void {
    this.picture.update(deltaMs, () => ({ sky, lamps: [], rings: jetRings(this.jets, this.picture.clock) }))
  }
}
