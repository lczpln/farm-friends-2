import { tileToWorld, vec2, type GardenBounds, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { TREE_ROOM_HINT } from '../constants/wilds'

/** Same dashed edge for tree clearance and the bica's watered strip. */
export function drawTileRange(g: Phaser.GameObjects.Graphics, { u0, v0, u1, v1 }: GardenBounds, fill = false) {
  const corners = [vec2(u0, v0), vec2(u1, v0), vec2(u1, v1), vec2(u0, v1)]
  drawTileShape(g, corners, fill)
}

/** A dashed edge round any shape on the ground, by its corners in tiles. */
export function drawTileShape(g: Phaser.GameObjects.Graphics, tiles: readonly Vec2[], fill = false) {
  const corners = tiles.map(({ x, y }) => tileToWorld(x, y, vec2()))
  if (fill) {
    g.beginPath().moveTo(corners[0]!.x, corners[0]!.y)
    for (const point of corners.slice(1)) g.lineTo(point.x, point.y)
    g.closePath().fillPath()
  }
  for (let i = 0; i < corners.length; i++) dashed(g, corners[i]!, corners[(i + 1) % corners.length]!)
}

/** A dashed line from `a` to `b` (world px), dashes and gaps of TREE_ROOM_HINT.dash. */
function dashed(g: Phaser.GameObjects.Graphics, a: Vec2, b: Vec2): void {
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  const step = TREE_ROOM_HINT.dash * 2
  for (let at = 0; at < length; at += step) {
    const from = at / length
    const to = Math.min(length, at + TREE_ROOM_HINT.dash) / length
    g.lineBetween(a.x + (b.x - a.x) * from, a.y + (b.y - a.y) * from, a.x + (b.x - a.x) * to, a.y + (b.y - a.y) * to)
  }
}
