import type Phaser from 'phaser'
import { REPUTATION_BAR } from '../../constants/reputation'

/** The tab's outline, drawn around its width. */
export const SCORE_TAB_RIM = 2

/** The outlined paper tab a reputation number stands on, its middle at `middle`. */
export function drawScoreTab(graphics: Phaser.GameObjects.Graphics, x: number, middle: number, width: number): void {
  const { marker, colours } = REPUTATION_BAR
  const y = middle - marker.height / 2
  graphics
    .fillStyle(colours.rim)
    .fillRoundedRect(
      x - SCORE_TAB_RIM,
      y - SCORE_TAB_RIM,
      width + 2 * SCORE_TAB_RIM,
      marker.height + 2 * SCORE_TAB_RIM,
      marker.radius,
    )
  graphics.fillStyle(colours.marker).fillRoundedRect(x, y, width, marker.height, marker.radius - SCORE_TAB_RIM)
}
