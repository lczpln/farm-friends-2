import type { Vec2 } from '@ff2/shared'
import { MOVE } from '../constants/edit'

/** A box on the screen (art px). */
export interface ScreenBox {
  left: number
  top: number
  right: number
  bottom: number
}

export interface ButtonRow {
  /** Between the two buttons. */
  middle: number
  row: number
  /** How much further down they clear the place the piece came from; none when they don't cover it. */
  aside: number
}

/**
 * Where the two buttons go: side by side under the piece in hand, whole on the screen, and past the dashed place it came
 * from when they would hide it (critic 2027-01-01), if the screen has room for that.
 */
export function buttonsAt(
  under: Vec2,
  from: ScreenBox | undefined,
  screen: { width: number; height: number },
  radius: number,
): ButtonRow {
  const gap = MOVE.gapPx
  const reach = 2 * radius + gap
  const middle = Math.max(reach, Math.min(screen.width - reach, under.x))
  const lowest = screen.height - radius - gap
  const row = Math.max(gap + radius, Math.min(lowest, under.y + radius + gap))
  if (!from) return { middle, row, aside: 0 }
  const isBeside = from.right <= middle - reach || from.left >= middle + reach
  const isAboveOrBelow = from.bottom <= row - radius || from.top >= row + radius
  const past = from.bottom + gap + radius
  return { middle, row, aside: isBeside || isAboveOrBelow || past > lowest ? 0 : past - row }
}
