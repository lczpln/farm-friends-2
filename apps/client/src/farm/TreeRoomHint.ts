import { TREE_PLANT_SPACING, vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { TREE_ROOM_HINT } from '../constants/wilds'
import { drawTileShape } from './drawTileRange'
import type { Cell } from '../interaction/SoilPainter'

/**
 * A tree seed refused for lack of room (#150, critic r1): a dashed reddish cross round the cell shows the clear
 * ground a seed needs (the cells nearer than TREE_PLANT_SPACING steps), then fades, so "Precisa de espaço em volta" is drawn,
 * not only written. One hint at a time.
 */
export class TreeRoomHint {
  private readonly lines: Phaser.GameObjects.Graphics

  constructor(
    private readonly scene: Phaser.Scene,
    depth: number = DEPTH.groundMarkers,
    private readonly width: number = TREE_ROOM_HINT.width,
  ) {
    this.lines = scene.add.graphics().setDepth(depth).setVisible(false)
  }

  show(cell: Cell): void {
    const g = this.lines
    this.scene.tweens.killTweensOf(g)
    g.clear().lineStyle(this.width, TREE_ROOM_HINT.colour, 1)
    drawTileShape(g, crossRound(cell))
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

/** The corners (tiles) of the cell and the cells side by side with it, as one cross. */
function crossRound({ u, v }: Cell): Vec2[] {
  const reach = TREE_PLANT_SPACING - 1
  const [u0, u1, v0, v1] = [u - reach, u + 1 + reach, v - reach, v + 1 + reach]
  return [
    vec2(u, v0),
    vec2(u + 1, v0),
    vec2(u + 1, v),
    vec2(u1, v),
    vec2(u1, v + 1),
    vec2(u + 1, v + 1),
    vec2(u + 1, v1),
    vec2(u, v1),
    vec2(u, v + 1),
    vec2(u0, v + 1),
    vec2(u0, v),
    vec2(u, v),
  ]
}
