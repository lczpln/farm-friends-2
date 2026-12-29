import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { RARE_ID } from '../constants/rares'
import { addItem, countOf } from '../inventory/inventory'
import { claimOrder, deliverParcels } from '../mail/parcels'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { cloneDoc } from '../player/PlayerDoc'
import { FORGE_REFUSAL } from './forge'
import { forgeCraftOf, orderCraft } from './forgeCraft'

/** Epoch ms for a Brasília hour on 2026-12-12 (UTC-3); hours past 24 run into the next days. */
const brazilAt = (hour: number) => Date.UTC(2026, 11, 12, hour + 3)
const DAY = brazilAt(10)
const AT_ANVIL = { kind: 'anvil', atPost: true } as const
const AT_BOARD = { kind: 'board', atBoard: true } as const
const LANTERN = forgeCraftOf(RARE_ID.lantern)!

/** Somebody with everything `times` lanterns ask for, and nothing over. */
function smith(times = 1) {
  const doc = createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'mata', world: { x: 0, y: 0 } },
    spawn: { mapId: 'vila', x: 10, y: 10 },
    now: DAY,
  })
  doc.progress.level = LANTERN.level
  doc.wallet.reis = LANTERN.reis * times
  for (const { itemId, qty } of LANTERN.materials) addItem(doc.inventory, itemId, qty * times)
  return doc
}

describe('what Dona Cida makes besides tools', () => {
  it('is paid at once and comes in the mailbox at 05:00, ordered at the anvil by day or on the board by night', () => {
    const doc = smith(2)
    expect(orderCraft(doc, LANTERN, DAY, AT_ANVIL)).toBeNull()
    expect(orderCraft(doc, LANTERN, brazilAt(22), AT_BOARD)).toBeNull()
    expect(doc.wallet.reis).toBe(0)
    expect(LANTERN.materials.map(({ itemId }) => countOf(doc.inventory, itemId))).toEqual([0, 0])
    expect(deliverParcels(doc, brazilAt(24 + 4))).toBe(0)

    const morning = brazilAt(24 + 5)
    expect(deliverParcels(doc, morning)).toBe(1)
    expect(doc.forge.crafts).toEqual([])
    const [letter] = doc.mailbox
    expect(letter).toMatchObject({
      from: 'cida',
      attachments: [{ itemId: RARE_ID.lantern }, { itemId: RARE_ID.lantern }],
    })
    claimOrder(doc, letter!.id, morning)
    expect(countOf(doc.inventory, RARE_ID.lantern)).toBe(2)
  })

  it('counts the ones on order, in the mailbox and on the gate: never a third', () => {
    const doc = smith(3)
    orderCraft(doc, LANTERN, DAY, AT_ANVIL)
    deliverParcels(doc, brazilAt(24 + 5))
    doc.layout.placed.push({ id: 9000, frame: RARE_ID.lantern, map: 'farm', position: { x: 1, y: 1 } })
    expect(orderCraft(doc, LANTERN, DAY, AT_ANVIL)).toBe(FORGE_REFUSAL.maxed)
    doc.layout.placed = []
    expect(orderCraft(doc, LANTERN, DAY, AT_ANVIL)).toBeNull()
    expect(orderCraft(doc, LANTERN, DAY, AT_ANVIL)).toBe(FORGE_REFUSAL.maxed)
  })

  it.each([
    ['at night by the anvil', FORGE_REFUSAL.closed, () => {}, brazilAt(22)],
    ['below its Nível', FORGE_REFUSAL.level, (doc: ReturnType<typeof smith>) => doc.progress.level--, DAY],
    ['short of réis', FORGE_REFUSAL.notEnoughReis, (doc: ReturnType<typeof smith>) => doc.wallet.reis--, DAY],
    [
      'short of one gem',
      FORGE_REFUSAL.notEnoughMaterial,
      (doc: ReturnType<typeof smith>) =>
        doc.inventory.find((stack) => stack.itemId === LANTERN.materials[0]!.itemId)!.qty--,
      DAY,
    ],
  ])('takes nothing %s', (_case, refusal, change, now) => {
    const doc = smith()
    change(doc)
    const before = cloneDoc(doc)
    expect(orderCraft(doc, LANTERN, now, AT_ANVIL)).toBe(refusal)
    expect(doc).toEqual(before)
  })
})
