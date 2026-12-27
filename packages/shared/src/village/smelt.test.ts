import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { addItem, countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { FORGE_UPGRADES } from '../constants/tools'
import { FARM_REFUSAL } from '../farming/plots'
import { claimOrder, deliverParcels } from '../mail/parcels'
import { FORGE_REFUSAL, orderTool } from './forge'
import { BAR_OF_ORE, barsAffordable, SMELT_REFUSAL, smeltOre, smeltPrice, smeltsWaiting } from './smelt'

/** Epoch ms for a Brasília hour on 2026-12-12 (UTC-3); hours past 24 run into the next days. */
const brazilAt = (hour: number) => Date.UTC(2026, 11, 12, hour + 3)
const DAY = brazilAt(10)
/** Forging already costs réis: the bars' fee stays a small part of it. */
const MAX_FEE_SHARE = 0.1
const AT_ANVIL = { kind: 'anvil', atPost: true } as const
const AT_BOARD = { kind: 'board', atBoard: true } as const

function doc() {
  const d = createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'mata', world: { x: 0, y: 0 } },
    spawn: { mapId: 'village', x: 10, y: 10 },
    now: DAY,
  })
  d.wallet.reis = 10_000
  return d
}

describe("smelting at Dona Cida's forge (#173)", () => {
  it('takes 2 ores of one metal per bar at once and leaves the odd one in the Bolsa', () => {
    const d = doc()
    addItem(d.inventory, 'minerio-cobre', 7)
    expect(smeltOre(d, 'minerio-cobre', 3, DAY, AT_ANVIL)).toBeNull()
    expect(countOf(d.inventory, 'minerio-cobre')).toBe(1)
    expect(countOf(d.inventory, 'barra-cobre')).toBe(0)
    expect(smeltsWaiting(d)).toEqual([{ itemId: 'barra-cobre', quality: 0, qty: 3 }])
    expect(smeltOre(d, 'minerio-cobre', 1, DAY, AT_ANVIL)).toBe(SMELT_REFUSAL.notEnoughOre)
  })

  it("charges Dona Cida's fee per bar as the ore is left, and takes nothing when the réis run short", () => {
    const d = doc()
    addItem(d.inventory, 'minerio-prata', 6)
    d.wallet.reis = smeltPrice('minerio-prata', 2) + 1
    expect(barsAffordable(d, 'minerio-prata')).toBe(2)
    expect(smeltOre(d, 'minerio-prata', 3, DAY, AT_ANVIL)).toBe(FORGE_REFUSAL.notEnoughReis)
    expect(countOf(d.inventory, 'minerio-prata')).toBe(6)
    expect(smeltOre(d, 'minerio-prata', 2, brazilAt(23), AT_BOARD)).toBeNull()
    expect(d.wallet.reis).toBe(1)
    // The bars come without another charge.
    deliverParcels(d, brazilAt(24 + 5))
    expect(claimOrder(d, d.mailbox[0]!.id, brazilAt(24 + 5))).not.toBeNull()
    expect(d.wallet.reis).toBe(1)
  })

  it('keeps each fee small beside the tool its bars forge', () => {
    for (const tiers of Object.values(FORGE_UPGRADES)) {
      for (const { reis, material } of tiers) {
        const ore = Object.keys(BAR_OF_ORE).find((id) => BAR_OF_ORE[id] === material.itemId)
        // The diamond tools take gems as they come from the mine.
        if (!ore) continue
        expect(smeltPrice(ore, material.qty) / reis).toBeLessThanOrEqual(MAX_FEE_SHARE)
      }
    }
  })

  it('accepts part of the available batch and refuses fractional and stale quantities', () => {
    const d = doc()
    addItem(d.inventory, 'minerio-cobre', 7)
    expect(smeltOre(d, 'minerio-cobre', 2, DAY, AT_ANVIL)).toBeNull()
    for (const n of [1.5, 2, NaN])
      expect(smeltOre(d, 'minerio-cobre', n, DAY, AT_ANVIL)).toBe(SMELT_REFUSAL.notEnoughOre)
    expect(countOf(d.inventory, 'minerio-cobre')).toBe(3)
    expect(smeltsWaiting(d)).toEqual([{ itemId: 'barra-cobre', quality: 0, qty: 2 }])
  })

  it('smelts each metal into its own bar', () => {
    const d = doc()
    addItem(d.inventory, 'minerio-prata', 2)
    addItem(d.inventory, 'minerio-ouro', 4)
    expect(smeltOre(d, 'minerio-prata', 1, DAY, AT_ANVIL)).toBeNull()
    expect(smeltOre(d, 'minerio-ouro', 2, DAY, AT_ANVIL)).toBeNull()
    expect(smeltsWaiting(d)).toEqual([
      { itemId: 'barra-prata', quality: 0, qty: 1 },
      { itemId: 'barra-ouro', quality: 0, qty: 2 },
    ])
  })

  it('refuses what is not ore, zero bars, and the anvil at night or away from Dona Cida', () => {
    const d = doc()
    addItem(d.inventory, 'pedra', 10)
    addItem(d.inventory, 'minerio-cobre', 4)
    expect(smeltOre(d, 'pedra', 1, DAY, AT_ANVIL)).toBe(SMELT_REFUSAL.notOre)
    expect(smeltOre(d, 'minerio-cobre', 0, DAY, AT_ANVIL)).toBe(SMELT_REFUSAL.notEnoughOre)
    expect(smeltOre(d, 'minerio-cobre', 1, brazilAt(21), AT_ANVIL)).toBe(FORGE_REFUSAL.closed)
    expect(smeltOre(d, 'minerio-cobre', 1, DAY, { kind: 'anvil', atPost: false })).toBe(FORGE_REFUSAL.closed)
    expect(countOf(d.inventory, 'minerio-cobre')).toBe(4)
  })

  it('takes ore on the board at night, only standing by it', () => {
    const d = doc()
    addItem(d.inventory, 'minerio-cobre', 2)
    expect(smeltOre(d, 'minerio-cobre', 1, brazilAt(23), { kind: 'board', atBoard: false })).toBe(
      FORGE_REFUSAL.farFromBoard,
    )
    expect(smeltOre(d, 'minerio-cobre', 1, brazilAt(23), AT_BOARD)).toBeNull()
  })

  it('brings the bars in the mailbox at the next 05:00 Brasília, where they wait for room in the Bolsa (#410)', () => {
    const d = doc()
    addItem(d.inventory, 'minerio-cobre', 6)
    smeltOre(d, 'minerio-cobre', 3, DAY, AT_ANVIL)
    fillBag(d)
    expect(deliverParcels(d, brazilAt(18))).toBe(0)
    expect(deliverParcels(d, brazilAt(24 + 4))).toBe(0)
    const morning = brazilAt(24 + 5)
    expect(deliverParcels(d, morning)).toBe(1)
    expect(smeltsWaiting(d)).toEqual([])
    const [letter] = d.mailbox
    expect(letter).toMatchObject({ from: 'cida', attachments: [{ itemId: 'barra-cobre', qty: 3 }] })
    expect(claimOrder(d, letter!.id, morning)).toBe(FARM_REFUSAL.bagFull)
    d.inventory.pop()
    expect(claimOrder(d, letter!.id, morning)).toMatchObject({ claimedAt: morning })
    expect(countOf(d.inventory, 'barra-cobre')).toBe(3)
  })

  it('a night order before 05:00 comes that same morning, in one envelope with the tool ordered with it', () => {
    const d = doc()
    d.progress.level = 6
    addItem(d.inventory, 'minerio-cobre', 2)
    addItem(d.inventory, 'barra-cobre', 3)
    const night = brazilAt(24 + 2)
    expect(smeltOre(d, 'minerio-cobre', 1, night, AT_BOARD)).toBeNull()
    expect(orderTool(d, 'regador', night, true)).toBeNull()
    expect(deliverParcels(d, brazilAt(24 + 5))).toBe(1)
    expect(d.mailbox[0]!.attachments!.map((parcel) => parcel.itemId)).toEqual(['regador', 'barra-cobre'])
  })
})
