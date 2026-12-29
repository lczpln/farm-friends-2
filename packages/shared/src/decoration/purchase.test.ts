import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { INVENTORY } from '../constants/inventory'
import { fitsInBag, putInChest, takeFromChest } from '../inventory/bag'
import { addItem, countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { isSellableItem } from '../items/catalogue'
import { FARM_REFUSAL, sellItem } from '../farming/plots'
import { GIFT_REFUSAL, sendGift } from '../social/gifts'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { DECORATION, decorationById, isDecorationId } from './catalogue'
import { RARE_ID } from '../constants/rares'
import { FAIR_ROTATION } from '../calendar/gameCalendar'
import { fairPieceOf } from './availability'
import { buyFairPiece, buyDecoration, checkBuyDecoration, DECORATION_REFUSAL } from './purchase'

const JUNE = Date.parse('2026-06-01T10:00:00-03:00')
const CHRISTMAS = Date.parse('2026-12-25T10:00:00-03:00')
const BAMBOO = { itemId: 'ferramenta-vara', quality: 0, qty: 1 }
const DAISIES = 'canteiro-de-margaridas'

function farm(level = 60, reis = 1_000_000) {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: JUNE,
  })
  doc.progress.level = level
  doc.wallet.reis = reis
  return doc
}

describe('buying decorations from Tio Cedinho (#280)', () => {
  it('recognises exactly the decoration catalogue and keeps it out of the shipping box', () => {
    for (const piece of DECORATION) {
      expect(isDecorationId(piece.id)).toBe(true)
      expect(decorationById(piece.id)).toBe(piece)
      expect(isSellableItem(piece.id)).toBe(false)
    }
    for (const invalid of [[], null, 1, 'milho', 'constructor']) expect(isDecorationId(invalid)).toBe(false)
  })

  it('charges the listed price once, at the exact Nível and balance, and gives one piece', () => {
    const doc = farm(2, 20)
    expect(checkBuyDecoration(doc, DAISIES, JUNE, true)).toBeNull()
    expect(buyDecoration(doc, DAISIES, JUNE, true)).toBeNull()
    expect(doc.wallet.reis).toBe(0)
    expect(doc.inventory).toEqual([BAMBOO, { itemId: DAISIES, qty: 1, quality: 0 }])
  })

  it('charges a whole batch and never splits a purchase at the slot or wallet limit', () => {
    const doc = farm(2, 80)
    addItem(doc.inventory, DAISIES, 96)
    expect(buyDecoration(doc, DAISIES, JUNE, true, 5)).toBe(DECORATION_REFUSAL.coins)
    expect(buyDecoration(doc, DAISIES, JUNE, true, 4)).toBe(DECORATION_REFUSAL.bagFull)
    for (const qty of [0, -1, 1.5, NaN, Infinity]) {
      expect(buyDecoration(doc, DAISIES, JUNE, true, qty)).toBe(DECORATION_REFUSAL.quantity)
    }
    expect(buyDecoration(doc, DAISIES, JUNE, true, 3)).toBeNull()
    expect(doc.wallet.reis).toBe(20)
    expect(doc.inventory).toEqual([BAMBOO, { itemId: DAISIES, quality: 0, qty: 99 }])
  })

  it('keeps the purchased piece when a sale or gift is attempted', () => {
    const doc = farm(2, 20)
    expect(buyDecoration(doc, DAISIES, JUNE, true)).toBeNull()
    expect(sellItem(doc, DAISIES, 1, 0)).toBe(FARM_REFUSAL.notSellable)
    expect(sendGift(doc, { itemId: DAISIES, qty: 1, quality: 0 }, JUNE)).toBe(GIFT_REFUSAL.decoration)
    expect(doc.wallet.reis).toBe(0)
    expect(countOf(doc.inventory, DAISIES)).toBe(1)
  })

  it.each([
    [DAISIES, 2, 20, false, DECORATION_REFUSAL.away],
    [DAISIES, 1, 20, true, DECORATION_REFUSAL.level],
    [DAISIES, 2, 19, true, DECORATION_REFUSAL.coins],
    ['presepio', 10, 2500, true, DECORATION_REFUSAL.season],
    ['galo-de-barro', 4, 350, true, DECORATION_REFUSAL.fairOnly],
    [RARE_ID.chime, 60, 2500, true, DECORATION_REFUSAL.notForSale],
  ] as const)(
    'refuses %s (level %i, %i réis, at post %s) with %s and takes nothing',
    (id, level, reis, atPost, reason) => {
      const doc = farm(level, reis)
      expect(buyDecoration(doc, id, JUNE, atPost)).toBe(reason)
      expect(doc.wallet.reis).toBe(reis)
      expect(doc.inventory).toEqual([BAMBOO])
    },
  )

  it('keeps a piece outside its season, without letting the player buy another', () => {
    const doc = farm(10, 5000)
    expect(buyDecoration(doc, 'fogueira', JUNE, true)).toBeNull()
    expect(buyDecoration(doc, 'fogueira', CHRISTMAS, true)).toBe(DECORATION_REFUSAL.season)
    expect(countOf(doc.inventory, 'fogueira')).toBe(1)
    expect(doc.wallet.reis).toBe(2500)
  })

  it('tops up a partial stack in a full Bolsa but refuses a different piece before charging', () => {
    const doc = farm(3, 60)
    addItem(doc.inventory, DAISIES, 98)
    fillBag(doc)
    expect(buyDecoration(doc, 'vaso-de-flor', JUNE, true)).toBe(DECORATION_REFUSAL.bagFull)
    expect(doc.wallet.reis).toBe(60)
    expect(countOf(doc.inventory, 'vaso-de-flor')).toBe(0)
    expect(buyDecoration(doc, DAISIES, JUNE, true)).toBeNull()
    expect(doc.wallet.reis).toBe(40)
    expect(doc.inventory).toHaveLength(INVENTORY.bagSlots)
    expect(countOf(doc.inventory, DAISIES)).toBe(99)
  })

  it('allows only one slot per decoration id even with spare slots, including chest transfers', () => {
    const doc = farm(2, 100)
    addItem(doc.inventory, DAISIES, 2)
    expect(putInChest(doc, 1)).toBe(2)
    addItem(doc.inventory, DAISIES, 98)
    expect(takeFromChest(doc, 0)).toBe(1)
    expect(takeFromChest(doc, 0)).toBe(0)
    expect(buyDecoration(doc, DAISIES, JUNE, true)).toBe(DECORATION_REFUSAL.bagFull)
    expect(doc.wallet.reis).toBe(100)
    expect(doc.inventory).toEqual([BAMBOO, { itemId: DAISIES, qty: 99, quality: 0 }])
    expect(countOf(doc.chest, DAISIES)).toBe(1)
    expect(fitsInBag(doc, [{ itemId: 'milho', qty: 100 }])).toBe(true)
  })
})

