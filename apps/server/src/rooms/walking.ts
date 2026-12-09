import { isFacing, type CollisionGrid, type MoveMessage, type StepBudget } from '@ff2/shared'

/** A walking player in a room's state (farm or village). */
export interface WalkerState {
  x: number
  y: number
  facing: string
  moving: boolean
}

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
): 'moved' | 'refused' | 'ignored' {
  if (!isMove(message)) return 'ignored'
  if (!steps.allow(collision, { x: walker.x, y: walker.y }, message, now)) return 'refused'
  walker.x = message.x
  walker.y = message.y
  walker.moving = message.moving
  if (isFacing(message.facing)) walker.facing = message.facing
  return 'moved'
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
