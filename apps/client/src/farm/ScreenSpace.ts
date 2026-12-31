import { estufaOf } from './plotSpace'
import { FARM_PIECE, tileToWorld, vec2, type GameMap } from '@ff2/shared'
import type Phaser from 'phaser'
import { FARMER_HEAD_ABOVE_FOOT } from '../constants/character'
import type { Box } from '../names/nameBox'

/** A cell's middle, as a share of the cell. */
const CELL_CENTRE = 0.5

export type ScreenPoint = { x: number; y: number }

/** Where things on the farm are on the screen (screen-fixed UI coordinates), for effects and feedback that start there. */
export class ScreenSpace {
  private readonly scratch = vec2()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: GameMap,
    private readonly farmer: () => { x: number; y: number },
  ) {}

  /** A world point on the screen. */
  toScreen(world: ScreenPoint): ScreenPoint {
    const camera = this.scene.cameras.main
    const view = camera.worldView
    return { x: (world.x - view.x) * camera.zoom, y: (world.y - view.y) * camera.zoom }
  }

  /** Boxes of the world on the screen. */
  boxesToScreen(boxes: readonly Box[]): Box[] {
    return boxes.map(({ left, top, right, bottom }) => {
      const from = this.toScreen({ x: left, y: top })
      const to = this.toScreen({ x: right, y: bottom })
      return { left: from.x, top: from.y, right: to.x, bottom: to.y }
    })
  }

  /** The farmer's middle and the top of their head on the screen. */
  farmerOnScreen(): { x: number; headTop: number } {
    const foot = this.toScreen(this.farmer())
    return { x: foot.x, headTop: foot.y - FARMER_HEAD_ABOVE_FOOT * this.scene.cameras.main.zoom }
  }

  /** The top middle of a sprite in the world on the screen: answers about a thing start above all of it. */
  topOf(image: Phaser.GameObjects.Image): ScreenPoint {
    return this.toScreen({ x: image.x, y: image.y - image.displayHeight * image.originY })
  }

  /** A cell's middle on the screen. */
  cellOnScreen(u: number, v: number): ScreenPoint {
    const scale = estufaOf(this.scene)?.scale ?? 1
    return this.toScreen(tileToWorld((u + CELL_CENTRE) * scale, (v + CELL_CENTRE) * scale, this.scratch))
  }

  /** Payout coins rise from the shipping box when it is on screen, else from the top middle of the screen. */
  payoutFrom(): ScreenPoint {
    const { width, height } = this.scene.scale
    const box = this.map.pieces.find((p) => p.piece === FARM_PIECE.shippingBox)
    const top = { x: width / 2, y: 0 }
    if (!box) return top
    const at = this.toScreen(tileToWorld(box.position.x, box.position.y, vec2()))
    const onScreen = at.x >= 0 && at.y >= 0 && at.x <= width && at.y <= height
    return onScreen ? at : top
  }
}
