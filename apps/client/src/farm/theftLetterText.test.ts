import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  GOOD_LETTERS,
  MIXED_LETTERS,
  THEFT_LETTERS,
  THEMED_GOOD_LETTERS,
  THEMED_MIXED_LETTERS,
  THEMED_THEFT_LETTERS,
} from '@ff2/shared'
import { expect, it } from 'vitest'
import { DANILO_NOTE_LOOK } from '../constants/danilo'
import type { AtelierFontData } from '../ui/atelierFont'
import { wrapEvenly } from '../ui/wrapWords'

const LABEL_FONT = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../public/assets/atelier/fontes/rotulo.json', import.meta.url)), 'utf8'),
) as AtelierFontData

/** The width of a line on the letter; a letter the font lacks fails the test, on screen it is a hole. */
const widthOf = (line: string): number =>
  [...line].reduce((width, letter) => {
    const glyph = LABEL_FONT.chars[letter]
    if (!glyph) throw new Error(`the letter's font has no "${letter}" (${line})`)
    return width + glyph.xadvance
  }, 0)

/** More rows than this and the paper outgrows a small phone. */
const MAX_ROWS = 7

const LETTERS = [
  ...[...THEFT_LETTERS, ...THEMED_THEFT_LETTERS],
  ...[...GOOD_LETTERS, ...THEMED_GOOD_LETTERS],
  ...[...MIXED_LETTERS, ...THEMED_MIXED_LETTERS],
]

it.each(LETTERS)('fits "$opening"', ({ opening, closing }) => {
  const rows = [opening, closing].flatMap((text) => wrapEvenly(text, widthOf, DANILO_NOTE_LOOK.textWidth))
  expect(rows.length).toBeLessThanOrEqual(MAX_ROWS)
  const words = [opening, closing].join(' ')
  expect(rows.join(' ')).toBe(words)
  for (const row of rows) expect(widthOf(row)).toBeLessThanOrEqual(DANILO_NOTE_LOOK.textWidth)
})
