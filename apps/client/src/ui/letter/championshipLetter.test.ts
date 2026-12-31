import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  ART_DENSITY,
  CHAMPIONSHIP_FISH,
  CHARACTER_NAME_MAX_LENGTH,
  championshipNews,
  type ChampionshipNews,
} from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { LETTER_ART } from '../../constants/entryArt'
import { LETTER_LOOK } from '../../constants/mailbox'
import type { AtelierFontData } from '../atelierFont'
import { wrapWords } from '../wrapWords'

const LABEL_FONT = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../../public/assets/atelier/fontes/rotulo.json', import.meta.url)), 'utf8'),
) as AtelierFontData
const widthOf = (line: string): number =>
  [...line].reduce((width, letter) => width + LABEL_FONT.chars[letter]!.xadvance, 0)
const linesOf = (text: string, margin: number): number => {
  const width = LETTER_ART.paper.w * ART_DENSITY - margin * 2
  // Phaser counts the space after a word when it breaks a line.
  return wrapWords(text, (row) => widthOf(`${row} `) <= width).length
}

/** Lines of the label font from under the head to the seal, and beside a trophy: over the fold, then over the button. */
const ROOM = { letter: 6, overFold: 3, overButton: 2 } as const
const LONG_NAME = 'Danilo Guimarães'

/** Every fish as last week's and as the new one, whoever won. */
const newsOf = (winners: string[], isCaught = true): ChampionshipNews[] =>
  CHAMPIONSHIP_FISH.map(({ id, size: [, max] }) => ({
    fishId: id,
    last: { fishId: id, cm: isCaught ? max - 0.5 : null, winners },
  }))

describe("the room for Ana's championship letter", () => {
  it('keeps a letter with no trophy off the seal, with the longest names and any fish', () => {
    expect(LONG_NAME).toHaveLength(CHARACTER_NAME_MAX_LENGTH)
    const all = [
      ...CHAMPIONSHIP_FISH.map(({ id }) => ({ fishId: id, last: null })),
      ...newsOf([], false),
      ...newsOf([LONG_NAME]),
      ...newsOf([LONG_NAME, LONG_NAME]),
      ...newsOf([LONG_NAME, LONG_NAME, LONG_NAME]),
    ]
    const long = all
      .map((news) => championshipNews(news, false))
      .filter((texts) => texts.reduce((sum, text) => sum + linesOf(text, LETTER_LOOK.padding), 0) > ROOM.letter)
    expect(long).toEqual([])
  })

  it("keeps a winner's letter off the button and the seal", () => {
    const long = [...newsOf([]), ...newsOf([LONG_NAME])]
      .map((news) => championshipNews(news, true))
      .filter(
        ([result, next]) =>
          linesOf(result, LETTER_LOOK.parcel.margin) > ROOM.overFold ||
          linesOf(next, LETTER_LOOK.parcel.margin) > ROOM.overButton,
      )
    expect(long).toEqual([])
  })
})
