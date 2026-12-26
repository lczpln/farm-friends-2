import type Phaser from 'phaser'
import { VILLAGE_PIN } from '../constants/trail'
import type { EdgePin, FreeBand } from '../ui/EdgePin'
import { PlacePin } from './PlacePin'

/**
 * The way to Vila do Sino on the trail (Lucas 2026-12-25) and on the Morro (Lucas 2026-12-26): while the end of the
 * village's road is off the screen, the edge pin wears its bell tower and points at it, like the house of the way home; a
 * tap glides the view there.
 */
export class VillagePin extends PlacePin {
  constructor(
    scene: Phaser.Scene,
    roadEnd: { x: number; y: number },
    others: readonly (EdgePin | undefined)[],
    freeBand: FreeBand,
    onTap: () => void,
  ) {
    super(scene, VILLAGE_PIN, roadEnd, others, freeBand, onTap)
  }
}
