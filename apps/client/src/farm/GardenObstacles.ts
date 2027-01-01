import type { InGardensWay, MapPiece } from '@ff2/shared'
import type Phaser from 'phaser'
import { GARDEN_GATE } from '../constants/gardenGate'
import { TapOutline } from '../interaction/TapOutline'
import type { FarmFence } from './fence/FarmFence'

interface GardenObstaclesParts {
  scene: Phaser.Scene
  /** The image of a piece of the farm. */
  imageOf: (pieceId: MapPiece['id']) => Phaser.GameObjects.Image | undefined
  fence: () => FarmFence
  farmer: () => Phaser.Types.Math.Vector2Like
  lookAt: (x: number, y: number) => void
}

/** Points at what keeps a garden from growing: the view goes to the nearest of them and a rim lights them all up for a while. */
export class GardenObstacles {
  private readonly outline: TapOutline
  private timer: Phaser.Time.TimerEvent | undefined

  constructor(private readonly p: GardenObstaclesParts) {
    this.outline = new TapOutline(p.scene)
  }

  /** False when none of them is something the owner can see and move. */
  show({ pieces, fence }: InGardensWay): boolean {
    const images = [...pieces.map(this.p.imageOf), ...fence.map((run) => this.p.fence().imageOf(run))].filter(
      (image) => image !== undefined,
    )
    if (!images.length) return false
    const farmer = this.p.farmer()
    const away = ({ x, y }: Phaser.GameObjects.Image) => Math.hypot(x - farmer.x!, y - farmer.y!)
    const nearest = images.reduce((near, image) => (away(image) < away(near) ? image : near))
    this.p.lookAt(nearest.x, nearest.y)
    this.outline.show({ images })
    this.timer?.remove()
    this.timer = this.p.scene.time.delayedCall(GARDEN_GATE.inTheWayMs, () => this.outline.hide())
    return true
  }
}
