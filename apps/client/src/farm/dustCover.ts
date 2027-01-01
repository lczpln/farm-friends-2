import { atDensity } from '@ff2/shared'

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** How much bigger than drawn the building dust plays, as at every blow that ends a work. */
export const DUST_SCALE = 2
/** What one cloud hides at its fullest, drawn at that scale, from its ground point up: its ragged rim is left out. */
const CLOUD = { width: atDensity(66), height: atDensity(34) }

/** Where clouds play (their ground points) so that together they hide the whole box; every other one is mirrored. */
export function dustCover({ left, top, width, height }: Box): { x: number; y: number; flipX: boolean }[] {
  const columns = Math.ceil(width / CLOUD.width)
  const rows = Math.ceil(height / CLOUD.height)
  return Array.from({ length: rows * columns }, (_, i) => {
    const column = i % columns
    const row = Math.floor(i / columns)
    return {
      x: left + (column + 0.5) * (width / columns),
      y: top + (row + 1) * (height / rows),
      flipX: (column + row) % 2 === 1,
    }
  })
}