describe('weekly fair (#281)', () => {
  const week = 7 * 86400000
  const noon = FAIR_ROTATION.start + 12 * 3600000
  it('rotates in catalogue order at midnight in Brasília and wraps in both directions', () => {
    const ids = DECORATION.filter((p) => p.fairOnly).map((p) => p.id)
    expect(ids).toHaveLength(8)
    expect(Array.from({ length: 9 }, (_, i) => fairPieceOf(FAIR_ROTATION.start + i * week).id)).toEqual([
      ...ids,
      ids[0],
    ])
    expect(fairPieceOf(FAIR_ROTATION.start - 1).id).toBe(ids[7])
    expect(fairPieceOf(FAIR_ROTATION.start + week - 1).id).toBe(ids[0])
  })
  it('rejects stale, remote, closed, locked or unaffordable offers before charging', () => {
    const doc = farm(4, 700)
    const id = 'galo-de-barro'
    expect(buyFairPiece(doc, id, noon + week, true)).toBe(DECORATION_REFUSAL.season)
    expect(buyFairPiece(doc, id, noon, false)).toBe(DECORATION_REFUSAL.away)
    expect(buyFairPiece(doc, id, FAIR_ROTATION.start, true)).toBe(DECORATION_REFUSAL.away)
    expect(buyFairPiece(farm(3), id, noon, true)).toBe(DECORATION_REFUSAL.level)
    expect(buyFairPiece(doc, id, noon, true, 3)).toBe(DECORATION_REFUSAL.coins)
    expect(buyFairPiece(doc, id, noon, true, 2)).toBeNull()
    expect(doc.wallet.reis).toBe(0)
    expect(countOf(doc.inventory, id)).toBe(2)
  })
})
