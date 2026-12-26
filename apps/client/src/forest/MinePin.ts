import type Phaser from 'phaser'
import { MINE_PIN } from '../constants/mine'
import { PlacePin } from '../trail/PlacePin'
import type { EdgePin, FreeBand } from '../ui/EdgePin'

/**
 * The way to the mine on the Morro (Lucas 2026-12-26): while its mouth is off the screen, boarded or open, the edge pin
 * wears it and points at it, beside the village's bell tower; a tap glides the view there.
 */
export class MinePin extends PlacePin {
  constructor(
    scene: Phaser.Scene,
    door: { x: number; y: number },
    others: readonly (EdgePin | undefined)[],
    freeBand: FreeBand,
    onTap: () => void,
  ) {
    super(scene, MINE_PIN, door, others, freeBand, onTap)
  }
}
