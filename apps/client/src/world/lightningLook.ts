import { BOLT } from '../constants/weather'

/** Points of a line, x then y, one after another. */
export type BoltLine = number[]

/** The light at `ms` after the strike (0..1 of its peak): straight lines between the curve's points, 0 past its end. */
export function flashShareAt(curve: readonly (readonly [number, number])[], ms: number): number {
  for (let n = 1; n < curve.length; n++) {
    const [from, start] = curve[n - 1]!
    const [to, end] = curve[n]!
    if (ms < to) return start + ((end - start) * Math.max(0, ms - from)) / (to - from)
  }
  return 0
}

/** A bolt from (fromX, fromY) down to (toX, toY): the trunk first, then its branches. `random` gives [0, 1). */
export function boltLines(fromX: number, fromY: number, toX: number, toY: number, random: () => number): BoltLine[] {
  const steps = Math.max(2, Math.round(Math.abs(toY - fromY) / BOLT.stepPx))
  const trunk: BoltLine = [fromX, fromY]
  const lines = [trunk]
  const swing = () => (random() * 2 - 1) * BOLT.swingPx
  for (let n = 1; n < steps; n++) {
    const x = fromX + ((toX - fromX) * n) / steps + swing()
    const y = fromY + ((toY - fromY) * n) / steps
    trunk.push(x, y)
    if (random() < BOLT.branchChance) lines.push(branchFrom(x, y, swing))
  }
  trunk.push(toX, toY)
  return lines
}

/** A branch leaves the trunk to one side and dies out after BOLT.branchSteps. */
function branchFrom(x: number, y: number, swing: () => number): BoltLine {
  const side = Math.sign(swing()) || 1
  const branch: BoltLine = [x, y]
  let [atX, atY] = [x, y]
  for (let n = 0; n < BOLT.branchSteps; n++) {
    atX += side * BOLT.stepPx * 0.7 + swing() * 0.6
    atY += BOLT.stepPx * 0.7
    branch.push(atX, atY)
  }
  return branch
}
