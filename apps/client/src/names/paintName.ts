import type Phaser from 'phaser'
import { NAME_BEAK, NAME_STRING, NAME_TAG } from '../constants/nameTags'
import type { Box } from './nameBox'

export interface NamePlateLook {
  readonly chip: Box
  /** Down to the owner's head; without one the chip wears a beak. */
  readonly string: Box | undefined
  readonly under: boolean
  /** The owner's line (world px): the beak and the string stand on it wherever the chip slid. */
  readonly ownerX: number
  readonly speaking: boolean
  readonly alpha: number
}

/** Paints a name's chip, and what ties it to its owner: a beak, or a string once it rose. */
export function paintName(graphics: Phaser.GameObjects.Graphics, look: NamePlateLook, scale: number): void {
  const { chip, string, under, speaking, alpha } = look
  paintString(graphics, look, string, scale)
  if (!string) paintBeak(graphics, look, under ? chip.top : chip.bottom, under ? -1 : 1, scale)
  const width = chip.right - chip.left
  const height = chip.bottom - chip.top
  const corner = NAME_TAG.corner * scale
  graphics
    .fillStyle(speaking ? NAME_TAG.speaking : NAME_TAG.colour, (speaking ? 1 : NAME_TAG.alpha) * alpha)
    .fillRect(chip.left + corner, chip.top, width - corner * 2, height)
    .fillRect(chip.left, chip.top + corner, corner, height - corner * 2)
    .fillRect(chip.right - corner, chip.top + corner, corner, height - corner * 2)
}

const tieColour = (speaking: boolean) => (speaking ? NAME_TAG.speaking : NAME_TAG.letters)

function paintString(
  graphics: Phaser.GameObjects.Graphics,
  { ownerX, speaking, alpha }: NamePlateLook,
  string: Box | undefined,
  scale: number,
): void {
  if (!string) return
  const { halfWidth, rim, rimAlpha } = NAME_STRING
  const length = string.bottom - string.top
  graphics
    .fillStyle(NAME_TAG.colour, rimAlpha * alpha)
    .fillRect(ownerX - (halfWidth + rim) * scale, string.top, (halfWidth + rim) * 2 * scale, length + rim * scale)
    .fillStyle(tieColour(speaking), alpha)
    .fillRect(ownerX - halfWidth * scale, string.top, halfWidth * 2 * scale, length)
}

/** Rows narrowing away from the chip's edge: `way` 1 points down to a head, -1 up to the feet. */
function paintBeak(
  graphics: Phaser.GameObjects.Graphics,
  { ownerX, speaking, alpha }: NamePlateLook,
  edge: number,
  way: 1 | -1,
  scale: number,
): void {
  const rows = (halves: readonly number[]) =>
    halves.forEach((half, row) => {
      const top = way > 0 ? edge + row * scale : edge - (row + 1) * scale
      graphics.fillRect(ownerX - half * scale, top, half * 2 * scale, scale)
    })
  graphics.fillStyle(NAME_TAG.colour, NAME_BEAK.rimAlpha * alpha)
  rows(NAME_BEAK.rim)
  graphics.fillStyle(tieColour(speaking), alpha)
  rows(NAME_BEAK.inside)
}
