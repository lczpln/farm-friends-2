import { tileToWorld, vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { groundMarkTexture, markBox, type GroundMarkLook } from './groundMark'
import type { GroundCell } from './moveCells'
import { MOVE, MOVE_MARK } from '../constants/edit'
import { WORK_MARK_SHAPE } from '../constants/interaction'
import { crossesBody, type GroundBox } from '../world/depth'

export interface MoveMarksParts {
  scene: Phaser.Scene
  /** The ground the piece takes at a place (tiles). */
  cellsAt: (position: Vec2) => GroundCell[]
  /** Where it was picked up; none for a new one. */
  from: Vec2 | undefined
  /** Who stands about (tiles). */
  people: () => Iterable<Vec2>
  depths: {
    /** Over all that stands there, so the place is seen through it. */
    raised: number
    /** Under everybody's feet. */
    ground: number
  }
}

/**
 * The marks on the ground under what is in hand: where it would stand now, and where it came from. The one of now lies
 * on the ground and has a copy over all that stands there and over the night, which fades out while somebody stands in
 * it: nobody is painted over (critic: it hid the farmer's legs).
 */
export class MoveMarks {
  /** The ground it came from (world px). */
  readonly fromBox: GroundBox | undefined
  private readonly from: Phaser.GameObjects.Image
  private readonly onGround: Phaser.GameObjects.Image
  private readonly raised: Phaser.GameObjects.Image
  private readonly pulse: Phaser.Tweens.Tween
  private readonly glow = { alpha: MOVE.faint }
  private readonly foot = vec2()
  private cells: readonly GroundBox[] = []
  /** How much of the raised copy shows (0..1). */
  private raisedShare = 1

  constructor(private readonly p: MoveMarksParts) {
    const { scene, from, depths } = p
    this.from = this.addMark(depths.ground).setVisible(!!from)
    this.fromBox = from && this.lay(this.from, from, MOVE_MARK.old)
    this.onGround = this.addMark(depths.ground)
    this.raised = this.addMark(depths.raised)
    this.pulse = scene.tweens.add({
      targets: this.glow,
      alpha: MOVE.bright,
      duration: MOVE.pulseMs / 2,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
  }

  /** Marks the ground it takes at a place (tiles); returns where that is (world px). */
  show(position: Vec2, isFree: boolean): GroundBox {
    const look = isFree ? MOVE_MARK.valid : MOVE_MARK.blocked
    this.cells = this.p.cellsAt(position).map((cell) => markBox([cell]))
    this.lay(this.onGround, position, look)
    return this.lay(this.raised, position, look)
  }

  /** Once a frame. */
  update(deltaMs: number): void {
    const most = deltaMs / MOVE.underPeopleMs
    this.raisedShare = Math.max(0, Math.min(1, this.raisedShare + (this.isUnderSomebody() ? -most : most)))
    this.onGround.setAlpha(this.glow.alpha)
    this.raised.setAlpha(this.glow.alpha * this.raisedShare)
  }

  /** It is on its way down: only the place it came from is still shown. */
  end(): void {
    this.pulse.stop()
    this.onGround.setVisible(false)
    this.raised.setVisible(false)
  }

  destroy(): void {
    this.onGround.destroy()
    this.raised.destroy()
    this.from.destroy()
  }

  private isUnderSomebody(): boolean {
    for (const { x, y } of this.p.people()) {
      const foot = tileToWorld(x, y, this.foot)
      if (this.cells.some((cell) => crossesBody(cell, foot))) return true
    }
    return false
  }

  private addMark(depth: number): Phaser.GameObjects.Image {
    return this.p.scene.add.image(0, 0, MOVE_MARK.old.key).setOrigin(0).setDepth(depth)
  }

  private lay(mark: Phaser.GameObjects.Image, position: Vec2, look: GroundMarkLook): GroundBox {
    const cells = this.p.cellsAt(position)
    const box = markBox(cells)
    mark.setTexture(groundMarkTexture(this.p.scene, cells, box, look, WORK_MARK_SHAPE)).setPosition(box.left, box.top)
    return box
  }
}
