import { describe, expect, it } from 'vitest'
import type { BagEntry, BagView } from '../BagPanel'
import { COIN_ICON } from '../../constants/ui'
import { cropOfSeed } from '@ff2/shared'
import {
  levelLock,
  holdDelay,
  priceFor,
  quantityFor,
  receiptOf,
  shopDetails,
  shopPages,
  steppedPrice,
} from './shopModel'

const entry: BagEntry = { itemId: 'melancia', quality: 0, qty: 5, label: '5' }
const view: BagView = {
  shop: true,
  tabIcon: 'moeda',
  title: () => 'Vender',
  emptyTitle: 'Sem itens',
  entries: () => [entry],
  dealOf: () => ({ kind: 'price', unit: 40, qty: 5 }),
}

describe('fixed shop grid and receipt', () => {
  it('strikes the old unit price above the quote only when reputation changed it', () => {
    const perk = { base: 40, percent: -10 }
    const coin = { icon: COIN_ICON }
    const quote = [
      ['5 × 36', coin],
      ['Total 180', coin],
    ]
    expect(shopDetails(view, entry, 5, { kind: 'price', qty: 5, unit: 36 })).toEqual(quote)
    expect(shopDetails(view, entry, 5, { kind: 'price', qty: 5, unit: 36, perk })).toEqual([
      [{ struck: '40' }],
      ['5 × 36'],
      quote[1],
    ])
  })
  it('strikes the list price inside the sum, in the same rows before and after it lowers the total', () => {
    const coin = { icon: COIN_ICON }
    const ten = { kind: 'price', qty: 10, unit: 2, total: 18, perk: { percent: -10 } } as const
    expect(shopDetails(view, entry, 10, ten)).toEqual([
      ['10 ×', { unit: '2', crossed: true }],
      ['Total 18', coin],
    ])
    const one = { kind: 'price', qty: 1, unit: 2, total: 2 } as const
    expect(shopDetails(view, entry, 1, one)).toEqual([
      ['1 ×', { unit: '2', crossed: false }],
      ['Total 2', coin],
    ])
  })
  it('keeps the item count out of pagination, paginating a family before the next one', () => {
    const entries = Array.from({ length: 17 }, (_, n) => ({
      ...entry,
      itemId: String(n),
      family: n === 16 ? 'Grandes' : 'Pequenos',
    }))
    const pages = shopPages({ ...view, families: ['Pequenos', 'Grandes'], entries: () => entries }, 15)
    expect(pages.map((p) => [p.heading, p.entries.length])).toEqual([
      ['Pequenos 1/2', 15],
      ['Pequenos 2/2', 1],
      ['Grandes', 1],
    ])
    expect(pages.flatMap((p) => p.entries)).toEqual(entries)
    expect(shopPages({ ...view, entries: () => [] }, 15)).toHaveLength(1)
    // The Baú with a step paid (#409): its empty slots make a page too, only as long as the slots it has.
    const chest = shopPages({ ...view, entries: () => entries.slice(0, 3), slots: () => 25 }, 20)
    expect(chest.map(({ entries, slots }) => [entries.length, slots])).toEqual([
      [3, 20],
      [0, 5],
    ])
  })
  it('starts with the maximum on transfers, clamps on refresh and speeds up only while held', () => {
    const action = { label: 'Guardar', max: 5, startMax: true }
    expect(quantityFor(action)).toBe(5)
    expect(quantityFor(action, 2)).toBe(2)
    expect(quantityFor({ ...action, max: 1 }, 5)).toBe(1)
    expect(quantityFor({ ...action, startMax: false })).toBe(1)
    expect(holdDelay(1)).toBeLessThan(holdDelay(0))
    expect(holdDelay(12)).toBeLessThan(holdDelay(1))
  })
  it('conceals custom material rows and prices, leaving ordinary repair locks untouched', () => {
    const details = [
      ['3/5', { icon: 'barra-cobre' }],
      ['400', { icon: 'moeda' }],
    ]
    const recipe = { ...view, detailsOf: () => details }
    const hidden = { ...entry, ...levelLock(true, 'Enfrenta pedra dura') }
    expect(shopDetails(recipe, hidden, 1, view.dealOf(entry))).toEqual([['Enfrenta pedra dura']])
    expect(shopDetails(recipe, { ...entry, locked: true }, 1, view.dealOf(entry))).toEqual(details)
    expect(
      shopDetails(recipe, { ...entry, ...levelLock(false, 'Enfrenta pedra dura') }, 1, view.dealOf(entry)),
    ).toEqual(details)
  })
  it('pairs both prices with coins while leaving a transfer entirely non-monetary', () => {
    const price = view.dealOf(entry)
    expect(shopDetails(view, entry, 5, price)).toEqual([
      ['5 × 40', { icon: 'moeda' }],
      ['Total 200', { icon: 'moeda' }],
    ])
    const transfer = [['Bolsa 5 → 3'], ['Baú 8 → 10']]
    expect(shopDetails({ ...view, detailsOf: () => transfer }, entry, 2, price)).toEqual(transfer)
  })
})

describe('the price a seller picks (#765)', () => {
  const price = { min: 437, max: 874, step: 20, start: 650 }

  it('starts where the action says and stays inside the band when the item changes', () => {
    expect(priceFor({ label: '', price })).toBe(650)
    expect(priceFor({ label: '', price }, 2_000)).toBe(874)
    expect(priceFor({ label: '' }, 650)).toBeUndefined()
  })

  it('steps by round prices and still reaches both ends of the band', () => {
    expect(steppedPrice(price, 437, 1)).toBe(440)
    expect(steppedPrice(price, 650, -1)).toBe(640)
    expect(steppedPrice(price, 440, -1)).toBe(437)
    expect(steppedPrice(price, 860, 1)).toBe(874)
    expect(steppedPrice(price, 874, 1)).toBe(874)
  })
})

describe('seed card in a receipt (#648)', () => {
  const seed: BagEntry = { itemId: 'semente-rabanete', quality: 0, qty: 0, label: '' }
  const price = { kind: 'price', qty: 1, unit: 2 } as const
  const stall: BagView = { ...view, cropOfSeed, dealOf: () => price }

  it('keeps the stall quote beside the card, while the Bolsa card stands alone', () => {
    const shop = receiptOf(stall, seed, 3, price)
    expect(shop.crop?.id).toBe('rabanete')
    expect(shop.quoted).toBe(true)
    expect(shop.lines).toEqual(shopDetails(stall, seed, 3, price))
    const bag = receiptOf(stall, seed, 1, { kind: 'note', words: 'SEMENTE' })
    expect(bag).toMatchObject({ quoted: false, lines: [] })
    expect(bag.crop?.id).toBe('rabanete')
  })

  it('offers no card for a hidden seed, a non-seed or a view without seed info', () => {
    const mystery = { ...seed, ...levelLock(true, 'Nível 9') }
    expect(receiptOf(stall, mystery, 1, price)).toMatchObject({ crop: undefined, lines: [['Nível 9']] })
    expect(receiptOf(stall, { ...seed, itemId: 'racao' }, 1, price).crop).toBeUndefined()
    expect(receiptOf(view, seed, 1, price)).toMatchObject({ crop: undefined, quoted: false })
  })
})
