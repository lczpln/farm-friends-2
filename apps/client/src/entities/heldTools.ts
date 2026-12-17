import type { CharacterLook, ToolId, WearChoice } from '@ff2/shared'
import { HELD_TOOL_TIER_VARIANT, HELD_TOOL_WEAR } from '../constants/character'

/**
 * The look with every held tool at the player's tier added to what they wear (#420). Only the work cycles draw them,
 * so idle and walking look the same; a tier past the last known keeps the last metal.
 */
export function withHeldTools(look: CharacterLook, tiers: Readonly<Partial<Record<ToolId, number>>>): CharacterLook {
  const held: WearChoice[] = []
  for (const [tool, item] of Object.entries(HELD_TOOL_WEAR) as [ToolId, string][]) {
    const tier = Math.min(tiers[tool] ?? 0, HELD_TOOL_TIER_VARIANT.length - 1)
    const variant = HELD_TOOL_TIER_VARIANT[tier]
    held.push(variant ? { item, variant } : { item })
  }
  return { ...look, wearing: [...look.wearing, ...held] }
}

/** A key that changes only when a held tool's metal does: the farmer is re-dressed only then. */
export function heldToolsKey(tiers: Readonly<Partial<Record<ToolId, number>>>): string {
  return (Object.keys(HELD_TOOL_WEAR) as ToolId[]).map((tool) => tiers[tool] ?? 0).join(',')
}
