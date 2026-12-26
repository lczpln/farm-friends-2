import { FLOAT_LABEL, TOUCH_FEEDBACK } from '../../constants/ui'
import type { Box } from '../../names/nameBox'

export interface ScreenSize {
  width: number
  height: number
}

/**
 * Where the answer to a touch at `touched` starts (screen px): lifted above the finger, pulled a little towards the
 * screen's middle, and kept inside the screen (audit 01, 3.3). Every touch feedback (a harvest flying to the bag,
 * its stars, "+XP", energy spent) starts here, so the thumb never hides it.
 */
export function aboveTouch(touched: { x: number; y: number }, screen: ScreenSize): { x: number; y: number } {
  const { lift, inward, margin } = TOUCH_FEEDBACK
  const towardsMiddle = Math.sign(screen.width / 2 - touched.x) * inward
  return {
    x: Math.round(clamp(touched.x + towardsMiddle, margin, screen.width - margin)),
    y: Math.round(clamp(touched.y - lift, margin, screen.height - margin)),
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * Keeps an answer off the farmer's face (critic r2): when it starts near him sideways and lower than his head, it
 * moves up to stand whole over his head. `farmer` is his middle and the top of his head on the screen.
 */
export function clearOfFarmer(
  point: { x: number; y: number },
  farmer: { x: number; headTop: number },
): { x: number; y: number } {
  const { overHead, nearFarmer, label } = TOUCH_FEEDBACK
  if (Math.abs(point.x - farmer.x) >= nearFarmer) return point
  return { x: point.x, y: Math.min(point.y, Math.round(farmer.headTop - overHead - label.halfHeight)) }
}

/**
 * Keeps an answer off what hangs there for a finger (px of the screen): "-2" on a number is a blur, and on a bubble's X
 * it hides what one is about to tap (critic). It starts over each one it would cross as it rises, unless they leave no
 * room above them.
 */
export function clearOfTargets(point: { x: number; y: number }, targets: readonly Box[]): { x: number; y: number } {
  const { label, margin } = TOUCH_FEEDBACK
  const crossedFrom = (y: number): Box | undefined =>
    targets.find(
      (target) =>
        point.x + label.halfWidth > target.left &&
        point.x - label.halfWidth < target.right &&
        y + label.halfHeight > target.top &&
        y - label.halfHeight - FLOAT_LABEL.rise < target.bottom,
    )
  let y = point.y
  let crossed = crossedFrom(y)
  while (crossed) {
    y = Math.floor(crossed.top - label.gap - label.halfHeight)
    crossed = crossedFrom(y)
  }
  return y < margin ? point : { x: point.x, y }
}
