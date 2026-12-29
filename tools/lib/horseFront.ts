import type { PNG } from 'pngjs'
import type { AsepriteFrameEntry, AsepriteHashSheet } from '../pack-character-sheets'

/** A cycle drawn again with a rider's shape on the horse, in one flat purple (art/models/cavalo.py, the `molde`). */
const FRONT_TAG = '-frente-'
const RGBA_BYTES = 4
/** No horse has a colour whose blue passes its green by this much: such a pixel is the rider's shape. */
const RIDER_BLUE_OVER_GREEN = 14

/** Where a frame's cell is in the picture, and where that cell lies in the frame. */
const cellOf = ({ frame, spriteSourceSize }: AsepriteFrameEntry) => ({
  ...frame,
  dx: spriteSourceSize?.x ?? 0,
  dy: spriteSourceSize?.y ?? 0,
})

const isRider = (data: Buffer, i: number) => data[i + 2]! - data[i + 1]! >= RIDER_BLUE_OVER_GREEN

/**
 * Leaves in the `-frente` frames of a horse's sheet (#888) only what passes in front of who rides it (its neck, its far
 * side), in the colours of the same frame without a rider. The game lays the horse, the rider and then this.
 */
export function cutHorseFronts(png: PNG, { frames }: AsepriteHashSheet): void {
  const { data, width } = png
  for (const [name, entry] of Object.entries(frames)) {
    if (!name.includes(FRONT_TAG)) continue
    const alone = frames[name.replace(FRONT_TAG, '-')]
    if (!alone) throw new Error(`${name}: the horse has no such frame without a rider`)
    const front = cellOf(entry)
    const horse = cellOf(alone)
    for (let y = 0; y < front.h; y++) {
      for (let x = 0; x < front.w; x++) {
        const to = ((front.y + y) * width + front.x + x) * RGBA_BYTES
        if (data[to + 3] === 0) continue
        const [hx, hy] = [x + front.dx - horse.dx, y + front.dy - horse.dy]
        const inside = hx >= 0 && hy >= 0 && hx < horse.w && hy < horse.h
        const from = ((horse.y + hy) * width + horse.x + hx) * RGBA_BYTES
        if (inside && data[from + 3]! > 0 && isRider(data, from))
          throw new Error(`${name}: the horse has the rider's purple`)
        if (inside && !isRider(data, to)) data.copy(data, to, from, from + RGBA_BYTES)
        else data.fill(0, to, to + RGBA_BYTES)
      }
    }
  }
}
