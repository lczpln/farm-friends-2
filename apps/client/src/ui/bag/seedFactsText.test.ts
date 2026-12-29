import { readFileSync } from 'node:fs'
import { CROPS, CROP_ROLE_LOOK, formatDuration } from '@ff2/shared'
import { expect, it } from 'vitest'
import { ROLE_TAG, SEED_RECEIPT } from '../../constants/seedReceipt'
import { SEED_FACTS, SEED_FACT_TEXT, TEAR_HOLE } from '../../constants/seedTear'
import { RECEIPT_ROW } from './receiptFit'
import { harvestWords } from './shopModel'

/** How wide a font of the export writes a text. */
function widthIn(font: 'rotulo' | 'nome') {
  const file = new URL(`../../../public/assets/atelier/fontes/${font}.json`, import.meta.url)
  const { chars } = JSON.parse(readFileSync(file, 'utf8')) as { chars: Record<string, { xadvance: number }> }
  return (text: string) => [...text].reduce((sum, letter) => sum + chars[letter]!.xadvance, 0)
}
const widthOf = widthIn('rotulo')
const slipWord = widthIn('nome')

it('writes every seed fact without squeezing a letter', () => {
  const { harvest, climateMax, water, note } = SEED_FACTS
  for (const crop of CROPS) {
    const { reis, xp } = harvestWords(crop)
    const coin = RECEIPT_ROW.icon + 2 * RECEIPT_ROW.gap
    expect(widthOf(reis) + coin + widthOf(xp), crop.id).toBeLessThanOrEqual(harvest.max)
    expect(widthOf(SEED_FACT_TEXT.climate(crop.climate.minC, crop.climate.maxC))).toBeLessThanOrEqual(climateMax)
    expect(widthOf(SEED_FACT_TEXT.water[crop.water])).toBeLessThanOrEqual(water.max)
  }
  for (const words of Object.values(SEED_FACT_TEXT.note)) expect(widthOf(words)).toBeLessThanOrEqual(note.max)
})

it('fits the kind and the time of every seed in one row, and its harvest beside the "i" in the Bolsa', () => {
  const { left, clock, timeMax, rows } = SEED_RECEIPT
  for (const crop of CROPS) {
    const slip = slipWord(CROP_ROLE_LOOK[crop.role].name.toUpperCase()) + 2 * ROLE_TAG.padding
    const time = widthOf(formatDuration(crop.growMs))
    expect(time, crop.id).toBeLessThanOrEqual(timeMax)
    const end = left + slip + clock.before + clock.width + clock.after + time
    expect(end, crop.id).toBeLessThanOrEqual(TEAR_HOLE.width)
    const { reis, xp } = harvestWords(crop)
    expect(widthOf(reis) + RECEIPT_ROW.gap + RECEIPT_ROW.icon, crop.id).toBeLessThanOrEqual(rows.max)
    expect(widthOf(xp), crop.id).toBeLessThanOrEqual(rows.max)
  }
})
