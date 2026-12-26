import type Phaser from 'phaser'
import { TRAIL_PIN } from '../constants/village'
import { PlacePin } from '../trail/PlacePin'
import type { EdgePin, FreeBand } from '../ui/EdgePin'

/**
 * The way out to the trail in Vila do Sino (Lucas 2026-12-26): while the end of the road to the farms is off the screen,
 * the edge pin wears the travel bubble's map and points at it, like the tree of the forest road; a tap glides the view
 * there.
 */
export class TrailPin extends PlacePin {
  constructor(
    scene: Phaser.Scene,
    roadEnd: { x: number; y: number },
    others: readonly (EdgePin | undefined)[],
    freeBand: FreeBand,
    onTap: () => void,
  ) {
    super(scene, TRAIL_PIN, roadEnd, others, freeBand, onTap)
  }
}
