import type { ForgeTool } from '../constants/tools'

/** Tool tiers by number (Lucas 2026-12-11: everyone starts with iron; then copper, named as its ore and bar, Lucas 2026-12-26). */
export const TIER_NAMES: readonly string[] = ['ferro', 'cobre', 'prata', 'ouro', 'diamante']

/** The forge's tools by name (pt-BR). */
export const FORGE_TOOL_NAMES: Readonly<Record<ForgeTool, string>> = {
  regador: 'Regador',
  enxada: 'Enxada',
  picareta: 'Picareta',
  machado: 'Machado',
}

/** "Regador de cobre": the tool at a tier. */
export function forgedToolName(tool: ForgeTool, tier: number): string {
  return `${FORGE_TOOL_NAMES[tool]} de ${TIER_NAMES[tier] ?? TIER_NAMES.at(-1)}`
}
