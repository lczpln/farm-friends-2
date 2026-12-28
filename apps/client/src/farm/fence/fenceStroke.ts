import type { FenceRun, Vec2 } from '@ff2/shared'
import { FENCE_STROKE } from '../../constants/fence'

/** Where two or more cells meet, in whole tiles: the posts of the fence stand here. */
export interface Corner {
  u: number
  v: number
}

const same = (a: Corner, b: Corner): boolean => a.u === b.u && a.v === b.v

/** The two posts of a run. */
export function endsOf({ u, v, dir }: FenceRun): [Corner, Corner] {
  return [{ u, v }, dir === 'u' ? { u: u + 1, v } : { u, v: v + 1 }]
}

/** Where a line starts: the corner nearest the finger, or the post of a standing fence a little further off. */
export function startCorner(finger: Vec2, posts: Iterable<Corner>): Corner {
  let best: Corner = { u: Math.round(finger.x), v: Math.round(finger.y) }
  let near: number = FENCE_STROKE.pull
  for (const post of posts) {
    const away = Math.hypot(post.u - finger.x, post.v - finger.y)
    if (away >= near) continue
    near = away
    best = post
  }
  return best
}

/** The corner beside `from` the finger has gone on to; undefined while it is still near `from`. */
export function nextCorner(from: Corner, finger: Vec2): Corner | undefined {
  const du = finger.x - from.u
  const dv = finger.y - from.v
  if (Math.max(Math.abs(du), Math.abs(dv)) < FENCE_STROKE.stepAt) return undefined
  return Math.abs(du) >= Math.abs(dv)
    ? { u: from.u + Math.sign(du), v: from.v }
    : { u: from.u, v: from.v + Math.sign(dv) }
}

/** The path with one more corner. Going back to the corner before takes the last one off again. */
export function walkPath(path: readonly Corner[], next: Corner): Corner[] {
  const before = path[path.length - 2]
  return before && same(before, next) ? path.slice(0, -1) : [...path, next]
}

/** The runs along a path, in the order drawn, each edge once. */
export function runsAlong(path: readonly Corner[]): FenceRun[] {
  const runs: FenceRun[] = []
  path.slice(1).forEach((to, index) => {
    const from = path[index]!
    const run: FenceRun = {
      u: Math.min(from.u, to.u),
      v: Math.min(from.v, to.v),
      dir: from.v === to.v ? 'u' : 'v',
    }
    if (!runs.some((each) => each.u === run.u && each.v === run.v && each.dir === run.dir)) runs.push(run)
  })
  return runs
}

/** Where the gate goes: the opening between two standing posts when one is near, else the edge nearest the finger. */
export function gateEdge(finger: Vec2, posts: readonly Corner[], stands: (run: FenceRun) => boolean): FenceRun {
  let best = nearestEdge(finger)
  let near: number = FENCE_STROKE.gatePull
  for (const post of posts) {
    for (const dir of ['u', 'v'] as const) {
      const opening: FenceRun = { ...post, dir }
      const away = distanceTo(opening, finger)
      if (away >= near || stands(opening) || !posts.some((other) => same(other, endsOf(opening)[1]))) continue
      near = away
      best = opening
    }
  }
  return best
}

/** From the finger to the nearest point of an edge (tiles). */
function distanceTo({ u, v, dir }: FenceRun, finger: Vec2): number {
  const [along, across] = dir === 'u' ? [finger.x - u, finger.y - v] : [finger.y - v, finger.x - u]
  return Math.hypot(along - Math.min(1, Math.max(0, along)), across)
}

/** The edge nearest the finger: where one piece alone goes. */
export function nearestEdge(finger: Vec2): FenceRun {
  const u = Math.floor(finger.x)
  const v = Math.floor(finger.y)
  const right = finger.x - u
  const down = finger.y - v
  const edges: [number, FenceRun][] = [
    [down, { u, v, dir: 'u' }],
    [1 - down, { u, v: v + 1, dir: 'u' }],
    [right, { u, v, dir: 'v' }],
    [1 - right, { u: u + 1, v, dir: 'v' }],
  ]
  return edges.reduce((best, edge) => (edge[0] < best[0] ? edge : best))[1]
}
