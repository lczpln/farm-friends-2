import { TREE_PLANT_SPACING } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { TREE_ROOM_HINT } from '../constants/wilds'
import { drawTileRange } from './drawTileRange'
import type { Cell } from '../interaction/SoilPainter'

/**
 * A tree seed refused for lack of room (#150, critic r1): a dashed reddish diamond round the cell shows the clear
 * ground a seed needs (the cells within TREE_PLANT_SPACING), then fades, so "Precisa de espaço em volta" is drawn,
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
    const reach = TREE_PLANT_SPACING - 1
    const g = this.lines
    this.scene.tweens.killTweensOf(g)
    g.clear().lineStyle(this.width, TREE_ROOM_HINT.colour, 1)
    drawTileRange(g, { u0: cell.u - reach, v0: cell.v - reach, u1: cell.u + reach + 1, v1: cell.v + reach + 1 })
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
