/** The garden, the can, the forge and the work areas, read from the tool and garden rules. */
import {
  AREA_TOOLS,
  BAR_ITEM_NAMES,
  BAR_OF_ORE,
  BAR_SELL_PRICE,
  ORE_ITEM_NAMES,
  SMELT,
  itemInfo,
  smeltPrice,
  FORGE_TOOLS,
  FORGE_UPGRADES,
  GARDEN_START,
  GARDEN_STEPS,
  WATERING_CAN_CHARGES,
  WORK_AREA_ENERGY,
  WORK_AREA_SHAPES,
  type AreaTool,
  type ForgeTool,
  type WorkAreaShape,
} from '@ff2/shared'
import { FIRST_LEVEL } from '../constants'
import { materialIcon, type Material } from './materials'

export interface GardenRow {
  level: number
  cols: number
  rows: number
  plots: number
  /** Price in réis; the first garden is free. */
  price: number
}

export function gardenRows(): GardenRow[] {
  const start: GardenRow = {
    level: FIRST_LEVEL,
    cols: GARDEN_START.cols,
    rows: GARDEN_START.rows,
    plots: GARDEN_START.cols * GARDEN_START.rows,
    price: 0,
  }
  return [start, ...GARDEN_STEPS.map((step) => ({ ...step }))]
}

export interface ForgeStep {
  /** Tier reached: 1 bronze, 2 prata, 3 ouro, 4 diamante. */
  tier: number
  level: number
  reis: number
  /** The bars or gems it is made of. */
  material: Material
}

export interface ForgeRow {
  tool: ForgeTool
  steps: ForgeStep[]
}

export function forgeRows(): ForgeRow[] {
  return FORGE_TOOLS.map((tool) => ({
    tool,
    steps: FORGE_UPGRADES[tool].map((step, index) => ({
      tier: index + 1,
      level: step.level,
      reis: step.reis,
      material: {
        icon: materialIcon(step.material.itemId),
        name: itemInfo(step.material.itemId)?.name ?? step.material.itemId,
        qty: step.material.qty,
      },
    })),
  }))
}

/** Waterings one can holds, by tier (iron first). */
export const canCharges = (): readonly number[] => WATERING_CAN_CHARGES

export interface AreaRow {
  shape: WorkAreaShape
  /** Per tool: the Nível the shape opens at and the energy one tap costs. */
  byTool: Record<AreaTool, { level: number; energy: number }>
}

/** Shape i opens with tier i of the tool: tier 0 is the start (Nível 1), tier t is the forge's step t. */
export function areaRows(): AreaRow[] {
  return WORK_AREA_SHAPES.map((shape, tier) => {
    const byTool = {} as AreaRow['byTool']
    for (const tool of AREA_TOOLS) {
      byTool[tool] = {
        level: tier === 0 ? FIRST_LEVEL : (FORGE_UPGRADES[tool][tier - 1]?.level ?? FIRST_LEVEL),
        energy: WORK_AREA_ENERGY[tool][tier] ?? 0,
      }
    }
    return { shape, byTool }
  })
}

export interface SmeltRow {
  bar: { icon: string; name: string }
  ore: Material
  /** What Dona Cida asks to smelt one bar. */
  fee: number
  /** What Danilo pays for the bar. */
  price: number
}

export const smeltRows = (): SmeltRow[] =>
  Object.entries(BAR_OF_ORE).map(([oreId, barId]) => ({
    bar: { icon: materialIcon(barId), name: BAR_ITEM_NAMES[barId] ?? barId },
    ore: { icon: oreId, name: ORE_ITEM_NAMES[oreId] ?? oreId, qty: SMELT.oresPerBar },
    fee: smeltPrice(oreId, 1),
    price: BAR_SELL_PRICE[barId]!,
  }))
