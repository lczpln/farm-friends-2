import { TILE_HEIGHT, vec2, type Vec2 } from '@ff2/shared'
import type { LogSpread } from '../constants/wilds'

/** The line a trunk lies on (world px), from its base to its crown. */
export interface TrunkLine {
  base: Vec2
  crown: Vec2
}

/** One log's hop (world px): from where it leaves the wood to where it lands. */
export interface LogHop {
  from: Vec2
  to: Vec2
}

/** Steps this long round a line of places never come near one just taken. */
const GOLDEN_SHARE = 0.618

/** The order `count` places in a row are taken in, so that the first few already lie all along it. */
function scatteredPlaces(count: number): number[] {
  const keys = Array.from({ length: count }, (_, i) => (i * GOLDEN_SHARE) % 1)
  return keys.map((key) => keys.filter((other) => other < key).length)
}

/**
 * Where each of `count` logs leaves the trunk and where it lands: spread evenly along it, to its two sides. They come
 * out one after another, here and there, so a big trunk breaks up as a whole and not from one end.
 */
export function logHops({ base, crown }: TrunkLine, count: number, { leaves, lands, aside }: LogSpread): LogHop[] {
  const along = (share: number, down = 0): Vec2 =>
    vec2(base.x + (crown.x - base.x) * share, base.y + (crown.y - base.y) * share + down)
  const between = ([first, last]: readonly [number, number], share: number) => first + (last - first) * share
  return scatteredPlaces(count).map((place) => {
    const share = count > 1 ? place / (count - 1) : 0.5
    return {
      from: along(between(leaves, share)),
      to: along(between(lands, share), aside[place % aside.length]! * TILE_HEIGHT),
    }
  })
}
