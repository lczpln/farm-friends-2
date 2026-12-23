import { vec2, worldToTile } from '@ff2/shared'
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
    if (random() < BOLT.branchChance) lines.push(branchFrom(x, y, random))
  }
  trunk.push(toX, toY)
  return lines
}

/** A branch leaves the trunk to one side and dies out after a few breaks. */
function branchFrom(x: number, y: number, random: () => number): BoltLine {
  const side = random() < 0.5 ? -1 : 1
  const { min, max } = BOLT.branchSteps
  const steps = min + Math.floor(random() * (max - min + 1))
  const branch: BoltLine = [x, y]
  let [atX, atY] = [x, y]
  for (let n = 0; n < steps; n++) {
    atX += side * BOLT.stepPx * random() * 1.4
    atY += BOLT.stepPx * (0.3 + random() * 0.6)
    branch.push(atX, atY)
  }
  return branch
}

/** A point in world px: somebody's foot, or a piece's. */
export interface Foot {
  readonly x: number
  readonly y: number
}

/** A standing piece as a bolt sees it: its foot and the rectangle its picture takes. */
export interface BoltPiece extends Foot {
  left: number
  right: number
  top: number
  bottom: number
}

/** Ground tiles between two world points. */
export function tilesBetween(a: Foot, b: Foot): number {
  const at = worldToTile(a.x - b.x, a.y - b.y, vec2())
  const origin = worldToTile(0, 0, vec2())
  return Math.hypot(at.x - origin.x, at.y - origin.y)
}

/** Whether a bolt may strike here: in sight (no piece's picture over it), clear of pieces and away from people. */
export function isOpenSpot(spot: Foot, pieces: readonly BoltPiece[], people: readonly Foot[]): boolean {
  if (people.some((foot) => tilesBetween(spot, foot) < BOLT.peopleTiles)) return false
  return !pieces.some(
    (piece) =>
      (spot.x >= piece.left && spot.x <= piece.right && spot.y >= piece.top && spot.y <= piece.bottom) ||
      tilesBetween(spot, piece) < BOLT.pieceTiles,
  )
}

/** Whether any part of a bolt passes over somebody. */
export function crossesPeople(lines: readonly BoltLine[], people: readonly Foot[]): boolean {
  const { halfWidth, height } = BOLT.personPx
  return people.some(({ x, y }) =>
    lines.some((line) => {
      for (let n = 2; n < line.length; n += 2) {
        const steps = Math.max(
          1,
          Math.ceil(Math.hypot(line[n]! - line[n - 2]!, line[n + 1]! - line[n - 1]!) / halfWidth),
        )
        for (let s = 0; s <= steps; s++) {
          const atX = line[n - 2]! + ((line[n]! - line[n - 2]!) * s) / steps
          const atY = line[n - 1]! + ((line[n + 1]! - line[n - 1]!) * s) / steps
          if (Math.abs(atX - x) <= halfWidth && atY <= y + halfWidth / 2 && atY >= y - height) return true
        }
      }
      return false
    }),
  )
}
