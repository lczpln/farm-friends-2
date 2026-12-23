import type Phaser from 'phaser'
import { NAME_FONT_KEY } from '../../constants/entry'
import { PERK_TAG } from '../../constants/reputation'
import { LABEL_FONT_KEY } from '../../constants/ui'
import { centreInkOn } from '../textInk'
import { percentText, type PerkPrice } from './perkPrice'

/** A price tag around (x, y): the percentage over the title that earned it, green for a discount, amber for a sale. */
export function perkTag(scene: Phaser.Scene, x: number, y: number, perk: PerkPrice): Phaser.GameObjects.Container {
  const look = perk.percent < 0 ? PERK_TAG.good : PERK_TAG.bad
  const { width, height, notch, hole, percentY, labelY } = PERK_TAG
  const card = scene.add.graphics()
  const shape = (inset: number, colour: number) => {
    const right = width / 2 - inset
    const half = height / 2 - inset
    const left = inset - width / 2
    card.fillStyle(colour).fillPoints(
      [
        { x: left, y: -half + notch },
        { x: left + notch, y: -half },
        { x: right, y: -half },
        { x: right, y: half },
        { x: left + notch, y: half },
        { x: left, y: half - notch },
      ] as Phaser.Math.Vector2[],
      true,
    )
  }
  shape(0, look.rim)
  shape(2, look.fill)
  card.fillStyle(look.light).fillRect(notch + 2 - width / 2, 2 - height / 2, width - notch - 4, 2)
  card.fillStyle(look.rim).fillCircle(notch + hole - width / 2, percentY, hole)
  const percent = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, percentText(perk.percent))
  // The small face only has capitals.
  const label = scene.add.bitmapText(0, 0, NAME_FONT_KEY, look.label.toUpperCase())
  centreInkOn(percent, hole, percentY)
  centreInkOn(label, 1, labelY)
  return scene.add.container(x, y, [card, percent, label])
}
