import { TOUCH_FEEDBACK } from '../../constants/ui'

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
