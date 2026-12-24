import { BIOME_BURST } from '../../constants/entry'

interface Point {
  x: number
  y: number
}

/** One leaf's flight, in screen px. */
export interface BurstFlight {
  from: Point
  to: Point
  delayMs: number
}

/**
 * Where the leaves leave the card and where they drift: spread evenly along its rim from low on the left side, over
 * the top, to low on the right (nothing goes down, where the note and the speech box are), each starting hidden behind
 * the frame. `card` is centred on its x, y.
 */
export function burstFrom(
  card: { x: number; y: number; width: number; height: number },
  random: () => number,
): BurstFlight[] {
  const { count, sideShare, inset, out, rise, spread, staggerMs } = BIOME_BURST
  const halfWidth = card.width / 2 - inset
  const halfHeight = card.height / 2 - inset
  const side = halfHeight * 2 * sideShare
  const along = side * 2 + halfWidth * 2
  const between = ([least, most]: readonly [number, number]) => least + random() * (most - least)
  return Array.from({ length: count }, (_, i) => {
    const at = ((i + 0.5) / count) * along
    const lift = between(rise)
    let from: Point
    let to: Point
    if (at < side || at > along - side) {
      const left = at < side
      const up = left ? at : along - at
      const outwards = left ? -1 : 1
      from = { x: card.x + outwards * halfWidth, y: card.y - halfHeight + side - up }
      to = { x: from.x + outwards * between(out.side), y: from.y - lift }
    } else {
      const across = at - side - halfWidth
      from = { x: card.x + across, y: card.y - halfHeight }
      to = { x: from.x + (across / halfWidth) * spread, y: from.y - inset - between(out.top) - lift }
    }
    return {
      from: { x: Math.round(from.x), y: Math.round(from.y) },
      to: { x: Math.round(to.x), y: Math.round(to.y) },
      delayMs: Math.round(random() * staggerMs),
    }
  })
}

/**
 * Turns RGBA pixels to greys, the brightest one white, so a tint gives them its own colour. The darkest stops at
 * `BIOME_BURST.outline`: over the dimmed farm the drawing's near-black outline read as soot.
 */
export function greyLeaf(data: Uint8ClampedArray): void {
  const greyAt = (i: number) => data[i]! * 0.3 + data[i + 1]! * 0.59 + data[i + 2]! * 0.11
  let brightest = 1
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]) brightest = Math.max(brightest, greyAt(i))
  const { outline } = BIOME_BURST
  for (let i = 0; i < data.length; i += 4) {
    data.fill((outline + (1 - outline) * (greyAt(i) / brightest)) * 255, i, i + 3)
  }
}
