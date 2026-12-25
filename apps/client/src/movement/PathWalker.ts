import { moveWithCollision, PATH_ARRIVAL_DISTANCE_TILES, type CollisionGrid, type Vec2 } from '@ff2/shared'

/** Below this fraction of the intended step, the walker counts as stuck and drops its path. */
const STUCK_PROGRESS_RATIO = 0.1

/**
 * Follows a list of ground waypoints at a given speed, sliding on collisions like free walking does.
 * Allocates nothing per step.
 */
export class PathWalker {
  private waypoints: readonly Vec2[] = []
  private index = 0

  get isWalking(): boolean {
    return this.index < this.waypoints.length
  }

  /** The final waypoint, if walking. */
  get destination(): Vec2 | undefined {
    return this.isWalking ? this.waypoints[this.waypoints.length - 1] : undefined
  }

  /** Tiles left of the way from `position`, 0 when not walking. */
  leftFrom(position: Vec2): number {
    let left = 0
    let from = position
    for (let i = this.index; i < this.waypoints.length; i++) {
      const to = this.waypoints[i]!
      left += Math.hypot(to.x - from.x, to.y - from.y)
      from = to
    }
    return left
  }

  follow(waypoints: readonly Vec2[]): void {
    this.waypoints = waypoints
    this.index = 0
  }

  stop(): void {
    this.waypoints = []
    this.index = 0
  }

  /**
   * Moves `position` up to `distance` tiles along the path. Writes the movement made into `moved`
   * (for facing and animation) and returns whether the walker is still walking.
   */
  step(grid: CollisionGrid, position: Vec2, distance: number, moved: Vec2): boolean {
    moved.x = 0
    moved.y = 0
    let remaining = distance
    while (remaining > 0 && this.isWalking) {
      const target = this.waypoints[this.index]!
      const toTargetU = target.x - position.x
      const toTargetV = target.y - position.y
      const toTarget = Math.hypot(toTargetU, toTargetV)
      if (toTarget <= PATH_ARRIVAL_DISTANCE_TILES) {
        this.index++
        continue
      }
      const travel = Math.min(remaining, toTarget)
      const startU = position.x
      const startV = position.y
      moveWithCollision(grid, position, (toTargetU / toTarget) * travel, (toTargetV / toTarget) * travel)
      const progressed = Math.hypot(position.x - startU, position.y - startV)
      moved.x += position.x - startU
      moved.y += position.y - startV
      if (progressed < travel * STUCK_PROGRESS_RATIO) {
        this.stop()
        break
      }
      remaining -= travel
    }
    return this.isWalking
  }
}
