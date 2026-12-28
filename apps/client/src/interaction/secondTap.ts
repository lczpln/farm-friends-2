import { DOUBLE_TAP_MS } from '../constants/interaction'
import type { BubbleOption } from './Interactable'

/**
 * Whether a tap on a bubble came too soon to be an answer: the one that asks for a second tap opens under the finger,
 * so a double tap, which players use to harvest, would go through it unread (critic 2026-12-28).
 */
export function isTooSoon({ confirmed }: Pick<BubbleOption, 'confirmed'>, openForMs: number): boolean {
  return confirmed === true && openForMs <= DOUBLE_TAP_MS
}
