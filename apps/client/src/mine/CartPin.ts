import type Phaser from 'phaser'
import { CART_PIN } from '../constants/mine'
import { PlacePin } from '../trail/PlacePin'
import type { EdgePin, FreeBand } from '../ui/EdgePin'

/**
 * The way back up from the mine's floors with no way out of their own (Lucas 2026-12-27): while the cart is off the
 * screen, the edge pin wears it and points at it, as the forest's tree does on the first floor; a tap glides the view
 * there.
 */
export class CartPin extends PlacePin {
  constructor(
    scene: Phaser.Scene,
    cart: { x: number; y: number },
    others: readonly (EdgePin | undefined)[],
    freeBand: FreeBand,
    onTap: () => void,
  ) {
    super(scene, CART_PIN, cart, others, freeBand, onTap)
  }
}
