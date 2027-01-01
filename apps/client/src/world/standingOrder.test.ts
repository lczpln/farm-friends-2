import { describe, expect, it } from 'vitest'
import { depthBetween, ORDER_GAP, standingDepths, standsBefore, type Base, type Standing } from './standingOrder'

const TILE = { halfWidth: 32, halfHeight: 16 }

/** A piece of this base, as tall as `height` px, that sorts by the middle of its base. */
function standing(u0: number, v0: number, u1: number, v1: number, height = 60): Standing {
  return {
    base: { u0, v0, u1, v1 },
    picture: {
      left: (u0 - v1) * TILE.halfWidth,
      right: (u1 - v0) * TILE.halfWidth,
      top: (u0 + v0) * TILE.halfHeight - height,
      bottom: (u1 + v1) * TILE.halfHeight,
    },
    wanted: ((u0 + u1 + v0 + v1) / 2) * TILE.halfHeight,
  }
}

const overlap = ({ picture: a }: Standing, { picture: b }: Standing): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

/** The pairs whose pictures overlap and that draw the other way round from how they stand. */
function wrongPairs(pieces: readonly Standing[], depths: readonly number[]): number {
  let wrong = 0
  pieces.forEach((a, i) =>
    pieces.forEach((b, j) => {
      if (i !== j && overlap(a, b) && standsBefore(a.base, b.base) && depths[i]! <= depths[j]!) wrong++
    }),
  )
  return wrong
}

describe('the order of pieces that stand together', () => {
  const run = standing(22, 24.95, 23, 25.05, 24)
  const vase = standing(22, 25.1, 22.37, 25.47)

  it('draws a small piece whole before the far end of a long one (Lucas 2027-01-01: the cut vase)', () => {
    expect(vase.wanted).toBeLessThan(run.wanted)
    const [fence, flowers] = standingDepths([run, vase]) as [number, number]
    expect(flowers).toBeCloseTo(fence + ORDER_GAP)
    // Both give way, so nobody who walks by sorts far from where either stands.
    expect(run.wanted - fence).toBeCloseTo(flowers - vase.wanted)
  })

  it('leaves alone what sorts right by itself, what stands side by side and what is far away', () => {
    const behind = standing(22, 23, 23, 24)
    const beside = standing(23.1, 23.9, 24.1, 24.9)
    const far = standing(40, 2, 41, 3)
    const pieces = [behind, run, beside, far]
    expect(standsBefore(run.base, beside.base) || standsBefore(beside.base, run.base)).toBe(false)
    expect(standingDepths(pieces)).toEqual(pieces.map(({ wanted }) => wanted))
  })

  it('lets somebody pass between two neighbours, as near their own depth as there is room', () => {
    const back = { base: { u0: 0, v0: 0, u1: 3, v1: 0.25 }, depth: 30 }
    const front = { base: { u0: 0, v0: 1, u1: 3, v1: 1.25 }, depth: 40 }
    const between: Base = { u0: 1, v0: 0.5, u1: 1.3, v1: 0.8 }
    const depths = [10, 35, 60].map((wanted) => depthBetween(between, wanted, [back, front]))
    expect(depths).toEqual([31, 35, 39])
    expect(depthBetween(between, 10, [back, { ...front, depth: 30.5 }])).toBe(30.25)
    // Pieces that are not beside each other may leave no room at all.
    expect(depthBetween(between, 10, [back, { ...front, depth: 20 }])).toBe(10)
  })

  it('orders any crowd of touching pieces, whatever their lengths', () => {
    let seed = 7
    const random = () => (seed = (seed * 48_271) % 2_147_483_647) / 2_147_483_647
    const quarters = (most: number) => Math.ceil(random() * most * 4) / 4
    const overlapping = (a: Base, b: Base) => a.u0 < b.u1 && b.u0 < a.u1 && a.v0 < b.v1 && b.v0 < a.v1
    let wrongByTheMiddle = 0
    for (let crowd = 0; crowd < 40; crowd++) {
      const pieces: Standing[] = []
      for (let tries = 0; tries < 300; tries++) {
        const [u, v] = [quarters(8), quarters(8)]
        const long = quarters(3)
        const [width, depth] = random() < 0.5 ? [long, 0.25] : [quarters(1), long]
        const piece = standing(u, v, u + width, v + depth, 20 + random() * 80)
        if (!pieces.some(({ base }) => overlapping(base, piece.base))) pieces.push(piece)
      }
      wrongByTheMiddle += wrongPairs(
        pieces,
        pieces.map(({ wanted }) => wanted),
      )
      expect(wrongPairs(pieces, standingDepths(pieces))).toBe(0)
    }
    expect(wrongByTheMiddle).toBeGreaterThan(0)
  })
})
