import { describe, expect, it } from 'vitest'
import { GIFT } from '../constants/gifts'
import { DECORATION } from '../decoration/catalogue'
import { defaultStarterLook } from '../account/characterLook'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { addItem, countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { checkGift, GIFT_REFUSAL, giftsLeft, openGift, sendGift } from './gifts'

const box = (i: number) => ({
  ...TOMATO,
  qty: 5,
  id: String(i),
  fromId: 'sender' + Math.floor(i / 5),
  fromName: 'Iara',
  sentAt: NOW,
  toldAt: null,
})
const NOW = Date.UTC(2026, 11, 17, 15)
const DAY_MS = 86_400_000
const TOMATO = { itemId: 'tomate', quality: 2 }

function doc(id: string) {
  const d = createPlayerDoc({
    id,
    look: defaultStarterLook('mulher'),
    farm: { name: `Sítio ${id}`, biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW - 10 * DAY_MS,
  })
  d.inventory = []
  return d
}

describe('gifts between friends (#195)', () => {
  it('moves units of one stack, stars kept, from the sender to the friend', () => {
    const sender = doc('a')
    const friend = doc('b')
    addItem(sender.inventory, TOMATO.itemId, 7, TOMATO.quality)
    expect(sendGift(sender, { ...TOMATO, qty: 5 }, NOW)).toBeNull()
    friend.gifts.waiting.push(box(1))
    expect(countOf(friend.inventory, 'tomate', 2)).toBe(0)
    expect(openGift(friend, '1', NOW + 1)).toMatchObject({
      kind: 'gift',
      fromName: 'Iara',
      itemId: 'tomate',
      qty: 5,
      quality: 2,
      readAt: NOW + 1,
    })
    expect(friend.gifts.waiting).toEqual([])
    expect(openGift(friend, '1', NOW + 2)).toBe('no-gift')
    expect(countOf(sender.inventory, 'tomate', 2)).toBe(2)
    expect(countOf(friend.inventory, 'tomate', 2)).toBe(5)
    expect(giftsLeft(sender, NOW)).toBe(GIFT.perSenderDay - 5)
  })

  it('gives any decoration, which joins the same pieces in the friend’s Bolsa', () => {
    for (const { id } of DECORATION) {
      const sender = doc('a')
      const friend = doc('b')
      addItem(sender.inventory, id, 2)
      addItem(friend.inventory, id, 1)
      expect(sendGift(sender, { itemId: id, quality: 0, qty: 1 }, NOW), id).toBeNull()
      expect(sender.inventory).toEqual([{ itemId: id, quality: 0, qty: 1 }])
      friend.gifts.waiting.push({ ...box(1), itemId: id, quality: 0, qty: 1 })
      expect(openGift(friend, '1', NOW)).toMatchObject({ itemId: id, qty: 1 })
      expect(friend.inventory).toEqual([{ itemId: id, quality: 0, qty: 2 }])
    }
  })

  it('refuses more than the stack holds, another star, odd quantities and unknown items, taking nothing', () => {
    const sender = doc('a')
    addItem(sender.inventory, TOMATO.itemId, 3, TOMATO.quality)
    expect(checkGift(sender, { ...TOMATO, qty: 4 }, NOW)).toBe(GIFT_REFUSAL.notInBag)
    expect(checkGift(sender, { itemId: 'tomate', quality: 0, qty: 1 }, NOW)).toBe(GIFT_REFUSAL.notInBag)
    expect(checkGift(sender, { itemId: 'nada', quality: 0, qty: 1 }, NOW)).toBe(GIFT_REFUSAL.notInBag)
    expect(checkGift(sender, { ...TOMATO, qty: 0 }, NOW)).toBe(GIFT_REFUSAL.badQty)
    expect(checkGift(sender, { ...TOMATO, qty: 1.5 }, NOW)).toBe(GIFT_REFUSAL.badQty)
    expect(sendGift(sender, { ...TOMATO, qty: 4 }, NOW)).toBe(GIFT_REFUSAL.notInBag)
    expect(countOf(sender.inventory, 'tomate', 2)).toBe(3)
    expect(giftsLeft(sender, NOW)).toBe(GIFT.perSenderDay)
  })

  it('keeps every waiting gift when even one unit would not fit', () => {
    const friend = doc('b')
    fillBag(friend)
    friend.inventory[0] = { ...TOMATO, qty: 98 }
    for (let i = 0; i < 30; i++) friend.gifts.waiting.push(box(i))
    const before = JSON.parse(JSON.stringify(friend))
    expect(openGift(friend, '0', NOW)).toBe('bag-full')
    expect(friend).toEqual(before)
    friend.inventory[0]!.qty = 94
    expect(openGift(friend, '0', NOW)).toMatchObject({ qty: 5 })
    expect(friend.gifts.waiting).toHaveLength(29)
  })

  it('allows five item units a Brasília day, whatever the gifts, items and stars, again the next day', () => {
    const sender = doc('a')
    addItem(sender.inventory, TOMATO.itemId, 20, TOMATO.quality)
    addItem(sender.inventory, 'rabanete', 20, 0)
    expect(sendGift(sender, { ...TOMATO, qty: 3 }, NOW)).toBeNull()
    expect(giftsLeft(sender, NOW)).toBe(2)
    // More than what is left is refused whole: nothing leaves the Bolsa and the count stays.
    expect(sendGift(sender, { ...TOMATO, qty: 3 }, NOW)).toBe(GIFT_REFUSAL.dailyLimit)
    expect(countOf(sender.inventory, TOMATO.itemId, TOMATO.quality)).toBe(17)
    expect(giftsLeft(sender, NOW)).toBe(2)
    expect(sendGift(sender, { itemId: 'rabanete', quality: 0, qty: 2 }, NOW)).toBeNull()
    expect(sendGift(sender, { ...TOMATO, qty: 1 }, NOW)).toBe(GIFT_REFUSAL.dailyLimit)
    expect(giftsLeft(sender, NOW + DAY_MS)).toBe(GIFT.perSenderDay)
    expect(sendGift(sender, { ...TOMATO, qty: GIFT.perSenderDay }, NOW + DAY_MS)).toBeNull()
    expect(giftsLeft(sender, NOW + DAY_MS)).toBe(0)
  })
})
