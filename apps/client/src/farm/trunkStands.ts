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
/** A trunk as wide as a circle of one tile's radius would show on screen, to each side (px). */
const TILE_RADIUS_ON_SCREEN_PX = tileToWorld(AHEAD.right.x, AHEAD.right.y, vec2()).x

function aheadOf(du: number, dv: number): Vec2 {
  const length = Math.hypot(du, dv)
  return vec2(du / length, dv / length)
}

/**
 * Where the farmer stands round a trunk for the axe's head to end in its bark (Lucas 2026-12-25: from some sides the axe
 * went through the tree). The stroke comes round from the side and ends beside the line the farmer looks along, not on
 * it, so each place is worked back from where the drawn axe is as it bites. `foot` is the trunk's (tiles), `sides` how
 * far it reaches left and right of it.
 */
export function trunkStands(foot: Vec2, sides: TrunkSides, bite: AxeBite, edgeOf: EdgeOf): Stand[] {
  const radius = (sides.right - sides.left) / 2
  const reach = (radius + AXE_TOE_PX - bite.deepPx) / TILE_RADIUS_ON_SCREEN_PX
  const middle = worldToTile((sides.right + sides.left) / 2, 0, vec2())
  return CHOP_FACINGS.flatMap((facing) => {
    const edge = edgeOf(facing)
    if (!edge) return []
    const ahead = AHEAD[facing]
    const edgeOnGround = worldToTile(edge.x, edge.y + bite.heightPx, vec2())
    const at = vec2(
      foot.x + middle.x - ahead.x * reach - edgeOnGround.x,
      foot.y + middle.y - ahead.y * reach - edgeOnGround.y,
    )
    return [{ at, facing }]
  })
}
