import { CollisionGrid } from '../collision/CollisionGrid'
import { BARN_FRAME } from '../constants/barn'
import { MACHINE_IDS, WORKBENCH_FRAME } from '../constants/machines'
import { FOOTPRINT_HALF_SIZE_TILES } from '../constants/movement'
import { PIECE_REACH_TILES } from '../constants/reach'
import { USE_SIDES } from '../constants/useSides'
import { LIVESTOCK_DOOR_OFFSET } from '../coop/room'
import { VANE_FRAME, YARD_TOUCH_DECORATIONS } from '../decoration/touch'
import { GARDEN_START, gardenSizeFor, type FieldOrigin } from '../farming/garden'
import { gardenGate, gardenSign } from '../farming/gardenFence'
import type { Vec2 } from '../iso/vector'
import type { GameMap } from '../maps/GameMap'
import { MAP_SPAWN } from '../maps/mapIds'
import { reachableCells, reachesNear, reachesUseSide } from '../pathfinding/reachable'
import type { FarmLayout, GardenSize } from '../player/PlayerDoc'
import { gardenOrigin } from './gardenLayout'
import { withLayout } from './layout'
import { blockLaidOutGround, type FarmGroundSource } from './layoutGround'

/**
 * Pieces the walking path from the gate must keep reaching (#257): every farm piece with an action (the client's
 * `ACTIONS_BY_TARGET`, checked by its test; wild things excepted, they come and go) and every door. The mailbox gets
 * its bubble with #289.
 */
export const PATH_TARGETS: readonly string[] = [
  'galinheiro_4',
  'galinheiro_8',
  'galinheiro_12',
  ...Object.values(BARN_FRAME),
  'silo',
  WORKBENCH_FRAME,
  ...MACHINE_IDS,
  'casa-pedra',
  'poco',
  ...YARD_TOUCH_DECORATIONS,
  'caixote',
  'caixote_sementes',
  'caixa-correio',
  'bau',
]

/**
 * Where one stands to use a piece, from its foot (tiles), when that is not the foot itself: the house's door step, on
 * its front left face (read off the casa-pedra picture: the step's foot is about 3 tiles down v from the pivot).
 */
export const USE_POINT_OFFSET: Readonly<Partial<Record<string, Vec2>>> = {
  galinheiro_4: LIVESTOCK_DOOR_OFFSET,
  galinheiro_8: LIVESTOCK_DOOR_OFFSET,
  galinheiro_12: LIVESTOCK_DOOR_OFFSET,
  // All three barns grow towards the back, with the same doorstep.
  'celeiro-animais_4': LIVESTOCK_DOOR_OFFSET,
  'celeiro-animais_8': LIVESTOCK_DOOR_OFFSET,
  'celeiro-animais_12': LIVESTOCK_DOOR_OFFSET,
  'casa-pedra': { x: -0.25, y: 3.4 },
}

/** A farm laid out, and every cell a farmer walking in at the gate reaches on it. */
export interface GateWalks {
  map: GameMap
  layout: FarmLayout
  reached: Uint8Array
}

/** The farm with the layout, `without` one of its pieces when given; undefined on a map with no gate to come in at. */
export function walksFromGate(
  farm: FarmGroundSource,
  map: GameMap,
  layout: FarmLayout,
  without?: number,
): GateWalks | undefined {
  const gate = map.spawns.get(MAP_SPAWN.farmFromVillage)
  if (!gate) return undefined
  const laid = withLayout(map, layout, new CollisionGrid(map.widthTiles, map.heightTiles))
  if (without !== undefined) laid.pieces = laid.pieces.filter((piece) => piece.id !== without)
  blockLaidOutGround(laid.collision, { ...farm, doc: { ...farm.doc, layout } }, laid)
  return { map: laid, layout, reached: reachableCells(laid.collision, gate) }
}

/**
 * Whether a farmer walking in at the gate still reaches every door and thing to use. What `previous` shut in already
 * holds no other move back, where the rules once allowed it (`UsePoint.mayBeShut`).
 */
