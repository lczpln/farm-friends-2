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

/** The ground a horse may tread and wait on. Client and server ask with the same one, so both find the same spot. */
export interface HorseGround {
  /** What blocks a horse: on some maps feet go further than it does (the river's stepping stones). */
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

/** Of two sides about as near what one gets off for, the one in sight wins: so much of a tile for each nearer the viewer. */
const SEEN_COUNTS = 0.5
const QUARTER_TURN = 2
const HALF_TURN = 4
/** Round the horse's back: by its tail on either side, then straight behind it. */
const BACK_TURNS = [3, -3, HALF_TURN] as const
const SIDES_FROM_THE_FRONT = [0, 1, -1, 2, -2, 3, -3, HALF_TURN] as const
/** Beside somebody on the screen a horse is seen whole; below them it hides them, above them they hide it. */
const SIDES_IN_SIGHT: readonly Facing[] = [
  'right',
  'left',
  'down-right',
  'down-left',
  'up-right',
  'up-left',
  'down',
  'up',
]

/** Whether a horse may be left at this point of the ground. */
export function canHorseWait({ grid, gardens = [], others = [] }: HorseGround, { x, y }: Vec2): boolean {
  const r = HORSE_HALF_SIZE_TILES
  if (grid.isSquareBlocked(x, y, r)) return false
  if (gardens.some(({ u0, v0, u1, v1 }) => x > u0 - r && x < u1 + r && y > v0 - r && y < v1 + r)) return false
  return !others.some((other) => Math.hypot(other.x - x, other.y - y) < HORSES_APART_TILES)
}

/**
 * The spot itself, or the first one a horse finds walking off from it; the spot again when there is none near. From
 * where no horse treads, the nearest ground where one may wait.
 */
export function nearestHorseSpot(ground: HorseGround, from: Vec2): Vec2 {
  if (canHorseWait(ground, from)) return vec2(from.x, from.y)
  const found = ground.grid.isBlockedAt(from.x, from.y)
    ? nearestGround(ground, from)
    : nearestWalkable(ground.grid, from, HORSE_WALK_OFF_TILES, (at) => canHorseWait(ground, at))
  return found ?? vec2(from.x, from.y)
}

function nearestGround(ground: HorseGround, from: Vec2): Vec2 | undefined {
  const { grid } = ground
  let nearest: Vec2 | undefined
  let nearestTiles = Infinity
  for (let row = 0; row < grid.rows; row++) {
    for (let column = 0; column < grid.columns; column++) {
      const at = vec2(grid.cellCentre(column), grid.cellCentre(row))
      const tiles = Math.hypot(at.x - from.x, at.y - from.y)
      if (tiles >= nearestTiles || !canHorseWait(ground, at)) continue
      nearest = at
      nearestTiles = tiles
    }
  }
  return nearest
}

/** Whether a horse here would step on ground that only feet may tread. `feet`: what blocks who walks. */
export function isOnlyForFeet({ grid }: HorseGround, feet: CollisionGrid, { x, y }: Vec2): boolean {
  if (feet === grid) return false
  const r = HORSE_HALF_SIZE_TILES
  for (let row = grid.cellOf(y - r); row <= grid.cellOf(y + r); row++) {
    for (let column = grid.cellOf(x - r); column <= grid.cellOf(x + r); column++) {
      if (grid.isCellBlocked(column, row) && !feet.isCellBlocked(column, row)) return true
    }
  }
  return false
}

/** Where a called horse comes to a halt: before whoever called it, else on another side of them, else the nearest place. */
export function calledHorseSpot(ground: HorseGround, caller: Vec2, facing: Facing): Vec2 {
  const sides = SIDES_FROM_THE_FRONT.map((eighths) => turnedFacing(facing, eighths))
  return freeSideOf(ground, caller, sides) ?? nearestHorseSpot(ground, caller)
}

/** Where a horse brought out for somebody stops: beside them, where they see it best, else wherever there is room in the yard. */
export function broughtHorseSpot(ground: HorseGround, rider: Vec2, yard: Vec2): Vec2 {
  return freeSideOf(ground, rider, SIDES_IN_SIGHT) ?? nearestHorseSpot(ground, yard)
}

/** The first of these sides of a point where a horse may wait, with nothing in between. */
function freeSideOf(ground: HorseGround, { x, y }: Vec2, sides: readonly Facing[]): Vec2 | undefined {
  const direction = vec2()
  for (const side of sides) {
    tileDirectionOf(side, direction)
    const at = vec2(x + direction.x * CALLED_HORSE_TILES, y + direction.y * CALLED_HORSE_TILES)
    if (canHorseWait(ground, at) && isLineClear(ground.grid, { x, y }, at)) return at
  }
  return undefined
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
 * Beside the horse: the side nearer the viewer, so the farmer is seen coming down, or that of what they get off for.
 * With no room there, wherever round its back is nearest the viewer: straight behind it the horse hides them, as if they
 * had never got off.
 */
function stepDownSpot(grid: CollisionGrid, horse: Vec2, facing: Facing, towards?: Vec2): Vec2 {
  const at = (eighths: number): Vec2 => {
    const direction = tileDirectionOf(turnedFacing(facing, eighths), vec2())
    return vec2(horse.x + direction.x * STEP_DOWN_TILES, horse.y + direction.y * STEP_DOWN_TILES)
  }
  const depth = ({ x, y }: Vec2) => -(x + y)
  const farness = (spot: Vec2) =>
    (towards ? Math.hypot(towards.x - spot.x, towards.y - spot.y) : 0) + depth(spot) * SEEN_COUNTS
  const sides = [at(QUARTER_TURN), at(-QUARTER_TURN)].sort((a, b) => farness(a) - farness(b))
  const roundBack = [...sides, ...BACK_TURNS.map(at)].sort((a, b) => depth(a) - depth(b))
  return [sides[0]!, ...roundBack].find((spot) => isLineClear(grid, horse, spot)) ?? vec2(horse.x, horse.y)
}
