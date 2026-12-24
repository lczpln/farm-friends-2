import { BIOME_BURST, BURST_LEAF } from '../../constants/entry'

interface Point {
  x: number
  y: number
}

/** One leaf's flight, in screen px: out to `to`, then `fall` px down again as it fades. */
export interface BurstFlight {
  from: Point
  to: Point
  fall: number
  delayMs: number
  flyMs: number
}

const between = ([least, most]: readonly [number, number], share: number) => least + share * (most - least)

/** A card on the screen, centred on its x, y. */
export interface CardBox {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Where the leaves leave the card and where they drift: spread evenly along its rim from low on the left side, over
 * the top, to low on the right (nothing goes down, where the name, the note and the speech box are), each starting
 * hidden behind the frame and fanning outwards. Neighbours fly to very different heights, so they never rise as a row.
 */
export function burstFrom(card: CardBox, random: () => number): BurstFlight[] {
  const { count, sideShare, inset, sideOut, sideRise, reach, fan, fall, staggerMs, flyMs, heightStride } = BIOME_BURST
  const halfWidth = card.width / 2 - inset
  const halfHeight = card.height / 2 - inset
  const side = halfHeight * 2 * sideShare
  const along = side * 2 + halfWidth * 2
  return Array.from({ length: count }, (_, i) => {
    const at = ((i + 0.5) / count) * along
    // Every height is used once, far from the neighbours' (a stride with no common factor with the count).
    const far = (((i * heightStride) % count) + random()) / count
    let from: Point
    let to: Point
    if (at < side || at > along - side) {
      const left = at < side
      const up = left ? at : along - at
      const outwards = left ? -1 : 1
      from = { x: card.x + outwards * halfWidth, y: card.y - halfHeight + side - up }
      to = { x: from.x + outwards * between(sideOut, random()), y: from.y - between(sideRise, far) }
    } else {
      const across = (at - side - halfWidth) / halfWidth
      const angle = across * fan
      const distance = inset + between(reach, far)
      from = { x: card.x + across * halfWidth, y: card.y - halfHeight }
      to = { x: from.x + Math.sin(angle) * distance, y: from.y - Math.cos(angle) * distance }
    }
    return {
      from: { x: Math.round(from.x), y: Math.round(from.y) },
      to: { x: Math.round(to.x), y: Math.round(to.y) },
      fall: Math.round(between(fall, random())),
      delayMs: Math.round(random() * staggerMs),
      flyMs: Math.round(between(flyMs, random())),
    }
  })
}

/** The side of the square cell that holds a leaf `length` art px long in any pose, its outline and stem too. */
export function leafCell(length: number): number {
  return Math.ceil(Math.hypot(length, length * BURST_LEAF.widthShare)) + BURST_LEAF.margin * 2
}

/**
 * The leaf of the farm's trees (shoulders, a notch where the stem goes in, a pointed tip) in one pose of its tumble,
 * as greys for a tint to colour: row by row, the tone of each px of its cell (0..1), 0 where there is no leaf.
 */
export function drawLeaf(length: number, frame: number): number[] {
  const cell = leafCell(length)
  const pose = leafPose(length, frame)
  const { lit, shade, rib, outline } = BURST_LEAF.tones
  const middle = (cell - 1) / 2
  const place = (x: number, y: number) => leafPlace(x - middle, y - middle, pose)
  const isLeaf = (x: number, y: number) => insideLeaf(place(x, y))
  return Array.from({ length: cell * cell }, (_, i) => {
    const x = i % cell
    const y = Math.floor(i / cell)
    const { across, down } = place(x, y)
    if (isLeaf(x, y)) {
      if (Math.abs(across) * pose.halfWidth < BURST_LEAF.ribHalfWidth && pose.halfWidth > BURST_LEAF.ribFrom) return rib
      return across < 0 ? lit : shade
    }
    const isStem =
      Math.abs(across) * pose.halfWidth < BURST_LEAF.ribHalfWidth && down > BURST_LEAF.stemFrom && down < 0.5
    const onEdge = isLeaf(x - 1, y) || isLeaf(x + 1, y) || isLeaf(x, y - 1) || isLeaf(x, y + 1)
    if (isStem) return rib
    return onEdge ? outline : 0
  })
}

interface LeafPose {
  length: number
  /** Half its width as seen: it narrows as the leaf turns edge on. */
  halfWidth: number
  cos: number
  sin: number
}

/** One turn face to edge and back per half cycle, rocking to one side and the other. */
function leafPose(length: number, frame: number): LeafPose {
  const turn = (frame / BURST_LEAF.frames) * Math.PI * 2
  const rock = BURST_LEAF.tilt + BURST_LEAF.rock * Math.sin(turn)
  const open = Math.max(Math.abs(Math.cos(turn)), BURST_LEAF.edgeOn)
  return { length, halfWidth: (length * BURST_LEAF.widthShare * open) / 2, cos: Math.cos(rock), sin: Math.sin(rock) }
}

/** A px from the cell's middle as a place on the leaf: -1..1 across its widest, 0 (stem end) to 1 (tip) down it. */
function leafPlace(x: number, y: number, { length, halfWidth, cos, sin }: LeafPose): { across: number; down: number } {
  return { across: (x * cos + y * sin) / halfWidth, down: (y * cos - x * sin) / length + 0.5 }
}

function insideLeaf({ across, down }: { across: number; down: number }): boolean {
  const { shoulder, notch, notchHalf, round, taper } = BURST_LEAF.shape
  const out = Math.abs(across)
  if (out > 1 || down > 1) return false
  const top = out < notchHalf ? notch * (1 - out / notchHalf) : round * ((out - notchHalf) / (1 - notchHalf)) ** 2
  if (down < top) return false
  return down < shoulder || out <= 1 - ((down - shoulder) / (1 - shoulder)) ** taper
}
