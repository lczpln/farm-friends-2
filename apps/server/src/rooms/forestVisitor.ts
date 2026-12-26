import {
  brazilClock,
  brazilDayFrom,
  FOREST_PEEK_SIDE,
  isBigTreeFrame,
  seededRandom,
  type ForestDoc,
  type Vec2,
} from '@ff2/shared'

const ARRIVES_AT = 19
const LEAVES_AT = 5
const HIDE_TILES = 3
const RETURN_TILES = 4
const NIGHT_CHANCE = 0.05
/** Its own dice never consume a roll meant for a tree, a drop or the weather. */
const VISITOR_SEED = 0x42494c55

/** The evening's date survives midnight. A visitor has shorter hours than the global night. */
export function visitorNight(now: number): number | undefined {
  const { hour } = brazilClock(now)
  if (hour >= LEAVES_AT && hour < ARRIVES_AT) return
  return brazilDayFrom(ARRIVES_AT, now)
}

function adult(stage: string | null | undefined): boolean {
  return !!stage && isBigTreeFrame(stage)
}

/** One roll for the entire hill, independent of who comes to look. */
export function drawVisitorTree(night: number, trees: ForestDoc['trees']): number {
  const random = seededRandom(night ^ VISITOR_SEED)
  if (random() >= NIGHT_CHANCE) return 0
  // Numeric piece keys are ordered by id, including after the world doc went through the database.
  const roots = Object.keys(FOREST_PEEK_SIDE).filter((key) => adult(trees[key]?.stage))
  return roots.length ? Number(roots[Math.floor(random() * roots.length)]) : 0
}

/** Once chosen, a felled tree ends the encounter for the whole night. Zero means no visitor. */
export function visitorTree(doc: ForestDoc, now: number, changed: () => void): number {
  const night = visitorNight(now)
  if (night === undefined) return 0
  if (doc.visitor?.night !== night) {
    doc.visitor = { night, tree: drawVisitorTree(night, doc.trees) }
    changed()
  }
  const id = doc.visitor.tree
  return adult(doc.trees[id]?.stage) ? id : 0
}

/** A single observer can startle the visitor. Everyone must step back before it peeks out again. */
export function visitorHides(at: Vec2, farmers: Iterable<Vec2>, hidden: boolean): boolean {
  for (const farmer of farmers) {
    const distance = Math.hypot(at.x - farmer.x, at.y - farmer.y)
    if (hidden ? distance < RETURN_TILES : distance <= HIDE_TILES) return true
  }
  return false
}
