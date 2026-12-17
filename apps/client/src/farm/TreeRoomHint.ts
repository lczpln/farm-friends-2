import { tileToWorld, TREE_PLANT_SPACING, vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { TREE_ROOM_HINT } from '../constants/wilds'
import type { Cell } from '../interaction/SoilPainter'

/**
 * A tree seed refused for lack of room (#150, critic r1): a dashed reddish diamond round the cell shows the clear
 * ground a seed needs (the cells within TREE_PLANT_SPACING), then fades, so "Precisa de espaço em volta" is drawn,
 * not only written. One hint at a time.
 */
export class TreeRoomHint {
  private readonly lines: Phaser.GameObjects.Graphics

  constructor(private readonly scene: Phaser.Scene) {
    this.lines = scene.add.graphics().setDepth(DEPTH.groundMarkers).setVisible(false)
  }

  show(cell: Cell): void {
    const reach = TREE_PLANT_SPACING - 1
    const corners: Vec2[] = [
      [cell.u - reach, cell.v - reach],
      [cell.u + reach + 1, cell.v - reach],
      [cell.u + reach + 1, cell.v + reach + 1],
      [cell.u - reach, cell.v + reach + 1],
    ].map(([u, v]) => tileToWorld(u!, v!, vec2()))
    const g = this.lines
    this.scene.tweens.killTweensOf(g)
    g.clear().lineStyle(TREE_ROOM_HINT.width, TREE_ROOM_HINT.colour, 1)
    for (let i = 0; i < corners.length; i++) dashed(g, corners[i]!, corners[(i + 1) % corners.length]!)
    g.setVisible(true).setAlpha(1)
    this.scene.tweens.add({
      targets: g,
      alpha: 0,
      delay: TREE_ROOM_HINT.holdMs,
      duration: TREE_ROOM_HINT.fadeMs,
      onComplete: () => g.setVisible(false),
    })
  }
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
