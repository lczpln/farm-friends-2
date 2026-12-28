import type { FenceRun } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { endsOf, gateEdge, nearestEdge, nextCorner, runsAlong, startCorner, walkPath, type Corner } from './fenceStroke'

/** The path a finger draws through these points (tiles). */
function draw(points: [number, number][], posts: Corner[] = []): Corner[] {
  const [first, ...rest] = points
  let path = [startCorner({ x: first![0], y: first![1] }, posts)]
  for (const [x, y] of rest) {
    for (let next = nextCorner(path.at(-1)!, { x, y }); next; next = nextCorner(path.at(-1)!, { x, y }))
      path = walkPath(path, next)
  }
  return path
}

describe('drawing a line of fence', () => {
  it('lays one run per tile, turning with the finger', () => {
    const runs = runsAlong(
      draw([
        [2.1, 3.2],
        [5, 3],
        [5, 5],
      ]),
    )
    expect(runs).toEqual([
      { u: 2, v: 3, dir: 'u' },
      { u: 3, v: 3, dir: 'u' },
      { u: 4, v: 3, dir: 'u' },
      { u: 5, v: 3, dir: 'v' },
      { u: 5, v: 4, dir: 'v' },
    ])
  })

  it('takes the last runs back as the finger returns', () => {
    const path = draw([
      [2, 3],
      [6, 3],
      [3, 3],
    ])
    expect(runsAlong(path)).toEqual([{ u: 2, v: 3, dir: 'u' }])
  })

  it('counts an edge drawn over twice once', () => {
    const square = draw([
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 0],
      [1, 0],
    ])
    expect(runsAlong(square)).toHaveLength(4)
  })

  it('starts at the post of a standing fence rather than at a nearer free corner', () => {
    expect(startCorner({ x: 4.6, y: 3 }, [])).toEqual({ u: 5, v: 3 })
    expect(startCorner({ x: 4.6, y: 3 }, [{ u: 4, v: 3 }])).toEqual({ u: 4, v: 3 })
  })

  it('draws the gate into the opening between two posts, never onto a run beside it', () => {
    const runs: FenceRun[] = [
      { u: 2, v: 3, dir: 'u' },
      { u: 4, v: 3, dir: 'u' },
    ]
    const posts = runs.flatMap(endsOf)
    const stands = (run: FenceRun) => runs.some((each) => each.u === run.u && each.v === run.v && each.dir === run.dir)
    const opening = { u: 3, v: 3, dir: 'u' }
    expect(gateEdge({ x: 3.5, y: 3.4 }, posts, stands)).toEqual(opening)
    expect(gateEdge({ x: 4.3, y: 3.1 }, posts, stands)).toEqual(opening)
    // Well on the run it stays there, to be refused.
    expect(gateEdge({ x: 4.8, y: 3.1 }, posts, stands)).toEqual(runs[1])
  })

  it('puts one piece alone on the edge nearest the finger', () => {
    expect(nearestEdge({ x: 4.5, y: 3.1 })).toEqual({ u: 4, v: 3, dir: 'u' })
    expect(nearestEdge({ x: 4.9, y: 3.5 })).toEqual({ u: 5, v: 3, dir: 'v' })
  })
})
