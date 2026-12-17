import { TOOL_CHIP } from '../../constants/hud'

/**
 * How many drops the chip shows for the can and how many are full (critic, #401 r1): one per charge while the can holds
 * at most TOOL_CHIP.maxDrops, else each drop stands for an equal share of the charges, full while any of it is left.
 */
export function dropCounts(left: number, max: number): { shown: number; full: number } {
  if (max <= 0) return { shown: 0, full: 0 }
  const perDrop = Math.ceil(max / TOOL_CHIP.maxDrops)
  return { shown: Math.ceil(max / perDrop), full: Math.min(Math.ceil(max / perDrop), Math.ceil(left / perDrop)) }
}
