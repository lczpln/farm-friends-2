import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { catalogueItems, ITEM_KIND, ORDER_LINES, ORDER_NOTES } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { ORDERS_LOOK } from '../constants/orders'
import type { AtelierFontData } from '../ui/atelierFont'
import { wrapWords } from '../ui/wrapWords'

const LABEL_FONT = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../public/assets/atelier/fontes/rotulo.json', import.meta.url)), 'utf8'),
) as AtelierFontData

/** The width of a line on the ticket; a letter the font lacks fails the test, on screen it is a hole. */
const widthOf = (line: string): number =>
  [...line].reduce((width, letter) => {
    const glyph = LABEL_FONT.chars[letter]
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

  it('has room for the name of any crop, fish or material an order may ask', () => {
    const { ask, ticket } = ORDERS_LOOK
    const asked: readonly string[] = [ITEM_KIND.crop, ITEM_KIND.fish, ITEM_KIND.material]
    const tooLong = catalogueItems().filter(
      ({ kind, name }) => asked.includes(kind) && ask.x + widthOf(name.toLowerCase()) > ticket.bodyWidth,
    )
    expect(tooLong.map(({ name }) => name)).toEqual([])
  })
})
