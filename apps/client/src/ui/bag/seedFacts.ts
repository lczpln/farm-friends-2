import Phaser from 'phaser'
import type { CropSheet } from '@ff2/shared'
import { SEED_CARD_SCENE } from '../../constants/entryArt'
import { SEED_FACTS, SEED_FACT_INK, SEED_FACT_TEXT, TEAR_CUT, TEAR_FOLDS, TEAR_HOLE } from '../../constants/seedTear'
import { COIN_ICON } from '../../constants/ui'
import { addIcon } from '../icons'
import { RECEIPT_ROW } from './receiptFit'
import { harvestWords } from './shopModel'

/** Writes in the receipt's own hand, centred on x, squeezed only past `max`. */
export type ReceiptLabel = (
  text: string,
  x: number,
  y: number,
  max: number,
  font?: string,
) => Phaser.GameObjects.BitmapText

/** Moves a word the receipt wrote on x = 0 so that it starts at `left`. */
export const startAt = (word: Phaser.GameObjects.BitmapText, left: number): Phaser.GameObjects.BitmapText =>
  word.setX(word.x + left + Math.round(word.displayWidth / 2))

/** One sheet of facts: only one receipt is on the screen at a time. */
const FACTS_KEY = 'ficha-da-semente'
export const foldFrame = (fold: number) => `dobra-${fold}`

/** Cuts the drawings of the card out of their one picture, the first time they are needed. */
function cutSheet(scene: Phaser.Scene): void {
  const sheet = scene.textures.get(SEED_CARD_SCENE)
  if (sheet.has(foldFrame(0))) return
  for (const [name, [x, y, width, height]] of Object.entries(TEAR_CUT)) sheet.add(name, 0, x, y, width, height)
  TEAR_FOLDS.forEach(([x, y, width, height], fold) => sheet.add(foldFrame(fold), 0, x, y, width, height))
}

/** The card's own small clock, at the size it is drawn. */
export function seedClock(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Image {
  cutSheet(scene)
  return scene.add.image(x, y, SEED_CARD_SCENE, 'clock')
}

/** Paints the sheet under the paper with what the seed asks for, as one picture, and returns its key. */
export function paintSeedFacts(scene: Phaser.Scene, crop: CropSheet, label: ReceiptLabel): string {
  cutSheet(scene)
  const { width, height } = TEAR_HOLE
  const { left, iconX, wordsX, harvest, climateY, climateMax, drop, water, note } = SEED_FACTS
  const word = (text: string, x: number, y: number, max: number, ink: number = SEED_FACT_INK.fact) =>
    startAt(label(text, 0, y, max).setTintMode(Phaser.TintModes.FILL).setTint(ink), x)
  const art = (x: number, y: number, cut: keyof typeof TEAR_CUT) => scene.add.image(x, y, SEED_CARD_SCENE, cut)
  const { minC, maxC } = crop.climate
  const gives = harvestWords(crop)
  const { gap, icon } = RECEIPT_ROW
  const reis = word(gives.reis, left, harvest.y, harvest.max)
  const coinLeft = left + reis.displayWidth + gap
  const parts = [
    art(width / 2, height / 2, 'under'),
    reis,
    addIcon(scene, coinLeft + icon / 2, harvest.y, COIN_ICON).setDisplaySize(icon, icon),
    word(gives.xp, coinLeft + icon + gap, harvest.y, harvest.max),
    art(iconX, climateY, 'thermometer'),
    word(SEED_FACT_TEXT.climate(minC, maxC), wordsX, climateY, climateMax),
    addIcon(scene, drop.x, climateY, drop.icon),
    word(SEED_FACT_TEXT.water[crop.water], water.x, climateY, water.max),
    word(SEED_FACT_TEXT.note[crop.role], left, note.y, note.max, SEED_FACT_INK.note),
  ]
  const painted = scene.textures.exists(FACTS_KEY)
    ? (scene.textures.get(FACTS_KEY) as Phaser.Textures.DynamicTexture)
    : scene.textures.addDynamicTexture(FACTS_KEY, width, height)!
  painted.clear()
  for (const part of parts) painted.draw(part)
  painted.render()
  for (const part of parts) part.destroy()
  return FACTS_KEY
}
