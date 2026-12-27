import type Phaser from 'phaser'
import { FOREST_PIN } from '../constants/village'
import { PlacePin } from '../trail/PlacePin'
import type { FreeBand } from '../ui/EdgePin'
import type { FarmerPin } from '../ui/FarmerPin'

/**
 * The way to the Morro in Vila do Sino (Lucas 2026-12-25) and on the mine's first floor (Lucas 2026-12-27): while the end
 * of the forest road, or the mine's way out, is off the screen, the edge pin wears a tree and points at it, like the
 * village's own pin on the trail; a tap glides the view there.
 */
export class ForestPin extends PlacePin {
  constructor(
    scene: Phaser.Scene,
    roadEnd: { x: number; y: number },
    farmerPin: FarmerPin,
    freeBand: FreeBand,
    onTap: () => void,
  ) {
    super(scene, FOREST_PIN, roadEnd, [farmerPin], freeBand, onTap)
  }
}
