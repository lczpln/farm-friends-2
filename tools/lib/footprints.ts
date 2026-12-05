import { readFileSync } from 'node:fs'
import { TILE_HALF_WIDTH, worldToTile, vec2 } from '@ff2/shared'
import { PNG } from 'pngjs'

/**
 * Provisional ground footprints read from the sprites, until atelier's manifest writes real ones.
 *
 * A solid standing on iso ground shows the two front edges of its base as its lowest pixels: from the bottom corner
 * they rise half a pixel per pixel to the left and right corners. We walk the sprite's bottom profile from the
 * lowest pixel outwards while it stays on those lines; eaves, canopies and anything raised leave the line and stop
 * the walk, so a tree keeps only its trunk and a house its walls and porch.
 */

/** A footprint relative to the piece's foot, in tiles, as a ground rectangle. */
export interface Footprint {
  uMin: number
  uMax: number
  vMin: number
  vMax: number
}

/**
 * How far (art px) the bottom profile may rise above a base edge and still count as standing on it: enough for a
 * raised porch deck or a round well, not for a tree's canopy.
 */
const EDGE_TOLERANCE_PX = 10
/** Columns the profile may leave the edge for (gaps between porch legs, steps) before the walk stops. */
const EDGE_GAP_PX = 6
/** Thin pieces (a fence) still block a strip this wide, in tiles. */
const MIN_FOOTPRINT_TILES = 0.3
const OPAQUE_ALPHA = 128
const SHADOW_FRAME_SUFFIX = '_sombra'

export interface SpriteMask {
  width: number
  height: number
  isOpaque(x: number, y: number): boolean
}

export function footprintOfMask(mask: SpriteMask, pivotX: number, pivotY: number): Footprint {
  const bottom = new Array<number>(mask.width).fill(-1)
  for (let x = 0; x < mask.width; x++) {
    for (let y = mask.height - 1; y >= 0; y--) {
      if (mask.isOpaque(x, y)) {
        bottom[x] = y
        break
      }
    }
  }
  const lowestY = Math.max(...bottom)
  const lowestColumns = bottom.flatMap((y, x) => (y === lowestY ? [x] : []))
  const bottomX = (lowestColumns[0]! + lowestColumns[lowestColumns.length - 1]!) / 2

  const walk = (direction: -1 | 1): number => {
    let reached = bottomX
    let gap = 0
    for (let x = Math.round(bottomX); x >= 0 && x < mask.width && gap <= EDGE_GAP_PX; x += direction) {
      const lineY = lowestY - Math.abs(x - bottomX) / 2
      const y = bottom[x]!
      const onEdge = y >= 0 && lineY - y <= EDGE_TOLERANCE_PX && y - lineY <= EDGE_TOLERANCE_PX
      if (onEdge) {
        reached = x
        gap = 0
      } else {
        gap++
      }
    }
    return Math.abs(reached - bottomX)
  }
  // Going up-left from the bottom corner is the -u edge, up-right the -v edge; one tile spans half a tile width.
  const lengthU = walk(-1) / TILE_HALF_WIDTH
  const lengthV = walk(1) / TILE_HALF_WIDTH

  const corner = worldToTile(bottomX - pivotX, lowestY + 1 - pivotY, vec2())
  const footprint = { uMin: corner.x - lengthU, uMax: corner.x, vMin: corner.y - lengthV, vMax: corner.y }
  return widen(footprint)
}

function widen(footprint: Footprint): Footprint {
  const grow = (min: number, max: number): [number, number] => {
    const missing = MIN_FOOTPRINT_TILES - (max - min)
    return missing > 0 ? [min - missing / 2, max + missing / 2] : [min, max]
  }
  const [uMin, uMax] = grow(footprint.uMin, footprint.uMax)
  const [vMin, vMax] = grow(footprint.vMin, footprint.vMax)
  return { uMin, uMax, vMin, vMax }
}

interface AtlasFrame {
  frame: { x: number; y: number; w: number; h: number }
  pivot?: { x: number; y: number }
}

/** Footprints of every piece in an atelier Phaser atlas (pecas.png + pecas.json). */
export function footprintsOfAtlas(atlasJsonPath: string, atlasPngPath: string): Map<string, Footprint> {
  const atlas = JSON.parse(readFileSync(atlasJsonPath, 'utf8')) as { frames: Record<string, AtlasFrame> }
  const image = PNG.sync.read(readFileSync(atlasPngPath))
  const footprints = new Map<string, Footprint>()
  for (const [name, { frame, pivot }] of Object.entries(atlas.frames)) {
    if (name.endsWith(SHADOW_FRAME_SUFFIX)) continue
    const mask: SpriteMask = {
      width: frame.w,
      height: frame.h,
      isOpaque: (x, y) => image.data[((frame.y + y) * image.width + frame.x + x) * 4 + 3]! >= OPAQUE_ALPHA,
    }
    footprints.set(name, footprintOfMask(mask, (pivot?.x ?? 0.5) * frame.w, (pivot?.y ?? 1) * frame.h))
  }
  return footprints
}
