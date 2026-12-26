import { tileToWorld, vec2, worldToTile, type Facing, type Vec2 } from '@ff2/shared'
import { AXE_TOE_PX, CHOP_FACINGS, type AxeBite } from '../constants/wilds'
import type { TrunkSides } from '../world/trunkSides'

/** A place to strike a piece from, and the way the farmer faces there. */
export interface Stand {
  at: Vec2
  facing: Facing
}

/** Where the edge of the axe is as it bites, facing that way: px on screen from the farmer's foot. */
export type EdgeOf = (facing: Facing) => Vec2 | undefined

/** One tile on the ground toward each screen direction. */
const AHEAD: Readonly<Record<Facing, Vec2>> = {
  down: aheadOf(1, 1),
  'down-left': aheadOf(0, 1),
  left: aheadOf(-1, 1),
  'up-left': aheadOf(-1, 0),
  up: aheadOf(-1, -1),
  'up-right': aheadOf(0, -1),
  right: aheadOf(1, -1),
  'down-right': aheadOf(1, 0),
}
/** How far a circle on the ground of one tile's radius shows to each side (px). */
const TILE_RADIUS_ON_SCREEN_PX = acrossScreen(AHEAD.right)

function aheadOf(du: number, dv: number): Vec2 {
  const length = Math.hypot(du, dv)
  return vec2(du / length, dv / length)
}

/** How far across the screen one step along the ground goes (px). */
function acrossScreen(step: Vec2): number {
  return Math.abs(tileToWorld(step.x, step.y, vec2()).x)
}

/**
 * How far a tile ahead goes toward the bark (px). Seen from the front the axe meets it on the near side. From behind
 * (he faces down) the trunk is drawn over the axe, so he is kept off its outline on screen, or all of the head is lost.
 */
function towardBark(facing: Facing): number {
  return facing.startsWith('down') ? acrossScreen(AHEAD[facing]) : TILE_RADIUS_ON_SCREEN_PX
}

/**
 * Where the farmer stands round a trunk for the axe's head to end in its bark (Lucas 2026-12-25: from some sides the axe
 * went through the tree). The stroke comes round from the side and ends beside the line the farmer looks along, not on
 * it, so each place is worked back from where the drawn axe is as it bites. `foot` is the trunk's (tiles), `sides` how
 * far it reaches left and right of it.
 */
export function trunkStands(foot: Vec2, sides: TrunkSides, bite: AxeBite, edgeOf: EdgeOf): Stand[] {
  const radius = (sides.right - sides.left) / 2
  const reachPx = radius + AXE_TOE_PX - bite.deepPx
  const middle = worldToTile((sides.right + sides.left) / 2, 0, vec2())
  return CHOP_FACINGS.flatMap((facing) => {
    const edge = edgeOf(facing)
    if (!edge) return []
    const ahead = AHEAD[facing]
    const reach = reachPx / towardBark(facing)
    const edgeOnGround = worldToTile(edge.x, edge.y + bite.heightPx, vec2())
    const at = vec2(
      foot.x + middle.x - ahead.x * reach - edgeOnGround.x,
      foot.y + middle.y - ahead.y * reach - edgeOnGround.y,
    )
    return [{ at, facing }]
  })
}
