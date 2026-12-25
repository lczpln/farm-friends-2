import type Phaser from 'phaser'
import { BUBBLE_EMPTY } from '../../constants/interaction'

/** Takes the colour out of an icon with nothing left behind it (a bubble at 0, the packet in hand), or gives it back. */
export function setGrey(icon: Phaser.GameObjects.Image, grey: boolean): void {
  if (!grey) {
    icon.filters?.internal.clear()
    return
  }
  if (!icon.filters) icon.enableFilters()
  icon.filters!.internal.clear()
  icon.filters!.internal.addColorMatrix().colorMatrix.saturate(BUBBLE_EMPTY.iconSaturate)
}
