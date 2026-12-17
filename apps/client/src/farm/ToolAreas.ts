import { FORGE_UPGRADES, shapesForTier, WORK_AREA_SHAPES, type AreaTool, type WorkAreaShape } from '@ff2/shared'

/** A shape the fan shows: unlocked, or the next one greyed with the Nível of the tier that opens it. */
export interface AreaChoice {
  shape: WorkAreaShape
  /** The Nível of the tier that unlocks it, for the next locked shape; undefined when unlocked. */
  lockedUntil?: number
}

/**
 * The work area picked for the hoe and the can (#401), one per tool, kept while the game runs (nothing is saved in
 * the browser but the sound settings). A pick never goes past what the tool's tier unlocks.
 */
export class ToolAreas {
  private readonly picks: Partial<Record<AreaTool, WorkAreaShape>> = {}

  /** The shape in use for this tool at this tier (one plot until another is picked). */
  current(tool: AreaTool, tier: number): WorkAreaShape {
    const pick = this.picks[tool] ?? 'one'
    return shapesForTier(tier).includes(pick) ? pick : 'one'
  }

  /** Whether the tool has more than one plot to pick from: from bronze, the chip shows its slot. */
  hasChoice(tier: number): boolean {
    return shapesForTier(tier).length > 1
  }

  /** A tap on the slot: the next unlocked shape, then back to one plot. Returns the new shape. */
  cycle(tool: AreaTool, tier: number): WorkAreaShape {
    const shapes = shapesForTier(tier)
    const next = shapes[(shapes.indexOf(this.current(tool, tier)) + 1) % shapes.length]!
    this.picks[tool] = next
    return next
  }

  /** Steps one size up or down (the mouse wheel), stopping at the ends. */
  step(tool: AreaTool, tier: number, by: 1 | -1): WorkAreaShape {
    const shapes = shapesForTier(tier)
    const index = Math.max(0, Math.min(shapes.length - 1, shapes.indexOf(this.current(tool, tier)) + by))
    this.picks[tool] = shapes[index]!
    return this.picks[tool]
  }

  pick(tool: AreaTool, tier: number, shape: WorkAreaShape): boolean {
    if (!shapesForTier(tier).includes(shape)) return false
    this.picks[tool] = shape
    return true
  }

  /** What the fan offers: every unlocked shape, and the next locked one as a tease. */
  choices(tool: AreaTool, tier: number): AreaChoice[] {
    const unlocked: AreaChoice[] = shapesForTier(tier).map((shape) => ({ shape }))
    const next = WORK_AREA_SHAPES[unlocked.length]
    const upgrade = FORGE_UPGRADES[tool][unlocked.length - 1]
    if (next && upgrade) unlocked.push({ shape: next, lockedUntil: upgrade.level })
    return unlocked
  }
}

/** The picks of this game (kept across maps while the page lives). */
export const TOOL_AREAS = new ToolAreas()
