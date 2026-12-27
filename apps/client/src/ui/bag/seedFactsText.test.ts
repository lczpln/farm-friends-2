import { readFileSync } from 'node:fs'
import { CROPS, formatDuration } from '@ff2/shared'
import { expect, it } from 'vitest'
import { SEED_FACTS, SEED_FACT_TEXT } from '../../constants/seedTear'

const font = new URL('../../../public/assets/atelier/fontes/rotulo.json', import.meta.url)
const { chars } = JSON.parse(readFileSync(font, 'utf8')) as { chars: Record<string, { xadvance: number }> }
const widthOf = (text: string) => [...text].reduce((sum, letter) => sum + chars[letter]!.xadvance, 0)

it('writes every seed fact without squeezing a letter', () => {
  const { growthMax, climateMax, water, note } = SEED_FACTS
  for (const { growMs, climate, water: need } of Object.values(CROPS)) {
    expect(widthOf(SEED_FACT_TEXT.growth(formatDuration(growMs)))).toBeLessThanOrEqual(growthMax)
    expect(widthOf(SEED_FACT_TEXT.climate(climate.minC, climate.maxC))).toBeLessThanOrEqual(climateMax)
    expect(widthOf(SEED_FACT_TEXT.water[need])).toBeLessThanOrEqual(water.max)
  }
  for (const words of Object.values(SEED_FACT_TEXT.note)) expect(widthOf(words)).toBeLessThanOrEqual(note.max)
})
