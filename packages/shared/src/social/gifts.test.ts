import { describe, expect, it } from 'vitest'
import { GIFT } from '../constants/gifts'
import { defaultStarterLook } from '../account/characterLook'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { addItem, countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { checkGift, checkGiftRoom, GIFT_REFUSAL, giftsLeft, receiveGift, sendGift } from './gifts'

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
    receiveGift(friend, { ...TOMATO, qty: 5 })
    expect(countOf(sender.inventory, 'tomate', 2)).toBe(2)
    expect(countOf(friend.inventory, 'tomate', 2)).toBe(5)
    expect(giftsLeft(sender, NOW)).toBe(GIFT.perSenderDay - 1)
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

  it("refuses a gift the friend's full Bolsa cannot take (#410)", () => {
    const friend = doc('b')
    fillBag(friend)
    expect(checkGiftRoom(friend, { ...TOMATO, qty: 1 })).toBe(GIFT_REFUSAL.friendBagFull)
    friend.inventory[0] = { ...TOMATO, qty: 98 }
    expect(checkGiftRoom(friend, { ...TOMATO, qty: 1 })).toBeNull()
  })

  it('allows five gifts a Brasília day, again the next day', () => {
    const sender = doc('a')
    addItem(sender.inventory, TOMATO.itemId, 20, TOMATO.quality)
    for (let i = 0; i < GIFT.perSenderDay; i++) expect(sendGift(sender, { ...TOMATO, qty: 1 }, NOW)).toBeNull()
    expect(sendGift(sender, { ...TOMATO, qty: 1 }, NOW)).toBe(GIFT_REFUSAL.dailyLimit)
    expect(giftsLeft(sender, NOW + DAY_MS)).toBe(GIFT.perSenderDay)
    expect(sendGift(sender, { ...TOMATO, qty: 1 }, NOW + DAY_MS)).toBeNull()
  })
})
