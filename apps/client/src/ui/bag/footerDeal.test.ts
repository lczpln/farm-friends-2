import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { decorationName, ART_DENSITY, BAITS, CROPS, DECORATION, RODS, catalogueItems } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { decorationWords } from '../../constants/decoration'
import { CARPENTRY_LOOK } from '../../constants/carpentry'
import { formatReis } from '../formatReis'
import { bagPaperSize, BAG_SHEET_ART, carpentryPaperSize } from '../../constants/entryArt'
import { BAG_SHEET, FOOTER_TEXT, PAPER_LABEL } from '../../constants/ui'
import type { AtelierFontData } from '../atelierFont'
import { footerContent, stackDeal, type FooterContent } from './footerDeal'

/** The receipt as one line, parts joined by a space ("120 X 1 725"). */
const receipt = (content: FooterContent) => content.receipt.map((part) => part.text).join(' ')

describe('footerContent', () => {
  it('shows a stack as qty X unit and moves the whole stack', () => {
    const content = footerContent('Batata-doce', { kind: 'price', qty: 120, unit: 1725 })
    expect(receipt(content)).toBe('120 X 1.725')
    expect(content.amount).toBe(207_000)
  })

  it('shows a single unit as 1 UN at its price', () => {
    const content = footerContent('Lenha', { kind: 'price', qty: 1, unit: 4 })
    expect(receipt(content)).toBe(`1 ${FOOTER_TEXT.unit}`)
    expect(content.amount).toBe(4)
  })

  it('shows a pack of 10 seeds as 10 X unit', () => {
    const content = footerContent('Milho', { kind: 'price', qty: 10, unit: 25 })
    expect(receipt(content)).toBe('10 X 25')
    expect(content.amount).toBe(250)
  })

  it('shows a locked thing by its Nível with the price it will cost', () => {
    const content = footerContent('Vara de prata', { kind: 'locked', level: 18, amount: 30_000 })
    expect(receipt(content)).toBe(`${FOOTER_TEXT.level} 18`)
    expect(content.amount).toBe(30_000)
  })

  it('shows what is not for sale or sold out with words and no amount', () => {
    const seed = footerContent('Semente de milho', stackDeal(5, undefined))
    expect(receipt(seed)).toBe(FOOTER_TEXT.notForSale)
    expect(seed.amount).toBeUndefined()
    const soldOut = footerContent('Cebola', { kind: 'note', words: FOOTER_TEXT.soldOut })
    expect(receipt(soldOut)).toBe(FOOTER_TEXT.soldOut)
    expect(soldOut.amount).toBeUndefined()
  })

  it('says what a stack turns into, with no réis (smelting, #173)', () => {
    const ore = footerContent('Minério de cobre', { kind: 'makes', give: 6, get: 3, words: 'BARRAS' })
    expect(receipt(ore)).toBe('6 DÃO 3 BARRAS')
    expect(ore.amount).toBeUndefined()
  })

  it('never leaves the receipt empty', () => {
    for (const content of [
      footerContent('a', { kind: 'price', qty: 0, unit: 3 }),
      footerContent('a', { kind: 'price', qty: 1, unit: 0 }),
      footerContent('a', stackDeal(1, undefined)),
      footerContent('a', { kind: 'locked', level: 1, amount: 0 }),
    ]) {
      expect(content.receipt.length).toBeGreaterThan(0)
    }
  })
})

/** The exported label font (`pnpm art:export`), in game art px. */
const LABEL_FONT = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../../public/assets/atelier/fontes/rotulo.json', import.meta.url)), 'utf8'),
) as AtelierFontData

const WORD_FONT = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../../public/assets/atelier/fontes/nome.json', import.meta.url)), 'utf8'),
) as AtelierFontData

function labelWidth(text: string, font = LABEL_FONT): number {
  let width = 0
  for (const letter of text) {
    const glyph = font.chars[letter]
    if (!glyph) throw new Error(`the ${font.font} font has no "${letter}" (in "${text}")`)
    width += glyph.xadvance
  }
  return width
}

describe('footer names', () => {
  it('fits all decoration names in the Bolsa and keeps the effect clear of the price at the carpentry', () => {
    const bag = bagPaperSize(BAG_SHEET_ART.minRows).w * ART_DENSITY - BAG_SHEET.footerInset * 2
    const shop = carpentryPaperSize().w * ART_DENSITY - CARPENTRY_LOOK.footerInset * 2
    for (const piece of DECORATION) {
      const name = decorationName(piece)
      expect(labelWidth(name) + (name.length - 1) * BAG_SHEET.tightSpacing, name).toBeLessThanOrEqual(bag)
      const words = labelWidth(decorationWords(piece), WORD_FONT)
      const price = labelWidth(formatReis(piece.reis)) + PAPER_LABEL.iconGap + PAPER_LABEL.iconSize
      expect(words + PAPER_LABEL.iconGap + price, name).toBeLessThanOrEqual(shop)
    }
  })

  it('fit on the footer line in the label font', () => {
    const line = bagPaperSize(BAG_SHEET_ART.minRows).w * ART_DENSITY - BAG_SHEET.footerInset * 2
    const names = [
      ...catalogueItems().map((item) => item.name),
      ...CROPS.map((crop) => crop.name),
      ...RODS.map((rod) => rod.name),
      ...BAITS.map((bait) => bait.name),
    ]
    const tightWidth = (name: string) => labelWidth(name) + (name.length - 1) * BAG_SHEET.tightSpacing
    const tooWide = names.filter((name) => tightWidth(name) > line)
    // The one name for the small capitals; a new one here asks for a look at the gift sheet first.
    expect(tooWide).toEqual(['Semente de feijão-de-corda'])
    for (const name of tooWide) expect(labelWidth(name.toUpperCase(), WORD_FONT), name).toBeLessThanOrEqual(line)
  })
})
