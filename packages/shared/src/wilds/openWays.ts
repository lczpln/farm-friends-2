import type { Cell } from './growthGround'

/** The four cells one walks to from a cell: two things standing corner to corner close the way between them. */
const STEPS = [
  { u: 1, v: 0 },
  { u: -1, v: 0 },
  { u: 0, v: 1 },
  { u: 0, v: -1 },
] as const

/**
 * The cells that are the only way between two parts of the walkable ground: something solid in one of them would shut
 * a part off. They are the graph's articulation points (Tarjan's lowest links), found in one walk over the map, without
 * recursion as a map has thousands of cells. Returns whether a cell is one.
 */
export function onlyWays(width: number, height: number, isSolid: (cell: Cell) => boolean): (cell: Cell) => boolean {
  const size = width * height
  const order = new Int32Array(size)
  const lowest = new Int32Array(size)
  const parent = new Int32Array(size).fill(-1)
  const nextStep = new Uint8Array(size)
  const isOnlyWay = new Uint8Array(size)
  const solid = new Uint8Array(size)
  for (let i = 0; i < size; i++) solid[i] = isSolid({ u: i % width, v: Math.floor(i / width) }) ? 1 : 0

  /** The walkable cell one step away, or -1. */
  const neighbour = (at: number, step: number): number => {
    const u = (at % width) + STEPS[step]!.u
    const v = Math.floor(at / width) + STEPS[step]!.v
    if (u < 0 || v < 0 || u >= width || v >= height) return -1
    const next = v * width + u
    return solid[next] ? -1 : next
  }

  let visited = 0
  for (let start = 0; start < size; start++) {
    if (solid[start] || order[start]) continue
    let branches = 0
    const path = [start]
    order[start] = lowest[start] = ++visited
    while (path.length > 0) {
      const at = path[path.length - 1]!
      if (nextStep[at]! < STEPS.length) {
        const next = neighbour(at, nextStep[at]!++)
        if (next < 0 || next === parent[at]) continue
        if (order[next]) {
          lowest[at] = Math.min(lowest[at]!, order[next]!)
          continue
        }
        parent[next] = at
        order[next] = lowest[next] = ++visited
        path.push(next)
        continue
      }
      path.pop()
      const from = parent[at]!
      if (from < 0) continue
      lowest[from] = Math.min(lowest[from]!, lowest[at]!)
      if (from === start) branches++
      else if (lowest[at]! >= order[from]!) isOnlyWay[from] = 1
    }
    // The walk's first cell joins parts only when it had to set out from it more than once.
    if (branches > 1) isOnlyWay[start] = 1
  }
  return ({ u, v }) => u >= 0 && v >= 0 && u < width && v < height && isOnlyWay[v * width + u] === 1
}
