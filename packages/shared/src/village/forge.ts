import { FORGE_TOOLS, FORGE_UPGRADES, WATERING_CAN_CHARGES, type ForgeTier, type ForgeTool } from '../constants/tools'
import { countOf, removeItem } from '../inventory/inventory'
import type { EpochMs, ForgeOrder, PlayerDoc } from '../player/PlayerDoc'
import { brazilDay } from '../time/brazilTime'
import { brazilMinuteOfDay, isVillageOpen } from './npcRoutine'

/** Why Dona Cida says no to an upgrade (#170). */
export const FORGE_REFUSAL = {
  /** Night, or she is away from her anvil (the board at her door takes night orders, #171). */
  closed: 'forja-fechada',
  /** The tool is already diamond. */
  maxed: 'no-maximo',
  /** The tier's Nível is not reached yet. */
  level: 'nivel',
  notEnoughReis: 'faltam-reis',
  notEnoughMaterial: 'falta-material',
  /** The tool already waits for midnight on an order from the board (#171): one open order per tool. */
  ordered: 'encomendada',
  /** The board at her door takes orders only from someone standing by it (#171). */
  farFromBoard: 'longe-do-quadro',
} as const
export type ForgeRefusal = (typeof FORGE_REFUSAL)[keyof typeof FORGE_REFUSAL]

export function isForgeTool(value: unknown): value is ForgeTool {
  return typeof value === 'string' && (FORGE_TOOLS as readonly string[]).includes(value)
}

/** Whether the forge works by the Brasília clock (05:00 to 19:00, the village's day). */
export function isForgeOpenAt(now: EpochMs): boolean {
  return isVillageOpen(brazilMinuteOfDay(now))
}

/** The tool's next tier at the forge, or undefined when it is already diamond. */
export function nextForgeTier(doc: PlayerDoc, tool: ForgeTool): ForgeTier | undefined {
  return FORGE_UPGRADES[tool][doc.tools.tiers[tool] ?? 0]
}

/** What the player still lacks for the tool's next tier (0 when they have enough). */
export function forgeShortfall(doc: PlayerDoc, tool: ForgeTool): { reis: number; material: number } {
  const tier = nextForgeTier(doc, tool)
  if (!tier) return { reis: 0, material: 0 }
  return {
    reis: Math.max(0, tier.reis - doc.wallet.reis),
    material: Math.max(0, tier.material.qty - countOf(doc.inventory, tier.material.itemId)),
  }
}

/** The tool's order waiting for midnight, if any (#171). */
export function openForgeOrder(doc: PlayerDoc, tool: ForgeTool): ForgeOrder | undefined {
  return doc.forge.orders.find((order) => order.tool === tool)
}

/** What stops paying for the tool's next tier, wherever it is bought: an open order, the top, the Nível, the price. */
function checkNextTier(doc: PlayerDoc, tool: ForgeTool): ForgeRefusal | null {
  if (openForgeOrder(doc, tool)) return FORGE_REFUSAL.ordered
  const tier = nextForgeTier(doc, tool)
  if (!tier) return FORGE_REFUSAL.maxed
  if (doc.progress.level < tier.level) return FORGE_REFUSAL.level
  const short = forgeShortfall(doc, tool)
  if (short.reis > 0) return FORGE_REFUSAL.notEnoughReis
  if (short.material > 0) return FORGE_REFUSAL.notEnoughMaterial
  return null
}

/** Pays the réis and the bars or gems of the tool's next tier (checked before) and returns that tier's number. */
function payNextTier(doc: PlayerDoc, tool: ForgeTool): number {
  const tier = nextForgeTier(doc, tool)!
  doc.wallet.reis -= tier.reis
  removeItem(doc.inventory, tier.material.itemId, tier.material.qty)
  return (doc.tools.tiers[tool] ?? 0) + 1
}

/** Puts the tool at a tier; a new can comes full. */
function setToolTier(doc: PlayerDoc, tool: ForgeTool, tier: number): void {
  doc.tools.tiers[tool] = tier
  if (tool === 'regador') doc.tools.canCharges = WATERING_CAN_CHARGES[tier] ?? doc.tools.canCharges
}

/** Why the tool cannot go up a tier now, or null. `atPost`: Dona Cida stands at her anvil near the player. */
export function checkForgeUpgrade(doc: PlayerDoc, tool: ForgeTool, now: EpochMs, atPost: boolean): ForgeRefusal | null {
  if (!atPost || !isForgeOpenAt(now)) return FORGE_REFUSAL.closed
  return checkNextTier(doc, tool)
}

/**
 * Takes the tool up one tier at Dona Cida's forge: pays the réis and the bars or gems, and a new can comes full. Returns the
 * refusal and changes nothing when it cannot.
 */
export function upgradeTool(doc: PlayerDoc, tool: ForgeTool, now: EpochMs, atPost: boolean): ForgeRefusal | null {
  const refusal = checkForgeUpgrade(doc, tool, now, atPost)
  if (refusal) return refusal
  setToolTier(doc, tool, payNextTier(doc, tool))
  return null
}

/** Why the board at her door cannot take the tool's order now, or null (#171): any hour, standing by the board. */
export function checkForgeOrder(doc: PlayerDoc, tool: ForgeTool, atBoard: boolean): ForgeRefusal | null {
  if (!atBoard) return FORGE_REFUSAL.farFromBoard
  return checkNextTier(doc, tool)
}

/**
 * Orders the tool's next tier on the board at the forge door (#171): pays now, and Danilo brings it at the next
 * Brasília midnight (`deliverForgeOrders`). Returns the refusal and changes nothing when it cannot.
 */
export function orderTool(doc: PlayerDoc, tool: ForgeTool, now: EpochMs, atBoard: boolean): ForgeRefusal | null {
  const refusal = checkForgeOrder(doc, tool, atBoard)
  if (refusal) return refusal
  doc.forge.orders.push({ tool, tier: payNextTier(doc, tool), day: brazilDay(now) })
  return null
}

/** Hands over every order placed before the last Brasília midnight (the farm's tick); returns what came. */
export function deliverForgeOrders(doc: PlayerDoc, now: EpochMs): ForgeOrder[] {
  const today = brazilDay(now)
  const due = doc.forge.orders.filter((order) => order.day < today)
  if (due.length === 0) return []
  doc.forge.orders = doc.forge.orders.filter((order) => order.day >= today)
  for (const order of due) setToolTier(doc, order.tool, Math.max(order.tier, doc.tools.tiers[order.tool] ?? 0))
  doc.forge.delivered.push(...due)
  return due
}

/** Danilo's note on the delivered tools was read. */
export function readForgeNote(doc: PlayerDoc): void {
  doc.forge.delivered = []
}
