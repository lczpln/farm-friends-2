import type Phaser from 'phaser'
import { HOME_PIN } from '../constants/trail'
import type { FreeBand } from '../ui/EdgePin'
import type { FarmerPin } from '../ui/FarmerPin'
import { PlacePin } from './PlacePin'

/**
 * The way home on the trail (#337, Lucas 2026-12-18): while the player's own gate is off the screen, the edge pin wears a
 * house and points at it, like the farmer's pin; a tap glides the view to the gate.
 */
export class HomePin extends PlacePin {
  constructor(
    scene: Phaser.Scene,
    gate: { x: number; y: number },
    farmerPin: FarmerPin,
    freeBand: FreeBand,
    onTap: () => void,
  ) {
    super(scene, HOME_PIN, gate, [farmerPin], freeBand, onTap)
  }
}
