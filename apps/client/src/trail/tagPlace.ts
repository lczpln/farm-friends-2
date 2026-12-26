/** A box in the world (px): a shown tag, or something the tags keep off. */
export interface TagBox {
  left: number
  right: number
  top: number
  bottom: number
}

/** How far a tag reaches from its tail's tip (px). */
interface TagExtent {
  left: number
  right: number
  up: number
}

/** Where a tag may stand (all in world px at the camera's zoom). */
export interface TagRoom {
  /** Its tail's tip at rest. */
  rest: Readonly<{ x: number; y: number }>
  extent: TagExtent
  /** The tip's limits for the tag to stay whole on the screen, under the HUD. */
  minX: number
  maxX: number
  highest: number
  /** What it stays clear of, and by how much. */
  placed: readonly TagBox[]
  gap: number
  /** How much under `gap` still counts as clear, so rounding to a pixel never lifts it twice. */
  tolerance: number
}

export interface TagSpot {
  x: number
  y: number
  /** It stands beside what it could not stand over. */
  aside: boolean
}

/** The box a tag takes with its tail's tip at this point. */
export function tagBoxAt(x: number, y: number, { left, right, up }: TagExtent): TagBox {
  return { left: x - left, right: x + right, top: y - up, bottom: y }
}

/** Over its gate, lifted clear of everything already placed: it may end up under the HUD. */
export function placeOver(room: TagRoom): TagSpot {
  const { rest, minX, maxX } = room
  const x = minX > maxX ? rest.x : Math.min(Math.max(rest.x, minX), maxX)
  return { x, y: liftClear(room, x), aside: false }
}

/**
 * Over its gate, or where that would push it under the HUD, beside what is in the way, as near its gate as fits and
 * never so far that the gate is no longer under it. One already `aside` goes back only with `returnRoom` to spare, so it
 * never jumps between the two.
 */
export function placeOverOrBeside(room: TagRoom, aside: boolean, returnRoom: number): TagSpot {
  const over = placeOver(room)
  const { rest, extent, minX, maxX, highest, placed, gap } = room
  if (over.y >= highest + (aside ? returnRoom : 0)) return over
  let best: TagSpot | undefined
  for (const box of placed) {
    for (const x of [box.right + gap + extent.left, box.left - gap - extent.right]) {
      if (x < minX || x > maxX || rest.x < x - extent.left || rest.x > x + extent.right) continue
      if (best && Math.abs(x - rest.x) >= Math.abs(best.x - rest.x)) continue
      const y = liftClear(room, x)
      if (y >= highest) best = { x, y, aside: true }
    }
  }
  return best ?? over
}

function liftClear({ rest, extent, highest, placed, gap, tolerance }: TagRoom, x: number): number {
  const apart = gap - tolerance
  let y = Math.max(rest.y, highest)
  for (let tries = 0; tries <= placed.length; tries++) {
    const box = tagBoxAt(x, y, extent)
    const over = placed.find(
      (other) =>
        box.left < other.right + apart &&
        box.right > other.left - apart &&
        box.top < other.bottom + apart &&
        box.bottom > other.top - apart,
    )
    if (!over) break
    y = over.top - gap
  }
  return y
}
