import {
  FOOTPRINT_HALF_SIZE_TILES,
  isFacing,
  moveSpeedOn,
  type CollisionGrid,
  type MoveMessage,
  type StepBudget,
  type Vec2,
} from '@ff2/shared'

/** A walking player in a room's state (farm or village). */
export interface WalkerState {
  x: number
  y: number
  facing: string
  moving: boolean
  /** The horse they are on (#888), or '' on foot. */
  riding?: string
}

export type StepResult = 'moved' | 'refused' | 'ignored'

/**
 * A reported step: taken when the walking budget and the map allow it ('moved'), else 'refused' (the room puts the
 * player back); a malformed message is 'ignored'.
 */
export function applyMove(
  walker: WalkerState,
  message: unknown,
  collision: CollisionGrid,
  steps: StepBudget,
  now: number,
): StepResult {
  if (!isMove(message)) return 'ignored'
  const speed = moveSpeedOn(walker.riding)
  if (!steps.allow(collision, { x: walker.x, y: walker.y }, message, now, speed)) return 'refused'
  walker.x = message.x
  walker.y = message.y
  walker.moving = message.moving
  if (isFacing(message.facing)) walker.facing = message.facing
  return 'moved'
}

/** Whether a farmer fits on this point of the ground. */
export function isFreeSpot(grid: CollisionGrid, at: Vec2): boolean {
  return !grid.isSquareBlocked(at.x, at.y, FOOTPRINT_HALF_SIZE_TILES)
}

/** The free cell nearest to a point, up to `reach` cells away; undefined when there is none. */
export function nearestFreeSpot(grid: CollisionGrid, at: Vec2, reach: number): Vec2 | undefined {
  let best: Vec2 | undefined
  let bestDistance = Infinity
  for (let du = -reach; du <= reach; du++) {
    for (let dv = -reach; dv <= reach; dv++) {
      const spot = { x: Math.floor(at.x) + du + 0.5, y: Math.floor(at.y) + dv + 0.5 }
      const distance = Math.hypot(spot.x - at.x, spot.y - at.y)
      if (distance >= bestDistance || !isFreeSpot(grid, spot)) continue
      best = spot
      bestDistance = distance
    }
  }
  return best
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isMove(value: unknown): value is MoveMessage {
  return (
    isRecord(value) &&
    typeof value.x === 'number' &&
    typeof value.y === 'number' &&
    typeof value.facing === 'string' &&
    typeof value.moving === 'boolean'
  )
}

/** The number a client gives a command or a blow, counted from 1. */
export function isSeq(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}
