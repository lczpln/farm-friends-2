import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { FORGE_UPGRADES, WATERING_CAN_CHARGES } from '../constants/tools'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { FORGE_REFUSAL, forgeShortfall, upgradeTool } from './forge'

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

describe("Dona Cida's forge (#170)", () => {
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

  it('climbs bronze, prata, ouro with their own bars, then says it is at the top', () => {
    const d = doc(30, 1_000_000)
    addItem(d.inventory, 'barra-cobre', 3)
    addItem(d.inventory, 'barra-prata', 6)
    addItem(d.inventory, 'barra-ouro', 10)
    for (let tier = 1; tier <= 3; tier++) expect(upgradeTool(d, 'machado', DAY, true)).toBeNull()
    expect(d.tools.tiers.machado).toBe(3)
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
    expect(forgeShortfall(d, 'enxada')).toEqual({ reis: 100, bars: 0 })
    d.wallet.reis = 1_500
    removeItem(d.inventory, 'barra-cobre', 1)
    expect(upgradeTool(d, 'enxada', DAY, true)).toBe(FORGE_REFUSAL.notEnoughBars)
    expect(d.tools.tiers.enxada).toBe(0)
    expect(d.wallet.reis).toBe(1_500)
  })
})
