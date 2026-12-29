import Phaser from 'phaser'
import { CROP_ROLE_LOOK, type CropRole } from '@ff2/shared'
import { NAME_FONT_INFO_KEY, NAME_FONT_KEY } from '../../constants/entry'
import { ROLE_TAG } from '../../constants/seedReceipt'
import { centreCapitalsOn } from '../textInk'

const colourOf = (css: string) => Phaser.Display.Color.HexStringToColor(css).color

/**
 * A crop's kind on a slip of its own colour, from its left edge: the name and the colour are the wiki's too. Its middle
 * is its origin, so it lands evenly.
 */
export function roleTag(scene: Phaser.Scene, left: number, y: number, role: CropRole): Phaser.GameObjects.Container {
  const { height, wordY, padding, corner } = ROLE_TAG
  const { name, fill, light, rim } = CROP_ROLE_LOOK[role]
  // The small face only has capitals.
  const word = scene.add.bitmapText(0, 0, NAME_FONT_KEY, name.toUpperCase())
  const width = Math.ceil(word.width) + 2 * padding
  const middle = Math.round(width / 2)
  centreCapitalsOn(word, NAME_FONT_INFO_KEY, 0, wordY)
  const top = -height / 2
  const inside = width - 2 * corner
  const slip = scene.add
    .graphics({ x: -middle })
    .fillStyle(colourOf(rim))
    .fillRect(corner, top, inside, height)
    .fillRect(0, top + corner, width, height - 2 * corner)
    .fillStyle(colourOf(fill))
    .fillRect(corner, top + corner, inside, height - 2 * corner)
    .fillStyle(colourOf(light))
    .fillRect(corner, top + corner, inside, corner)
  return scene.add.container(left + middle, y, [slip, word]).setSize(width, height)
}
