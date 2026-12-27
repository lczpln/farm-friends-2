import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { FORGE_UPGRADES, type ForgeTool, WATERING_CAN_CHARGES } from '../constants/tools'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { PICKAXE_TIER_LEVEL } from '../mine/constants'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { claimOrder, deliverParcels } from '../mail/parcels'
import { cloneDoc } from '../player/PlayerDoc'
import { fillBag } from '../inventory/testBag'
import { FORGE_REFUSAL, forgeShortfall, orderTool, upgradeTool } from './forge'

/** Epoch ms for a Brasília hour on 2026-12-12 (UTC-3). */
const brazilAt = (hour: number) => Date.UTC(2026, 11, 12, hour + 3)
const DAY = brazilAt(10)

function doc(level: number, reis: number) {
  const d = createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'mata', world: { x: 0, y: 0 } },
    spawn: { mapId: 'village', x: 10, y: 10 },
    now: DAY,
  })
  d.progress.level = level
  d.wallet.reis = reis
  return d
}

/** The Nível of each tier the forge sells, bronze, prata, ouro (#407), diamante (Lucas 2026-12-27). */
const TIER_LEVELS: readonly [ForgeTool, readonly number[]][] = [
  ['regador', [6, 16, 35, 45]],
  ['enxada', [8, 19, 37, 47]],
  ['picareta', [10, 22, 41, 50]],
  ['machado', [11, 25, 43, 52]],
]

describe("Dona Cida's forge (#170)", () => {
  describe.each(TIER_LEVELS)('sells the %s', (tool, levels) => {
    it.each(levels.map((level, tier) => [tier, level] as const))(
      'tier %i from Nível %i, refusing one Nível below',
      (tier, level) => {
        const step = FORGE_UPGRADES[tool][tier]
        if (!step) throw new Error(`no tier ${tier} for ${tool}`)
        const d = doc(level - 1, step.reis)
        d.tools.tiers[tool] = tier
        addItem(d.inventory, step.material.itemId, step.material.qty)
        expect(upgradeTool(d, tool, DAY, true)).toBe(FORGE_REFUSAL.level)
        d.progress.level = level
        expect(upgradeTool(d, tool, DAY, true)).toBeNull()
        expect(d.tools.tiers[tool]).toBe(tier + 1)
      },
    )
  })

  it('opens the mine pickaxes at the forge levels: prata at Nível 22 (#182, #407)', () => {
    expect(PICKAXE_TIER_LEVEL[1]).toBe(FORGE_UPGRADES.picareta[0]?.level)
    expect(PICKAXE_TIER_LEVEL[2]).toBe(FORGE_UPGRADES.picareta[1]?.level)
    expect(PICKAXE_TIER_LEVEL[2]).toBe(22)
  })

  it('takes the can to bronze at Nível 6 for 1,000 réis and 3 copper bars, and the new can comes full', () => {
    const d = doc(6, 1_200)
    addItem(d.inventory, 'barra-cobre', 4)
    d.tools.canCharges = 2
    expect(upgradeTool(d, 'regador', DAY, true)).toBeNull()
    expect(d.tools.tiers.regador).toBe(1)
    expect(d.wallet.reis).toBe(200)
    expect(countOf(d.inventory, 'barra-cobre')).toBe(1)
    expect(d.tools.canCharges).toBe(WATERING_CAN_CHARGES[1])
  })

  it('climbs bronze, prata, ouro with their own bars and diamante with 5 gems, then says it is at the top', () => {
    const d = doc(52, 1_000_000)
    addItem(d.inventory, 'barra-cobre', 3)
    addItem(d.inventory, 'barra-prata', 6)
    addItem(d.inventory, 'barra-ouro', 10)
    addItem(d.inventory, 'gema-diamante', 5)
    for (let tier = 1; tier <= 4; tier++) expect(upgradeTool(d, 'machado', DAY, true)).toBeNull()
    expect(d.tools.tiers.machado).toBe(4)
    expect(countOf(d.inventory, 'gema-diamante')).toBe(0)
    const paid = FORGE_UPGRADES.machado.reduce((sum, step) => sum + step.reis, 0)
    expect(d.wallet.reis).toBe(1_000_000 - paid)
    expect(upgradeTool(d, 'machado', DAY, true)).toBe(FORGE_REFUSAL.maxed)
  })

  it('refuses at night or away from her anvil, below the Nível, short of réis or of bars, changing nothing', () => {
    const d = doc(9, 2_000)
    addItem(d.inventory, 'barra-cobre', 3)
    expect(upgradeTool(d, 'enxada', brazilAt(20), true)).toBe(FORGE_REFUSAL.closed)
    expect(upgradeTool(d, 'enxada', DAY, false)).toBe(FORGE_REFUSAL.closed)
    expect(upgradeTool(d, 'picareta', DAY, true)).toBe(FORGE_REFUSAL.level)
    d.wallet.reis = 1_400
    expect(upgradeTool(d, 'enxada', DAY, true)).toBe(FORGE_REFUSAL.notEnoughReis)
    expect(forgeShortfall(d, 'enxada')).toEqual({ reis: 100, material: 0 })
    d.wallet.reis = 1_500
    removeItem(d.inventory, 'barra-cobre', 1)
    expect(upgradeTool(d, 'enxada', DAY, true)).toBe(FORGE_REFUSAL.notEnoughMaterial)
    expect(d.tools.tiers.enxada).toBe(0)
    expect(d.wallet.reis).toBe(1_500)
  })

  it('orders on the board at any hour, one per tool, paid now, and hands the tool over after midnight (#171)', () => {
    const d = doc(6, 1_000)
    addItem(d.inventory, 'barra-cobre', 3)
    d.tools.canCharges = 1
    const night = brazilAt(22)
    expect(orderTool(d, 'regador', night, false)).toBe(FORGE_REFUSAL.farFromBoard)
    expect(orderTool(d, 'regador', night, true)).toBeNull()
    expect(d.wallet.reis).toBe(0)
    expect(countOf(d.inventory, 'barra-cobre')).toBe(0)
    expect(d.tools.tiers.regador).toBe(0)
    expect(orderTool(d, 'regador', night, true)).toBe(FORGE_REFUSAL.ordered)
    expect(upgradeTool(d, 'regador', DAY, true)).toBe(FORGE_REFUSAL.ordered)
    // Midnight brings nothing: the mail comes when the village opens.
    expect(deliverParcels(d, brazilAt(24 + 4))).toBe(0)
    const morning = brazilAt(24 + 5)
    expect(deliverParcels(d, morning)).toBe(1)
    expect(d.forge.orders).toEqual([])
    const [letter] = d.mailbox
    expect(letter).toMatchObject({ from: 'cida', attachments: [{ itemId: 'regador', qty: 1, tier: 1 }] })
    // The old can works until the new one is taken, and the next tier waits for it.
    expect(d.tools.tiers.regador).toBe(0)
    expect(orderTool(d, 'regador', morning, true)).toBe(FORGE_REFUSAL.ordered)
    // A tool takes no slot of the Bolsa.
    fillBag(d)
    const bag = cloneDoc(d).inventory
    expect(claimOrder(d, letter!.id, morning)).toMatchObject({ claimedAt: morning })
    expect(d.inventory).toEqual(bag)
    expect(d.tools.tiers.regador).toBe(1)
    expect(d.tools.canCharges).toBe(WATERING_CAN_CHARGES[1])
    expect(d.mailbox).toEqual([])
    expect(orderTool(d, 'regador', morning, true)).not.toBe(FORGE_REFUSAL.ordered)
  })
})
