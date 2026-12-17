import { FORGE_TOOLS, FORGE_UPGRADES, WATERING_CAN_CHARGES, type ForgeTier, type ForgeTool } from '../constants/tools'
import { countOf, removeItem } from '../inventory/inventory'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { brazilMinuteOfDay, isVillageOpen } from './npcRoutine'

/** Why Dona Cida says no to an upgrade (#170). */
export const FORGE_REFUSAL = {
  /** Night, or she is away from her anvil (#171 takes night orders). */
  closed: 'forja-fechada',
  /** The tool is already gold. */
  maxed: 'no-maximo',
  /** The tier's Nível is not reached yet. */
  level: 'nivel',
  notEnoughReis: 'faltam-reis',
  notEnoughBars: 'faltam-barras',
} as const
export type ForgeRefusal = (typeof FORGE_REFUSAL)[keyof typeof FORGE_REFUSAL]

export function isForgeTool(value: unknown): value is ForgeTool {
  return typeof value === 'string' && (FORGE_TOOLS as readonly string[]).includes(value)
}

/** Whether the forge works by the Brasília clock (05:00 to 19:00, the village's day). */
export function isForgeOpenAt(now: EpochMs): boolean {
  return isVillageOpen(brazilMinuteOfDay(now))
}

/** The tool's next tier at the forge, or undefined when it is already gold. */
export function nextForgeTier(doc: PlayerDoc, tool: ForgeTool): ForgeTier | undefined {
  return FORGE_UPGRADES[tool][doc.tools.tiers[tool] ?? 0]
}

/** What the player still lacks for the tool's next tier (0 when they have enough). */
export function forgeShortfall(doc: PlayerDoc, tool: ForgeTool): { reis: number; bars: number } {
  const tier = nextForgeTier(doc, tool)
  if (!tier) return { reis: 0, bars: 0 }
  return {
    reis: Math.max(0, tier.reis - doc.wallet.reis),
    bars: Math.max(0, tier.bars.qty - countOf(doc.inventory, tier.bars.itemId)),
  }
}

/** Why the tool cannot go up a tier now, or null. `atPost`: Dona Cida stands at her anvil near the player. */
export function checkForgeUpgrade(doc: PlayerDoc, tool: ForgeTool, now: EpochMs, atPost: boolean): ForgeRefusal | null {
  if (!atPost || !isForgeOpenAt(now)) return FORGE_REFUSAL.closed
  const tier = nextForgeTier(doc, tool)
  if (!tier) return FORGE_REFUSAL.maxed
  if (doc.progress.level < tier.level) return FORGE_REFUSAL.level
  const short = forgeShortfall(doc, tool)
  if (short.reis > 0) return FORGE_REFUSAL.notEnoughReis
  if (short.bars > 0) return FORGE_REFUSAL.notEnoughBars
  return null
}

/**
 * Takes the tool up one tier at Dona Cida's forge: pays the réis and the bars, and a new can comes full. Returns the
 * refusal and changes nothing when it cannot.
 */
export function upgradeTool(doc: PlayerDoc, tool: ForgeTool, now: EpochMs, atPost: boolean): ForgeRefusal | null {
  const refusal = checkForgeUpgrade(doc, tool, now, atPost)
  if (refusal) return refusal
  const tier = nextForgeTier(doc, tool)!
  doc.wallet.reis -= tier.reis
  removeItem(doc.inventory, tier.bars.itemId, tier.bars.qty)
  doc.tools.tiers[tool] = (doc.tools.tiers[tool] ?? 0) + 1
  if (tool === 'regador') doc.tools.canCharges = WATERING_CAN_CHARGES[doc.tools.tiers.regador] ?? doc.tools.canCharges
  return null
}
