import { findPath, tileToWorld, vec2, type CollisionGrid, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { WALK_TARGET_KEY } from '../constants/assets'
import { CAMERA_FOLLOW_LERP } from '../constants/camera'
import { DEPTH } from '../constants/depth'
import type { Player } from '../entities/Player'
import type { KeyboardDirection } from '../input/KeyboardDirection'

/**
 * Moves the player on a map, the same way in every scene: walk orders along a path around obstacles (with the
 * target marker), keyboard walking, an action run on arrival, and the camera following the player again whenever
 * they walk (a pan stops it).
 */
export class WorldWalker {
  private readonly walkTarget: Phaser.GameObjects.Image
  private onArrival: (() => void) | undefined
  private following = false
  private readonly keyDirection = vec2()
  private readonly scratch = vec2()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly player: Player,
    private readonly collision: CollisionGrid,
    private readonly keyboard: KeyboardDirection | undefined,
    /** Called when the keyboard takes over (a scene drops queued work then). */
    private readonly onManualMove: () => void = () => {},
  ) {
    this.walkTarget = scene.add.image(0, 0, WALK_TARGET_KEY).setDepth(DEPTH.groundMarkers).setVisible(false)
  }

  /** Walks the player to a ground point (tiles) along a path; false when there is no way there. */
  walkTo(u: number, v: number, onArrival?: () => void): boolean {
    this.onArrival = onArrival
    const path = findPath(this.collision, this.player.position, vec2(u, v))
    if (path.length === 0) {
      this.onArrival = undefined
      return false
    }
    this.player.walkPath(path)
    this.follow()
    const destination = path[path.length - 1]!
    tileToWorld(destination.x, destination.y, this.scratch)
    this.walkTarget.setPosition(this.scratch.x, this.scratch.y).setVisible(true)
    return true
  }

  /** Drops the action waiting for the end of the walk. */
  cancelArrival(): void {
    this.onArrival = undefined
  }

  /** One frame: keyboard or path walking, then the arrival action once the path is done. */
  update(deltaMs: number): void {
    if (this.keyboard) this.keyboard.read(this.keyDirection)
    if (this.keyDirection.x !== 0 || this.keyDirection.y !== 0) {
      this.follow()
      this.onArrival = undefined
      this.onManualMove()
    }
    this.player.update(deltaMs, this.keyDirection.x, this.keyDirection.y)
    if (this.player.isWalkingPath) return
    if (this.walkTarget.visible) this.walkTarget.setVisible(false)
    if (this.onArrival) {
      const arrived = this.onArrival
      this.onArrival = undefined
      arrived()
    }
  }

  /** On arriving: the camera starts framed on the player (no slide from the map's corner), then follows. */
  snapCamera(): void {
    this.scene.cameras.main.centerOn(this.player.sprite.x, this.player.sprite.y)
    this.follow()
  }

  /** The camera follows the player again after a pan, as soon as the player walks. */
  follow(): void {
    if (this.following) return
    this.following = true
    this.scene.cameras.main.startFollow(this.player.sprite, true, CAMERA_FOLLOW_LERP, CAMERA_FOLLOW_LERP)
  }

  stopFollowing(): void {
    this.scene.cameras.main.stopFollow()
    this.following = false
  }

  get position(): Vec2 {
    return this.player.position
  }
}
