import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { upgradePlayerDoc } from '../player/upgradePlayerDoc'
import { cloneDoc } from '../player/PlayerDoc'
import { addItem, countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { putInChest, takeFromChest } from '../inventory/bag'
import { shipItem, unshipItem, collectShipping } from '../farming/shipping'
import { sellItem } from '../farming/plots'
import { sellAtStall } from '../village/stall'
import { sendGift, openGift } from '../social/gifts'
import { DAY_MS } from '../constants/time'
import { FARM_COMMAND, parsePlayerCommand } from '../commands/farmCommand'
import { readLetter } from '../mail/letters'
import { claimOrder, deliverParcels } from '../mail/parcels'
import { buyFishingGear, equipFishingGear, equippedRodId, giveFirstCan, ownsRod } from './gear'
import { FISHING_SHOP } from './catalogue'

const now = Date.UTC(2026, 5, 15, 12)
const bamboo = 'ferramenta-vara',
  bronze = 'ferramenta-vara-bronze',
  silver = 'ferramenta-vara-prata',
  worm = 'isca-minhoca'
function setup() {
  const doc = createPlayerDoc({
    id: 'fisher',
    look: defaultStarterLook('homem'),
    farm: { name: 'Pesca', biome: 'rio', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now,
  })
  doc.progress.level = 24
  doc.wallet.reis = 100000
  return doc
}
const stack = (itemId: string) => ({ itemId, quality: 0, qty: 1 })
describe("Ana's fishing supplies", () => {
  it('keeps catalogue levels and exact prices, excluding gold and fruit', () => {
    expect(FISHING_SHOP.map((o) => [o.itemId, o.nivel, o.price])).toEqual([
      [bamboo, 1, 0],
      [bronze, 12, 4000],
      [silver, 24, 30000],
      [worm, 1, 1],
      ['isca-massa', 5, 2],
      ['isca-viva', 10, 3],
      ['isca-boa', 18, 25],
      ['isca-tucunare', 18, 40],
    ])
  })
  it('refuses malformed amounts, closed shops, unknown items and unaffordable orders without mutation', () => {
    const doc = setup()
    const before = cloneDoc(doc)
    for (const n of [-1, 0, 1.5, 11, NaN, Infinity]) expect(buyFishingGear(doc, worm, n, true, 0)).toBe('qty')
    expect(buyFishingGear(doc, bronze, 2, true, 0)).toBe('qty')
    expect(buyFishingGear(doc, bronze, 1, false, 0)).toBe('away')
    for (const id of [bamboo, 'ferramenta-vara-ouro', 'isca-fruta', 'milho'])
      expect(buyFishingGear(doc, id, 1, true, 0)).toBe('invalid')
    expect(doc).toEqual(before)
    doc.wallet.reis = 3999
    expect(buyFishingGear(doc, bronze, 1, true, 0)).toBe('funds')
    expect(doc.inventory).toEqual([stack(bamboo)])
  })
  it('blocks purchases, gifts from Ana and withdrawals during migration overflow, including partial stacks', () => {
    const old = setup()
    old.inventory = [stack(worm)]
    fillBag(old)
    const doc = upgradePlayerDoc({ ...old, v: 28 })
    expect(doc.inventory).toHaveLength(21)
    doc.chest = [stack(worm)]
    const before = cloneDoc(doc)
    expect(buyFishingGear(doc, worm, 1, true, 0)).toBe('full')
    expect(giveFirstCan(doc)).toBe(false)
    expect(takeFromChest(doc, 0)).toBe(0)
    expect(doc).toEqual(before)
    expect(putInChest(doc, 1)).toBe(1)
    expect(takeFromChest(doc, 0)).toBe(1)
    expect(buyFishingGear(doc, bronze, 1, true, 0)).toBe('full')
    expect(putInChest(doc, 1)).toBe(1)
    expect(buyFishingGear(doc, bronze, 1, true, 0)).toBeNull()
    expect(doc.inventory).toHaveLength(20)
  })

  it('delays the first can without claiming it until the complete can fits', () => {
    const doc = setup()
    fillBag(doc)
    expect(giveFirstCan(doc)).toBe(false)
    expect(buyFishingGear(doc, bronze, 1, true, 0)).toBe('full')
    doc.inventory.pop()
    expect(giveFirstCan(doc)).toBe(true)
    expect(giveFirstCan(cloneDoc(doc))).toBe(false)
    expect(countOf(doc.inventory, worm)).toBe(10)
    expect(buyFishingGear(doc, worm, 4, true, 0)).toBeNull()
    expect(countOf(doc.inventory, worm)).toBe(14)
    expect(doc.wallet.reis).toBe(99996)
  })
  it('retains both rods on equip and blocks sale, gifts and storage of the equipped one', () => {
    const doc = setup()
    expect(doc.inventory).toEqual([stack(bamboo)])
    expect(buyFishingGear(doc, bronze, 1, true, 0)).toBeNull()
    expect(buyFishingGear(doc, silver, 1, true, 0)).toBeNull()
    expect(equipFishingGear(doc, silver, now)).toBeNull()
    expect(equippedRodId(cloneDoc(doc))).toBe(silver)
    for (const id of [silver, bamboo]) {
      expect(shipItem(doc, id, 1, 0, now)).toBeTruthy()
      expect(sendGift(doc, stack(id), now)).toBeTruthy()
      expect(sellAtStall(doc, 'lurdinha', [stack(id)], now).refusal).toBeTruthy()
    }
    expect(putInChest(doc, 2)).toBe(0)
    expect(putInChest(doc, 0)).toBe(1)
    expect(equipFishingGear(doc, bamboo, now)).toBe('missing')
    expect(takeFromChest(doc, 0)).toBe(1)
    expect(putInChest(doc, 0)).toBe(1)
    expect(equipFishingGear(doc, bronze, now)).toBe('missing')
    expect(buyFishingGear(doc, bronze, 1, true, 0)).toBe('owned')
    expect(takeFromChest(doc, 0)).toBe(1)
    expect(equipFishingGear(doc, bamboo, now)).toBeNull()
    expect(doc.inventory).toEqual([stack(silver), stack(bamboo), stack(bronze)])
    expect(putInChest(doc, 1)).toBe(0)
    expect(sellItem(doc, silver, 1, 0)).toBe(15000)
    expect(buyFishingGear(doc, silver, 1, true, 0)).toBeNull()
    expect(shipItem(doc, bronze, 1, 0, now)).toBeNull()
    expect(buyFishingGear(doc, bronze, 1, true, 0)).toBe('owned')
    expect(unshipItem(doc, bronze, 1, 0, now)).toBeNull()
    expect(shipItem(doc, bronze, 1, 0, now)).toBeNull()
    expect(collectShipping(doc, now + DAY_MS)).toBe(2000)
    expect(ownsRod(doc, bronze)).toBe(false)
  })
  it('reserves a mailed rod until opened and checks levels even after a gift', () => {
    const sender = setup(),
      recipient = setup()
    recipient.progress.level = 1
    buyFishingGear(sender, bronze, 1, true, 0)
    expect(sendGift(sender, stack(bronze), now)).toBeNull()
    expect(ownsRod(sender, bronze)).toBe(false)
    const gift = { ...stack(bronze), id: 'g', fromId: 'a', fromName: 'Ana', toldAt: null, sentAt: now }
    recipient.gifts.waiting.push(gift)
    expect(ownsRod(recipient, bronze)).toBe(true)
    expect(openGift(recipient, gift.id, now)).toMatchObject({ itemId: bronze })
    expect(equipFishingGear(recipient, bronze, now)).toBe('level')
    addItem(recipient.inventory, 'isca-boa', 1)
    expect(equipFishingGear(recipient, 'isca-boa', now)).toBe('level')
    recipient.gifts.waiting.push(gift)
    expect(openGift(recipient, gift.id, now)).toBe('no-gift')
    expect(countOf(recipient.inventory, bronze)).toBe(1)
  })
  it('charges the board once per batch, reserves rods against direct purchases and keeps a full order through reloads', () => {
    const doc = setup()
    const opening = Date.UTC(2026, 5, 16, 8)
    const bait = 'isca-boa'
    addItem(doc.inventory, bait, 98)
    fillBag(doc)
    expect(buyFishingGear(doc, bait, 2, true, opening - 1, opening - 1)).toBeNull()
    expect(buyFishingGear(doc, bronze, 1, true, opening - 1, opening - 1)).toBeNull()
    expect(buyFishingGear(doc, bronze, 1, true, 0)).toBe('owned')
    expect(equipFishingGear(doc, bronze, opening - 1)).toBe('missing')
    expect(doc.wallet.reis).toBe(95950)
    const saved = cloneDoc(doc)
    deliverParcels(doc, opening - 1)
    expect(doc).toEqual(saved)
    expect(deliverParcels(doc, opening)).toBe(1)
    const { id } = doc.mailbox.find((m) => m.attachments)!
    expect(countOf(doc.inventory, bait)).toBe(98)
    expect(claimOrder(doc, id, opening)).toBe('bag-full')
    expect(readLetter(doc, id, opening)).toBe(true)
    expect(buyFishingGear(doc, bait, 2, true, opening, opening)).toBe('ordered')
    expect(buyFishingGear(doc, bronze, 1, true, opening, opening)).toBe('ordered')
    expect(buyFishingGear(doc, bronze, 1, true, 0)).toBe('owned')
    doc.inventory.pop()
    const oneFree = cloneDoc(doc)
    expect(claimOrder(doc, id, opening + DAY_MS)).toBe('bag-full')
    expect(doc).toEqual(oneFree)
    expect(claimOrder(doc, id, opening + DAY_MS, bait)).toBeNull()
    expect(claimOrder(doc, id, opening + DAY_MS, bait)).toBe('no-letter')
    const loaded = upgradePlayerDoc(JSON.parse(JSON.stringify(doc)))
    expect(ownsRod(loaded, bronze)).toBe(true)
    expect(claimOrder(loaded, id, opening + DAY_MS, bronze)).toBe('bag-full')
    loaded.inventory.splice(2, 1)
    expect(claimOrder(loaded, id, opening + 2 * DAY_MS)).toMatchObject({
      attachments: [
        { itemId: bait, claimedAt: opening + DAY_MS },
        { itemId: bronze, claimedAt: opening + 2 * DAY_MS },
      ],
    })
    expect(claimOrder(loaded, id, opening + 2 * DAY_MS)).toBe('no-letter')
    expect(countOf(loaded.inventory, bronze)).toBe(1)
    expect(countOf(loaded.inventory, bait)).toBe(100)
    expect(loaded.wallet.reis).toBe(95950)
    expect(loaded.fishing.orders).toHaveLength(0)
  })

  it('packs all seven offers in one envelope, releases only claimed lines and retains a complete receipt', () => {
    const doc = setup()
    const offers = FISHING_SHOP.filter((offer) => offer.price > 0)
    expect(offers).toHaveLength(7)
    for (const offer of offers)
      expect(buyFishingGear(doc, offer.itemId, offer.kind === 'bait' ? 3 : 1, true, now, now)).toBeNull()
    const later = now + DAY_MS
    expect(deliverParcels(doc, later)).toBe(1)
    expect(deliverParcels(doc, later)).toBe(0)
    const letter = doc.mailbox.find((m) => m.attachments)!
    expect(letter.attachments).toHaveLength(7)
    expect(claimOrder(doc, letter.id, later, worm)).toBeNull()
    expect(claimOrder(doc, letter.id, later, worm)).toBe('no-letter')
    expect(buyFishingGear(doc, worm, 2, true, later, later)).toBeNull()
    expect(buyFishingGear(doc, bronze, 1, true, later, later)).toBe('ordered')
    const loaded = upgradePlayerDoc(cloneDoc(doc))
    expect(ownsRod(loaded, bronze)).toBe(true)
    expect(deliverParcels(loaded, later + DAY_MS)).toBe(1)
    const receipt = claimOrder(loaded, letter.id, later + DAY_MS)
    expect(receipt).toMatchObject({
      id: letter.id,
      attachments: offers.map((o) => ({
        itemId: o.itemId,
        qty: o.kind === 'bait' ? 3 : 1,
        claimedAt: o.itemId === worm ? later : later + DAY_MS,
      })),
    })
    expect(loaded.mailbox.filter((m) => m.attachments)).toHaveLength(1)
    expect(loaded.mailbox.at(-1)!.id).not.toBe(letter.id)
    expect(claimOrder(loaded, letter.id, later + DAY_MS)).toBe('no-letter')
    for (const o of offers) expect(countOf(loaded.inventory, o.itemId)).toBe(o.kind === 'bait' ? 3 : 1)
  })

  it('applies all shop checks at the board, keeping daytime bait purchases independent', () => {
    const doc = setup()
    doc.progress.level = 12
    doc.wallet.reis = 5
    const before = cloneDoc(doc)
    expect(buyFishingGear(doc, worm, 1, false, now, now)).toBe('away')
    expect(buyFishingGear(doc, 'isca-boa', 1, true, now, now)).toBe('level')
    expect(buyFishingGear(doc, bamboo, 1, true, now, now)).toBe('invalid')
    expect(buyFishingGear(doc, bronze, 2, true, now, now)).toBe('qty')
    expect(buyFishingGear(doc, worm, 11, true, now, now)).toBe('qty')
    expect(buyFishingGear(doc, worm, 6, true, now, now)).toBe('funds')
    expect(doc).toEqual(before)
    expect(buyFishingGear(doc, worm, 2, true, now, now)).toBeNull()
    expect(buyFishingGear(doc, worm, 3, true, 0)).toBeNull()
    expect(countOf(doc.inventory, worm)).toBe(3)
    deliverParcels(doc, now + DAY_MS)
    expect(countOf(doc.inventory, worm)).toBe(3)
    expect(claimOrder(doc, doc.mailbox.at(-1)!.id, now + DAY_MS)).toMatchObject({
      attachments: [{ itemId: worm, qty: 2 }],
    })
    expect(countOf(doc.inventory, worm)).toBe(5)
    expect(doc.wallet.reis).toBe(0)
  })

  it('accepts only an equipment id at the farm command boundary', () => {
    const type = FARM_COMMAND.equipFishingGear
    expect(parsePlayerCommand({ type, itemId: bronze, tier: 3 })).toEqual({ type, itemId: bronze })
    expect(parsePlayerCommand({ type, itemId: {} })).toBeNull()
  })
})
