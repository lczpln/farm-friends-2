import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ASKED_ORES, catalogueItems, ITEM_KIND, itemInfo, itemOfOre, ORDER_LINES, ORDER_NOTES } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { ORDERS_LOOK } from '../constants/orders'
import type { AtelierFontData } from '../ui/atelierFont'
import { wrapWords } from '../ui/wrapWords'

const fontOf = (file: string): AtelierFontData =>
  JSON.parse(
    readFileSync(fileURLToPath(new URL(`../../public/assets/atelier/fontes/${file}.json`, import.meta.url)), 'utf8'),
  ) as AtelierFontData
const LABEL_FONT = fontOf('rotulo')
/** The small capitals a long item name goes in. */
const NAME_FONT = fontOf('nome')

/** The width of a line on the ticket; a letter the font lacks fails the test, on screen it is a hole. */
const widthOf = (line: string, font = LABEL_FONT): number =>
  [...line].reduce((width, letter) => {
    const glyph = font.chars[letter]
    if (!glyph) throw new Error(`the ticket's font has no "${letter}" (${line})`)
    return width + glyph.xadvance
  }, 0)

/** More rows would run under the Feito stamp. */
const REPLY_ROWS = 2

describe("what is written on an order's ticket", () => {
  it.each([...Object.values(ORDER_LINES), ...Object.values(ORDER_NOTES)].flat())('fits the thanks "%s"', (line) => {
    const rows = wrapWords(line, (row) => widthOf(row) <= ORDERS_LOOK.reply.width)
    expect(rows.length).toBeLessThanOrEqual(REPLY_ROWS)
    for (const row of rows) expect(widthOf(row)).toBeLessThanOrEqual(ORDERS_LOOK.reply.width)
  })

  it('has room for the name of any crop, fish, material or ore an order may ask', () => {
    const { ask, ticket } = ORDERS_LOOK
    const asked: readonly string[] = [ITEM_KIND.crop, ITEM_KIND.fish, ITEM_KIND.material]
    const room = ticket.bodyWidth - ask.x - ask.nameGap
    const ores = ASKED_ORES.map((ore) => itemInfo(itemOfOre(ore))!)
    const items = [...catalogueItems().filter(({ kind }) => asked.includes(kind)), ...ores]
    const long = items.map(({ name }) => name).filter((name) => widthOf(name.toLowerCase()) > room)
    expect(long.filter((name) => widthOf(name.toLocaleUpperCase('pt-BR'), NAME_FONT) > room)).toEqual([])
  })
})
