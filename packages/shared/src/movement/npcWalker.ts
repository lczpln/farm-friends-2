import { PATH_ARRIVAL_DISTANCE_TILES } from '../constants/movement'
import { facingOfTileDelta, type Facing } from '../iso/facing'
import { vec2, type Vec2 } from '../iso/vector'
import type { CollisionGrid } from '../collision/CollisionGrid'
import { findPath } from '../pathfinding/findPath'

/** Where a walker stands and faces (an NPC's schema fields, or a plain object in tests). */
export interface WalkerBody {
  x: number
  y: number
  facing: string
}

/**
 * Walks a body through a list of goals on a collision grid, pathfinding each leg as it starts: the village people and
 * Danilo on the farm share it.
 */
export class NpcWalker {
  /** Points still to reach, the next first. */
  private goals: Vec2[] = []
  private path: Vec2[] = []

  constructor(
    private readonly grid: CollisionGrid,
    private readonly speedTilesPerSecond: number,
  ) {}

  /** Sets off for these points in order (replacing any walk under way). */
  setOff(goals: readonly Vec2[]): void {
    this.goals = goals.map((goal) => vec2(goal.x, goal.y))
    this.path = []
  }

  get walking(): boolean {
    return this.goals.length > 0
  }

  /** Moves the body along for deltaMs. Returns true when it reached its last goal on this step. */
  step(body: WalkerBody, deltaMs: number, fallbackFacing: Facing): boolean {
    if (this.goals.length === 0) return false
    let budget = (this.speedTilesPerSecond * deltaMs) / 1000
    while (budget > 0 && this.goals.length > 0) {
      if (this.path.length === 0) {
        this.path = findPath(this.grid, body, this.goals[0]!)
        // Nowhere to go (a goal walled in): give the leg up rather than stand trying.
        if (this.path.length === 0) this.path = [this.goals[0]!]
      }
      const next = this.path[0]!
      const du = next.x - body.x
      const dv = next.y - body.y
      const distance = Math.hypot(du, dv)
      if (distance > 0) body.facing = facingOfTileDelta(du, dv, fallbackFacing)
      if (distance <= budget + PATH_ARRIVAL_DISTANCE_TILES) {
        body.x = next.x
        body.y = next.y
        budget -= distance
        this.path.shift()
        if (this.path.length === 0) this.goals.shift()
        continue
      }
      body.x += (du / distance) * budget
      body.y += (dv / distance) * budget
      budget = 0
    }
    return this.goals.length === 0
  }
}
