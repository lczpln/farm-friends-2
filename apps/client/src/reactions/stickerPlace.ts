import type { Vec2 } from '@ff2/shared'
import { STICKER } from '../constants/reactions'

/** How big a sticker is so long after it came up (ms); 0 once it is gone. */
export function stickerScale(ageMs: number): number {
  const { ms, enters, leaves } = STICKER
  if (ageMs >= ms) return 0
  const entering = enters.scales[Math.floor(ageMs / enters.stepMs)]
  if (entering !== undefined) return entering
  const leavingFrom = ms - leaves.scales.length * leaves.stepMs
  return ageMs < leavingFrom ? 1 : leaves.scales[Math.floor((ageMs - leavingFrom) / leaves.stepMs)]!
}

/** How far aside each sticker goes (px) so that no two standing side by side hide each other; `feet`: where each belongs. */
export function stepsAside(feet: readonly Readonly<Vec2>[]): number[] {
  const { x: wide, y: high } = STICKER.apart
  const order = feet.map((_, i) => i).sort((a, b) => feet[a]!.x - feet[b]!.x || a - b)
  const placed: { x: number; y: number }[] = []
  const aside = feet.map(() => 0)
  let group: number[] = []
  const settle = () => {
    // The whole row keeps its middle over its people.
    const drift = group.reduce((sum, i) => sum + aside[i]!, 0) / Math.max(1, group.length)
    for (const i of group) aside[i] = Math.round(aside[i]! - drift)
    group = []
  }
  for (const i of order) {
    const { x, y } = feet[i]!
    const near = placed.filter((other) => Math.abs(other.y - y) < high).map((other) => other.x + wide)
    const at = Math.max(x, ...near)
    if (at === x) settle()
    aside[i] = at - x
    group.push(i)
    placed.push({ x: at, y })
  }
  settle()
  return aside
}
