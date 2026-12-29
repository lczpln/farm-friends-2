import type { CollisionGrid } from '../collision/CollisionGrid'
import {
  CALLED_HORSE_TILES,
  HORSE_HALF_SIZE_TILES,
  HORSE_WALK_OFF_TILES,
  HORSES_APART_TILES,
  STEP_DOWN_TILES,
} from '../constants/horses'
import type { FenceLines } from '../farming/gardenFence'
import { tileDirectionOf, turnedFacing, type Facing } from '../iso/facing'
import { vec2, type Vec2 } from '../iso/vector'
import { isLineClear } from '../pathfinding/findPath'
import { nearestWalkable } from '../pathfinding/reachable'

/** The ground a horse may wait on. Client and server ask with the same one, so both find the same spot. */
export interface HorseGround {
  grid: CollisionGrid
  /** The fenced gardens: a horse is ridden through one, but never left in it. */
  gardens?: readonly FenceLines[]
  /** The other horses waiting there. */
  others?: readonly Vec2[]
}

/** Where everyone stands once somebody got off. */
export interface GotOff {
  horse: Vec2
  farmer: Vec2
}

const QUARTER_TURN = 2
const HALF_TURN = 4
const SIDES_FROM_THE_FRONT = [0, 1, -1, 2, -2, 3, -3, HALF_TURN] as const

/** Whether a horse may be left at this point of the ground. */
export function canHorseWait({ grid, gardens = [], others = [] }: HorseGround, { x, y }: Vec2): boolean {
  const r = HORSE_HALF_SIZE_TILES
  if (grid.isSquareBlocked(x, y, r)) return false
  if (gardens.some(({ u0, v0, u1, v1 }) => x > u0 - r && x < u1 + r && y > v0 - r && y < v1 + r)) return false
  return !others.some((other) => Math.hypot(other.x - x, other.y - y) < HORSES_APART_TILES)
}

/** The spot itself, or the first one a horse finds walking off from it; the spot again when there is none near. */
export function nearestHorseSpot(ground: HorseGround, from: Vec2): Vec2 {
  if (canHorseWait(ground, from)) return vec2(from.x, from.y)
  const found = nearestWalkable(ground.grid, from, HORSE_WALK_OFF_TILES, (at) => canHorseWait(ground, at))
  return found ?? vec2(from.x, from.y)
}

/** Where a called horse comes to a halt: before whoever called it, else on another side of them, else the nearest place. */
export function calledHorseSpot(ground: HorseGround, caller: Vec2, facing: Facing): Vec2 {
  for (const eighths of SIDES_FROM_THE_FRONT) {
    const direction = tileDirectionOf(turnedFacing(facing, eighths), vec2())
    const at = vec2(caller.x + direction.x * CALLED_HORSE_TILES, caller.y + direction.y * CALLED_HORSE_TILES)
    if (canHorseWait(ground, at) && isLineClear(ground.grid, caller, at)) return at
  }
  return nearestHorseSpot(ground, caller)
}

/**
 * Getting off at `at`: the horse stays there and the farmer lands beside it. Where it may not wait (in the garden) the
 * farmer stays and it walks off to the nearest place. `towards`: what they get off for, on whose side they land.
 */
export function getOff(ground: HorseGround, at: Vec2, facing: Facing, towards?: Vec2): GotOff {
  const horse = nearestHorseSpot(ground, at)
  const moved = horse.x !== at.x || horse.y !== at.y
  return { horse, farmer: moved ? vec2(at.x, at.y) : stepDownSpot(ground.grid, horse, facing, towards) }
}

/**
 * Beside the horse: the side of what they get off for or, for nothing in particular, the one nearer the viewer, so the
 * farmer is seen coming down; then the other, then behind.
 */
function stepDownSpot(grid: CollisionGrid, horse: Vec2, facing: Facing, towards?: Vec2): Vec2 {
  const beside = (eighths: number): Vec2 => {
    const direction = tileDirectionOf(turnedFacing(facing, eighths), vec2())
    return vec2(horse.x + direction.x * STEP_DOWN_TILES, horse.y + direction.y * STEP_DOWN_TILES)
  }
  const farness = ({ x, y }: Vec2) => (towards ? Math.hypot(towards.x - x, towards.y - y) : -(x + y))
  const sides = [beside(QUARTER_TURN), beside(-QUARTER_TURN)].sort((a, b) => farness(a) - farness(b))
  const free = [...sides, beside(HALF_TURN)].find((spot) => isLineClear(grid, horse, spot))
  return free ?? vec2(horse.x, horse.y)
}
