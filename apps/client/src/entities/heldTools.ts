import type { CharacterLook, ToolId, WearChoice } from '@ff2/shared'
import { HELD_TOOL_TIER_VARIANT, HELD_TOOL_WEAR } from '../constants/character'

/**
 * The look with every held tool at the player's tier added to what they wear (#420). Only the work cycles draw them,
 * so idle and walking look the same; a tier past the last known keeps the last metal.
 */
export function withHeldTools(look: CharacterLook, tiers: Readonly<Partial<Record<ToolId, number>>>): CharacterLook {
  const held = (Object.keys(HELD_TOOL_WEAR) as ToolId[]).map((tool) => heldTool(tool, tiers[tool] ?? 0))
  return { ...look, wearing: [...look.wearing, ...held] }
}

/** The look with one held tool only: every tool is one more sheet to load, and others are seen working with few. */
export function withHeldTool(look: CharacterLook, tool: ToolId, tier: number): CharacterLook {
  return { ...look, wearing: [...look.wearing, heldTool(tool, tier)] }
}

function heldTool(tool: ToolId, tier: number): WearChoice {
  const variant = HELD_TOOL_TIER_VARIANT[Math.min(tier, HELD_TOOL_TIER_VARIANT.length - 1)]
  const item = HELD_TOOL_WEAR[tool]!
  return variant ? { item, variant } : { item }
}

/** A key that changes only when a held tool's metal does: the farmer is re-dressed only then. */
export function heldToolsKey(tiers: Readonly<Partial<Record<ToolId, number>>>): string {
  return (Object.keys(HELD_TOOL_WEAR) as ToolId[]).map((tool) => tiers[tool] ?? 0).join(',')
}
