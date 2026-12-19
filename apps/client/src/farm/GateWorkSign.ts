import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { GATE_WORK_SIGN as SIGN } from '../constants/friends'

/** The visitor's hanging board (#255). Pass the two leaves from Interactions.gatesOf, as for GateArrival. */
export class GateWorkSign {
  private image?: Phaser.GameObjects.Image
  private hiding = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly gates: readonly Phaser.GameObjects.Image[],
  ) {}

  show(): void {
    const [left, right] = this.gates
    if (!left || !right || (this.image && !this.hiding)) return
    const x = (left.x + right.x) / 2
    const y = (left.y + right.y) / 2
    if (!this.image) {
      const board = this.scene.add.image(x, y, PIECES_ATLAS_KEY, SIGN.frame)
      // The atlas pivot aligns with the gate's foot. Rotate about the ropes without moving the resting board.
      board.setOrigin(board.originX + SIGN.hingeX / board.width, board.originY + SIGN.hingeY / board.height)
      this.image = board.setDepth(Math.max(left.depth, right.depth))
    } else {
      this.scene.tweens.killTweensOf(this.image)
    }
    this.hiding = false
    this.image
      .setPosition(x + SIGN.hingeX, y + SIGN.hingeY)
      .setAlpha(1)
      .setAngle(SIGN.fromDegrees)
    this.scene.tweens.add({ targets: this.image, angle: 0, duration: SIGN.swingMs, ease: 'Back.easeOut' })
  }

  hide(): void {
    const board = this.image
    if (!board || this.hiding) return
    this.hiding = true
    this.scene.tweens.killTweensOf(board)
    this.scene.tweens.add({
      targets: board,
      y: board.y - SIGN.lift,
      alpha: 0,
      duration: SIGN.liftMs,
      onComplete: () => {
        board.destroy()
        this.image = undefined
        this.hiding = false
      },
    })
  }
}
