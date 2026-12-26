import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { TRUNK_LOOK } from '../constants/wilds'

/** How far a trunk reaches left (below 0) and right of its foot on screen, where the axe strikes it (px). */
export interface TrunkSides {
  left: number
  right: number
}

/**
 * The trunk in a tree's own picture, so every drawing of a tree, leaning or stout, is struck on its bark: read at a few
 * heights, the middle width wins (a branch, a skirt of needles or a stump's rim shows in one of them only).
 */
export function trunkSidesOf(textures: Phaser.Textures.TextureManager, look: string): TrunkSides {
  const { heightsPx, mostPx } = TRUNK_LOOK
  if (!textures.get(PIECES_ATLAS_KEY).has(look)) return { left: -mostPx, right: mostPx }
  const frame = textures.getFrame(PIECES_ATLAS_KEY, look)!
  const footX = Math.round(frame.pivotX * frame.realWidth)
  const footY = Math.round(frame.pivotY * frame.realHeight)
  const isWood = (x: number, y: number) =>
    (textures.getPixelAlpha(footX + x, footY + y, PIECES_ATLAS_KEY, look) ?? 0) > 0
  const rows = heightsPx.map((height) => rowOf((x) => isWood(x, -height), mostPx))
  rows.sort((a, b) => a.right - a.left - (b.right - b.left))
  return rows[Math.floor(rows.length / 2)]!
}

/** From the wood nearest the foot, how far the row goes on without a gap, `mostPx` to each side at most. */
export function rowOf(isWood: (x: number) => boolean, mostPx: number): TrunkSides {
  let start = 0
  while (start <= mostPx && !isWood(start) && !isWood(-start)) start++
  if (start > mostPx) return { left: 0, right: 0 }
  const from = isWood(start) ? start : -start
  let left = from
  let right = from + 1
  while (left > -mostPx && isWood(left - 1)) left--
  while (right < mostPx && isWood(right)) right++
  return { left, right }
}