export function keepsEveryPath(
  farm: FarmGroundSource,
  walks: GateWalks | undefined,
  previous?: () => GateWalks | undefined,
  movingId?: number,
): boolean {
  if (!walks) return true
  const { map, layout, reached } = walks
  let before: GateWalks | undefined
  return usePoints({ ...farm, doc: { ...farm.doc, layout } }, map).every(({ at, reach, mayBeShut, pieceId }) => {
    if (reachesNear(map.collision, reached, at, reach)) return true
    if (!previous || !mayBeShut || pieceId === movingId) return false
    before ??= previous()
    return !!before && !reachesNear(before.map.collision, before.reached, at, reach)
  })
}

/** Whether ground one could stand on and walk to is now shut off, with room to stand in it still. */
export function shutsGroundOff(before: GateWalks | undefined, after: GateWalks | undefined): boolean {
  if (!before || !after) return false
  const { collision: grid, widthTiles, heightTiles } = after.map
  for (let v = 0; v < heightTiles; v++) {
    for (let u = 0; u < widthTiles; u++) {
      const column = grid.cellOf(u + 0.5)
      const row = grid.cellOf(v + 0.5)
      const cell = row * grid.columns + column
      if (!before.reached[cell] || after.reached[cell]) continue
      if (!grid.isSquareBlocked(grid.cellCentre(column), grid.cellCentre(row), FOOTPRINT_HALF_SIZE_TILES)) return true
    }
  }
  return false
}

/**
 * Whether the farmer can still stand where each piece of USE_SIDES is used from. One shut in already, as `without` what
 * is being placed, never holds the rest of the farm back: he uses it from another side (findPathBeside).
 */
export function keepsUseSides(walks: GateWalks | undefined, without: () => GateWalks | undefined): boolean {
  const shut = walks ? shutUseSides(walks) : []
  if (shut.length === 0) return true
  const before = without()
  const shutBefore = new Set(before && shutUseSides(before))
  return shut.every((id) => shutBefore.has(id))
}

/** The pieces of USE_SIDES (their ids) with no free way to a side they are used from. */
function shutUseSides({ map, reached }: GateWalks): number[] {
  return map.pieces
    .filter((piece) => USE_SIDES[piece.piece] && !reachesUseSide(map.collision, reached, piece))
    .map((piece) => piece.id)
}

/** Where one stands to use something. */
export interface UsePoint {
  at: Vec2
  /** How near one must come to it (tiles). */
  reach: number
  /** The piece it is of. */
  pieceId?: number
  /** It may be shut in from before the rules kept it open. */
  mayBeShut?: boolean
}

/** Where one stands to use each thing on the farm: PATH_TARGETS pieces, the gardens' gates and their signs. */
export function usePoints(farm: Pick<FarmGroundSource, 'doc' | 'fieldOrigin'>, map: GameMap): UsePoint[] {
  const points: UsePoint[] = []
  const reach = PIECE_REACH_TILES
  for (const { piece, position, id } of map.pieces) {
    if (!PATH_TARGETS.includes(piece)) continue
    const offset = USE_POINT_OFFSET[piece]
    const at = offset ? { x: position.x + offset.x, y: position.y + offset.y } : position
    // A vane fenced in before it had an action must not freeze unrelated moves.
    points.push({ at, reach, pieceId: id, mayBeShut: piece === VANE_FRAME })
  }
  if (farm.fieldOrigin)
    points.push(...gardenUsePoints(gardenOrigin(farm.doc.layout, farm.fieldOrigin), farm.doc.garden ?? GARDEN_START))
  const second = farm.doc.layout.secondGarden
  if (second) {
    points.push(...gardenUsePoints(second, gardenSizeFor(farm.doc, 'second')))
    for (const { piece, position } of map.pieces) if (piece === 'bica_quebrada') points.push({ at: position, reach })
  }
  return points
}

/** How near one must come to the square inside a garden's gate (tiles): what stands against the fence never shuts it. */
const GARDEN_ENTRY_REACH_TILES = 0.5

function gardenUsePoints(origin: FieldOrigin, size: GardenSize): UsePoint[] {
  const gate = gardenGate(origin, size)
  const sign = gardenSign(origin, size)
  return [
    { at: gate, reach: PIECE_REACH_TILES },
    { at: { x: gate.x, y: gate.y - 0.5 }, reach: GARDEN_ENTRY_REACH_TILES, mayBeShut: true },
    { at: { x: sign.u, y: sign.v }, reach: PIECE_REACH_TILES },
  ]
}
