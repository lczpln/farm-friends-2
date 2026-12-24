import { WATER_MIRROR } from '../../constants/water'
import { MIRRORED, MIRRORED_STEP, WATER_MAP, type Mirrored, type WaterMap } from './waterMap'

/** A drawing's px told apart by what they are made of (MIRRORED), row by row. */
export interface MirrorDrawing {
  width: number
  height: number
  kinds: Uint8Array
}

/** Something standing by the water. */
export interface StandingPiece {
  drawing: MirrorDrawing
  /** World px of the drawing's top left. */
  left: number
  top: number
  flipX: boolean
  /** The drawing's row where each of its columns meets the ground. */
  footAt: (column: number) => number
  /** How far under that line its mirror starts: twice the bank's height, nothing for what stands in the water. */
  dropPx: number
  /** World y of its foot: the nearest to the viewer covers the mirrors behind. */
  footY: number
}

/** World px. */
export interface Area {
  x: number
  y: number
  width: number
  height: number
}

/** Green over red from here up is a leaf; red over green from here up is wood. */
const LEAF_GREEN = 1.02
const WOOD_RED = 1.35
export function materialOf(r: number, g: number): Mirrored {
  if (g > r * LEAF_GREEN) return MIRRORED.leaves
  return r > g * WOOD_RED ? MIRRORED.wood : MIRRORED.stone
}

/** Where the mirror of a piece falls, at the most. */
export function mirrorAreaOf({ drawing, left, top }: Pick<StandingPiece, 'drawing' | 'left' | 'top'>): Area {
  const { width, height } = drawing
  return { x: left, y: top, width, height: height * 2 + WATER_MIRROR.bankDropPx * 2 }
}

/**
 * Lays what stands round the water into its map, mirrored: each piece turned over column by column about the line
 * where it meets the ground, so a crate or a fence touches its own mirror all along its foot. Only `area` is redone.
 */
export function mirrorPieces(map: WaterMap, pieces: readonly StandingPiece[], area: Area): void {
  const from = { x: Math.max(area.x, map.x), y: Math.max(area.y, map.y) }
  const to = {
    x: Math.min(area.x + area.width, map.x + map.width),
    y: Math.min(area.y + area.height, map.y + map.height),
  }
  const byteAt = (x: number, y: number) => ((y - map.y) * map.width + x - map.x) * WATER_MAP.bytes + WATER_MAP.mirrored
  for (let y = from.y; y < to.y; y++) for (let x = from.x; x < to.x; x++) map.data[byteAt(x, y)] = 0

  for (const piece of [...pieces].sort((a, b) => a.footY - b.footY)) {
    const { drawing, left, top, flipX, footAt, dropPx } = piece
    const { width, height, kinds } = drawing
    for (let column = Math.max(0, from.x - left); column < Math.min(width, to.x - left); column++) {
      const foot = Math.round(footAt(column))
      const drawn = flipX ? width - 1 - column : column
      const waterline = top + foot + dropPx
      for (let row = Math.min(height, foot) - 1; row >= 0; row--) {
        const kind = kinds[row * width + drawn]!
        const y = waterline + foot - 1 - row
        if (y >= to.y) break
        if (kind !== MIRRORED.nothing && y >= from.y) map.data[byteAt(left + column, y)] = kind * MIRRORED_STEP
      }
    }
  }
}

/** The smallest area that holds both. */
export function joinAreas(one: Area | undefined, other: Area): Area {
  if (!one) return other
  const x = Math.min(one.x, other.x)
  const y = Math.min(one.y, other.y)
  return {
    x,
    y,
    width: Math.max(one.x + one.width, other.x + other.width) - x,
    height: Math.max(one.y + one.height, other.y + other.height) - y,
  }
}
