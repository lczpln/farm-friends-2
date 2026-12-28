import { bicaAtLevel, isEmptySite, stationAsBuilt } from '../repairs/repairPieces'
import { LIVESTOCK_DOOR_OFFSET } from '../coop/room'
import { USE_SIDES } from '../constants/useSides'
import { MACHINE_IDS, WORKBENCH_FRAME } from '../constants/machines'
import { VANE_FRAME, YARD_TOUCH_DECORATIONS } from '../decoration/touch'
import { isFenceLineBlocked } from '../farming/fenceClearance'
import { SECOND_BICA_ID, gardenBica, gardenOrigin, originForMove, recordFence } from './gardenLayout'
import { FOOTPRINT_HALF_SIZE_TILES } from '../constants/movement'
import { BARN_FRAME } from '../constants/barn'
import { isBuildingFrame } from '../constants/construction'
import { CollisionGrid } from '../collision/CollisionGrid'
import { FARM_PIECE, PIECE_REACH_TILES, ZONE_KIND } from '../constants/reach'
import { GARDEN_START, gardenBounds, gardenSizeFor } from '../farming/garden'
import { FARM_REFUSAL } from '../farming/plots'
import { gardenSizes, fenceLines, fenceCellsOf, gardenGate, gardenSign } from '../farming/gardenFence'
import { GROUND_TERRAIN } from '../ground/constants'
import type { Vec2 } from '../iso/vector'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { checkInteriorPlacement } from './interior'
import { isInteriorMap, MAP_ID, MAP_SPAWN } from '../maps/mapIds'
import { reachableCells, reachesNear, reachesUseSide } from '../pathfinding/reachable'
import type { FarmLayout, GardenId, GardenSize } from '../player/PlayerDoc'
import { cellsOfPiece, cellsUnder, GATE_CLEAR_TILES, type Cell } from '../wilds/growthGround'
import { isWildFrame } from '../wilds/wildSheets'
import { grownPieces, wildNow, placeOfWild, standingPieceOf } from '../wilds/wildSpots'
import { guardDogBy } from './doghouse'
import { splitsCells, touchesGarden } from './fences'
import { isTiedToGate } from './footAnchor'
import { layoutWith, pieceOf, withLayout, type MoveRef } from './layout'
import { blockLaidOutGround, type FarmGroundSource } from './layoutGround'

/** Why a piece may not stand somewhere (#257); the client shows each as its own notice (#258). */
export const PLACEMENT_REFUSAL = {
  /** Something is there already: water, the bank, a wild thing, a piece, tilled soil, the garden, or off the map. */
  occupied: FARM_REFUSAL.spotTaken,
  busy: FARM_REFUSAL.workBusy,
  /** Too near the gate (#209: a visitor waits there, the dog runs up). */
  gate: FARM_REFUSAL.nearGate,
  /** It cuts the walking path from the gate to a door or a thing to use ("Fecha o caminho"). */
  path: FARM_REFUSAL.cutsPath,
  /** It leaves nowhere to stand before a piece used only from its front (USE_SIDES): its own front, or another's. */
  front: FARM_REFUSAL.blocksFront,
  /** It is tied to the gate, and this is not one of the gate's pieces. */
  onlyOnGate: FARM_REFUSAL.onlyOnGate,
} as const
export type PlacementRefusal = (typeof PLACEMENT_REFUSAL)[keyof typeof PLACEMENT_REFUSAL]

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

/** Live positions only. A player inside the house does not stand on the ground outside. */
export type SiteOccupant = Vec2 & { area?: string }

/** The farm a placement is checked on: its doc, ground and wild things, and the map as drawn (`wilds.map`). */
export type PlacementFarm = FarmGroundSource & { interior?: GameMap; occupants?: Iterable<SiteOccupant> }

/** Rasterise once per snapped site using the same squares as walking, including the player's outer edges. */
export function buildingSite(map: GameMap, piece: MapPiece, position: Vec2) {
  if (piece.piece !== FARM_PIECE.house && !isBuildingFrame(piece.piece)) return
  const grid = new CollisionGrid(map.widthTiles, map.heightTiles)
  grid.blockPolygon(
    piece.footprint.map((p) => ({
      x: p.x + (position.x - piece.position.x),
      y: p.y + (position.y - piece.position.y),
    })),
  )
  return (farmers: Iterable<SiteOccupant>) => {
    for (const farmer of farmers) {
      if (farmer.area !== undefined && farmer.area !== MAP_ID.farm) continue
      if (grid.isSquareBlocked(farmer.x, farmer.y, FOOTPRINT_HALF_SIZE_TILES)) return true
    }
    return false
  }
}

/**
 * Whether `ref` may stand at `position` (its foot, tiles) on the farm, with everything else where the doc has it.
 * One shared check: the client runs it while dragging, the server on every move (#257). Returns null when it may.
 */
export function checkPlacement(farm: PlacementFarm, ref: MoveRef, position: Vec2): PlacementRefusal | null {
  const map = farm.wilds.map
  if (!map) return PLACEMENT_REFUSAL.occupied
  if (isInteriorMap(farm.doc.location.mapId)) return checkInteriorPlacement(farm, ref, position)
  if ('garden' in ref)
    return ref.garden === 'second'
      ? checkGardenPlacement(farm, position, gardenSizeFor(farm.doc, 'second'), 'second')
      : checkGardenPlacement(farm, position)
  const layout = layoutWith(farm.doc.layout, ref, position)
  const drawn = pieceOf(map, layout, ref)
  if (!drawn) return PLACEMENT_REFUSAL.occupied
  const piece = stationAsBuilt(map, drawn, farm.doc)
  if (isTiedToGate(piece.piece) && 'placed' in ref) {
    const sameSpot = (at: Vec2) => at.x === position.x && at.y === position.y
    if (!gatePieces(map).some((gate) => sameSpot(gate.position))) return PLACEMENT_REFUSAL.onlyOnGate
    const occupied = layout.placed.some((p) => p.id !== ref.placed && p.map === MAP_ID.farm && sameSpot(p.position))
    return occupied ? PLACEMENT_REFUSAL.occupied : null
  }
  if (farm.occupants && buildingSite(map, piece, position)?.(farm.occupants)) return PLACEMENT_REFUSAL.occupied
  const dog = guardDogBy(farm.doc, piece)
  const cells = dog ? [...cellsOfPiece(piece), ...cellsOfPiece(dog)] : cellsOfPiece(piece)
  const taken = takenCells(farm, map, layout, piece)
  if (cells.some((cell) => isOffMap(map, cell) || taken.has(cellKey(cell.u, cell.v)))) return PLACEMENT_REFUSAL.occupied
  if (layout.fence?.some((run) => splitsCells(run, cells))) return PLACEMENT_REFUSAL.occupied
  if (cells.some((cell) => isNearGate(map, cell))) return PLACEMENT_REFUSAL.gate
  const walks = walksFromGate(farm, map, layout)
  if (!keepsEveryPath(farm, walks, () => walksFromGate(farm, map, farm.doc.layout), piece.id))
    return PLACEMENT_REFUSAL.path
  const without = () => walksFromGate(farm, map, layout, piece.id)
  if (!keepsUseSides(walks, without)) return PLACEMENT_REFUSAL.front
  return null
}

/** The pieces of the farm's gate. */
export function gatePieces(map: GameMap): MapPiece[] {
  return map.pieces.filter((piece) => piece.piece === FARM_PIECE.gate)
}

export function isOffMap(map: GameMap, { u, v }: Cell): boolean {
  return u < 0 || v < 0 || u >= map.widthTiles || v >= map.heightTiles
}

const cellKey = (u: number, v: number): string => `${u},${v}`

/** The original Baú and doorstep share a placement cell on both farms (#527). Keep that exact fit only. */
function originalDoorstep(map: GameMap, a: MapPiece, b: MapPiece): boolean {
  const pair =
    (a.piece === FARM_PIECE.chest && b.piece === FARM_PIECE.house) ||
    (a.piece === FARM_PIECE.house && b.piece === FARM_PIECE.chest)
  if (!pair) return false
  return [a, b].every((piece) => {
    const foot = map.pieces.find((drawn) => drawn.id === piece.id)?.position
    return foot?.x === piece.position.x && foot.y === piece.position.y
  })
}

/**
 * Cells a piece may not stand on: other pieces (wild ones while they stand), what grew, the map's blockers and its
 * water, the guard dog's place, tilled soil, and the fenced garden with its fence.
 */
function takenCells(
  farm: PlacementFarm,
  map: GameMap,
  layout: FarmLayout,
  moving?: MapPiece,
  starterGarden = false,
  carriedId?: number,
): Set<string> {
  const taken = new Set<string>()
  const take = (cells: readonly Cell[]) => {
    for (const cell of cells) taken.add(cellKey(cell.u, cell.v))
  }
  if (moving) {
    for (let v = 0; v < map.heightTiles; v++) {
      for (let u = 0; u < map.widthTiles; u++) {
        if (farm.ground.terrainOf(u, v) === GROUND_TERRAIN.tilled) taken.add(cellKey(u, v))
      }
    }
  }
  if (moving || carriedId === SECOND_BICA_ID) {
    if (farm.fieldOrigin) {
      const garden = farm.doc.garden ?? GARDEN_START
      const origin = gardenOrigin(layout, farm.fieldOrigin)
      const { u0, v0, u1, v1 } = fenceLines(origin, garden)
      for (let v = v0; v < v1; v++) for (let u = u0; u < u1; u++) taken.add(cellKey(u, v))
      take(fenceCellsOf(origin, garden))
    }
  }
  if (layout.secondGarden && carriedId !== SECOND_BICA_ID) {
    const size = layout.secondGarden.size ?? GARDEN_START
    const { u0, v0, u1, v1 } = fenceLines(layout.secondGarden, size)
    for (let v = v0; v < v1; v++) for (let u = u0; u < u1; u++) taken.add(cellKey(u, v))
    take(fenceCellsOf(layout.secondGarden, size))
  }
  const pending = farm.doc.builds.find((job) => typeof job.what === 'object' && job.what.repair === 'bica')?.what
  for (const piece of withLayout(map, layout).pieces) {
    const second = piece.id === SECOND_BICA_ID
    if (
      piece.piece === 'bica_quebrada' &&
      piece.id !== carriedId &&
      typeof pending === 'object' &&
      (pending.garden === 'second') === second
    )
      take(cellsOfPiece(bicaAtLevel(map, piece, pending.level)))
    if (piece.id === carriedId) continue
    if (moving && (piece.id === moving.id || originalDoorstep(map, moving, piece))) continue
    if (isEmptySite(piece, farm.doc)) continue
    if (!piece.scenery && isWildFrame(piece.piece)) {
      const spot = farm.wilds.get(piece.id)
      const at = placeOfWild(farm.doc, piece.id)
      if (!spot || (starterGarden && !at)) continue
      const stage = wildNow(farm.doc, farm.ground, spot, farm.now).stage
      if (stage !== null) take(cellsOfPiece(standingPieceOf(farm.wilds, piece, at, stage)))
      continue
    }
    // Ground details (tufts, pebbles, flowers) have no footprint and never block: they hide while covered.
    if (piece.footprint.length > 0) {
      const built = stationAsBuilt(map, piece, farm.doc)
      take(cellsOfPiece(bicaAtLevel(map, built, second ? layout.secondGarden?.bica : farm.doc.repairs.bica)))
    }
    const dog = guardDogBy(farm.doc, piece)
    if (dog) take(cellsOfPiece(dog))
  }
  for (const piece of grownPieces(farm.doc, farm.wilds, farm.now)) take(cellsOfPiece(piece))
  for (const blocker of map.blockers) take(cellsUnder(blocker))
  for (const zone of map.zones) if (zone.kind === ZONE_KIND.water) take(cellsUnder(zone.area))
  return taken
}

/**
 * The cells of each thing that stands on the farm, one list a thing: a decoration fence may run between two things,
 * never through one. The gardens are not here (`touchesGarden`).
 */
export function standingThings(farm: PlacementFarm, map: GameMap, layout: FarmLayout): Cell[][] {
  const { doc, ground, wilds, now } = farm
  const things: Cell[][] = []
  for (const piece of withLayout(map, layout).pieces) {
    if (!piece.scenery && isWildFrame(piece.piece)) {
      const spot = wilds.get(piece.id)
      const stage = spot && wildNow(doc, ground, spot, now).stage
      if (stage) things.push(cellsOfPiece(standingPieceOf(wilds, piece, placeOfWild(doc, piece.id), stage)))
      continue
    }
    if (piece.footprint.length === 0 || isEmptySite(piece, doc)) continue
    const second = piece.id === SECOND_BICA_ID
    const built = stationAsBuilt(map, piece, doc)
    // A pipe on order already has its room (`canExtendBica`).
    const ordered = doc.builds.find(
      ({ what }) => typeof what === 'object' && what.repair === 'bica' && (what.garden === 'second') === second,
    )?.what
    const level = typeof ordered === 'object' ? ordered.level : second ? layout.secondGarden?.bica : doc.repairs.bica
    things.push(cellsOfPiece(bicaAtLevel(map, built, level)))
  }
  for (const piece of grownPieces(doc, wilds, now)) things.push(cellsOfPiece(piece))
  const water = map.zones.filter((zone) => zone.kind === ZONE_KIND.water).map((zone) => zone.area)
  things.push([...map.blockers, ...water].flatMap(cellsUnder))
  return things
}

// The first repair fits inside the broken base. Later pipes need clear space beyond the existing tip.
export function canExtendBica(farm: PlacementFarm, level: number, garden: GardenId = 'first') {
  const { doc, wilds } = farm
  const map = wilds.map
  if (!map) return false
  const second = garden === 'second'
  const bica = withLayout(map, doc.layout).pieces.find(
    (p) => p.piece === 'bica_quebrada' && (p.id === SECOND_BICA_ID) === second,
  )
  if (!bica) return false
  const old = new Set(
    cellsOfPiece(bicaAtLevel(map, bica, second ? doc.layout.secondGarden?.bica : doc.repairs.bica)).map((c) =>
      cellKey(c.u, c.v),
    ),
  )
  const taken = takenCells(farm, map, doc.layout, undefined, false, bica.id)
  const cells = cellsOfPiece(bicaAtLevel(map, bica, level))
  if (doc.layout.fence?.some((run) => splitsCells(run, cells))) return false
  return cells.every((c) => {
    const key = cellKey(c.u, c.v)
    return old.has(key) || (!isOffMap(map, c) && !taken.has(key) && !isNearGate(map, c))
  })
}

// Use the highlighted whole squares for placement, including the thin end of the pipe.
function onBica(cells: Cell[], occupants: Iterable<SiteOccupant>) {
  const half = FOOTPRINT_HALF_SIZE_TILES
  for (const { area, x, y } of occupants) {
    if (area !== undefined && area !== MAP_ID.farm) continue
    if (cells.some(({ u, v }) => x + half > u && x - half < u + 1 && y + half > v && y - half < v + 1)) return true
  }
  return false
}

/** Whether a cell lies within GATE_CLEAR_TILES (Chebyshev) of the farm gate, out to the trail (#337). */
export function isNearGate(map: GameMap, cell: Cell): boolean {
  return map.doors.some(
    (door) =>
      door.targetMap === MAP_ID.trail &&
      cellsUnder(door.area).some(
        (gate) => Math.max(Math.abs(gate.u - cell.u), Math.abs(gate.v - cell.v)) <= GATE_CLEAR_TILES,
      ),
  )
}

/** A farm laid out, and every cell a farmer walking in at the gate reaches on it. */
export interface GateWalks {
  map: GameMap
  layout: FarmLayout
  reached: Uint8Array
}

/** The farm with the layout, `without` one of its pieces when given; undefined on a map with no gate to come in at. */
export function walksFromGate(
  farm: PlacementFarm,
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

/** Whether a farmer walking in at the gate still reaches every door and thing to use. */
export function keepsEveryPath(
  farm: PlacementFarm,
  walks: GateWalks | undefined,
  previous?: () => GateWalks | undefined,
  movingId?: number,
): boolean {
  if (!walks) return true
  const { map, layout, reached } = walks
  let before: GateWalks | undefined
  return usePoints({ ...farm, doc: { ...farm.doc, layout } }, map).every((point) => {
    if (reachesNear(map.collision, reached, point, PIECE_REACH_TILES)) return true
    // A vane fenced in before it had an action must not freeze unrelated moves.
    if (!previous || !map.pieces.some((p) => p.piece === VANE_FRAME && p.id !== movingId && p.position === point))
      return false
    before ??= previous()
    return !!before && !reachesNear(before.map.collision, before.reached, point, PIECE_REACH_TILES)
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

/** Where one stands to use each thing on the farm: PATH_TARGETS pieces, the garden's gate and its sign. */
export function usePoints(farm: Pick<PlacementFarm, 'doc' | 'fieldOrigin'>, map: GameMap): Vec2[] {
  const points: Vec2[] = []
  for (const piece of map.pieces) {
    if (!PATH_TARGETS.includes(piece.piece)) continue
    const offset = USE_POINT_OFFSET[piece.piece]
    points.push(offset ? { x: piece.position.x + offset.x, y: piece.position.y + offset.y } : piece.position)
  }
  if (farm.fieldOrigin) {
    const garden = farm.doc.garden ?? GARDEN_START
    const origin = gardenOrigin(farm.doc.layout, farm.fieldOrigin)
    const sign = gardenSign(origin, garden)
    points.push(gardenGate(origin, garden), { x: sign.u, y: sign.v })
  }
  const second = farm.doc.layout.secondGarden
  if (second) {
    const size = gardenSizeFor(farm.doc, 'second')
    const sign = gardenSign(second, size)
    points.push(gardenGate(second, size), { x: sign.u, y: sign.v })
    for (const p of map.pieces) if (p.piece === 'bica_quebrada') points.push(p.position)
  }
  return points
}

/** Check a move or the next paid size against the whole enclosed rectangle, gate and sign. */
export function checkGardenPlacement(
  farm: PlacementFarm,
  at: Vec2,
  size: GardenSize = farm.doc.garden ?? GARDEN_START,
  garden: GardenId = 'first',
): PlacementRefusal | null {
  const { wilds, ground, doc, fieldOrigin } = farm
  const map = wilds.map
  if (!map || !fieldOrigin) return PLACEMENT_REFUSAL.occupied
  const origin = originForMove(at)
  const { u0, v0, u1, v1 } = fenceLines(origin, size)
  const second = garden === 'second'
  const extra = doc.layout.secondGarden
  if (second && extra?.building) return PLACEMENT_REFUSAL.busy
  const bica = gardenBica(map, fieldOrigin, origin, second ? extra?.bica : doc.repairs.bica, garden)
  if (second && !bica) return PLACEMENT_REFUSAL.occupied
  const cells = cellsUnder(gardenSign(origin, size).footprint)
  for (let v = v0; v < v1; v++) for (let u = u0; u < u1; u++) cells.push({ u, v })
  if (bica) {
    const bicaCells = cellsOfPiece(bica)
    const current = second
      ? extra && gardenBica(map, fieldOrigin, extra)?.position
      : (doc.layout.moved[bica.id] ?? map.pieces.find((piece) => piece.id === bica.id)!.position)
    if (!current || current.x !== bica.position.x || current.y !== bica.position.y) {
      if (
        doc.builds.some(
          (job) =>
            typeof job.what === 'object' && job.what.repair === 'bica' && (job.what.garden ?? 'first') === garden,
        )
      )
        return PLACEMENT_REFUSAL.busy
    }
    if (farm.occupants && onBica(bicaCells, farm.occupants)) return PLACEMENT_REFUSAL.occupied
    cells.push(...bicaCells)
  }
  const home = !second && origin.u === fieldOrigin.u && origin.v === fieldOrigin.v
  // The starter garden has weeds inside the original fence to clear (#314).
  const taken = takenCells(farm, map, doc.layout, undefined, home, bica?.id)
  const lines = { u0, v0, u1, v1 }
  const pipe = bica ? cellsOfPiece(bica) : []
  if (doc.layout.fence?.some((run) => touchesGarden(run, lines) || splitsCells(run, pipe)))
    return PLACEMENT_REFUSAL.occupied
  if (isFenceLineBlocked(farm, origin, size)) return PLACEMENT_REFUSAL.occupied
  if (cells.some((cell) => isOffMap(map, cell) || taken.has(cellKey(cell.u, cell.v)))) return PLACEMENT_REFUSAL.occupied
  if (cells.some((cell) => isNearGate(map, cell))) return PLACEMENT_REFUSAL.gate
  // A path or river corner in the first ring means less than two full grass cells separate the soils.
  const soil = gardenBounds(origin, size)
  for (let v = soil.v0 - 1; v <= soil.v1; v++)
    for (let u = soil.u0 - 1; u <= soil.u1; u++) {
      if (ground.touches(u, v, GROUND_TERRAIN.path) || ground.touches(u, v, GROUND_TERRAIN.water))
        return PLACEMENT_REFUSAL.occupied
    }
  const layout = { ...doc.layout, moved: { ...doc.layout.moved } }
  if (second) layout.secondGarden = { ...extra, ...origin, size, bica: extra?.bica ?? 0 }
  else recordFence(layout, fieldOrigin, origin, size, bica)
  const grown = { ...farm, doc: { ...doc, layout, garden: second ? doc.garden : size } }
  const walks = walksFromGate(grown, map, layout)
  const previous = () => walksFromGate(farm, map, doc.layout)
  if (!keepsEveryPath(grown, walks, previous)) return PLACEMENT_REFUSAL.path
  if (!keepsUseSides(walks, previous)) return PLACEMENT_REFUSAL.front
  return null
}

// Pre-#277 saves can have an independent garden right against a map edge or another building.
// Leave the old bica alone there until the player moves the garden to a safe spot.
export function attachGardenBica(farm: PlacementFarm) {
  const { fieldOrigin, wilds, doc } = farm
  if (!fieldOrigin || !wilds.map) return
  const origin = gardenOrigin(doc.layout, fieldOrigin)
  if (origin === fieldOrigin) return
  const bica = gardenBica(wilds.map, fieldOrigin, origin)
  if (!bica || doc.layout.moved[bica.id]) return
  const { u0, v0 } = gardenBounds(origin, doc.garden)
  if (!checkGardenPlacement({ ...farm, occupants: [{ ...doc.location, area: doc.location.mapId }] }, { x: u0, y: v0 }))
    doc.layout.moved[bica.id] = bica.position
}

/**
 * On first opening a save from before the biome edges (#588), keep only the new scenery that fits.
 * The saved layout travels to visitors too. Never displace a farmer, a growing tree, a plot, or a building
 * and never let a suppressed rock reappear after its neighbouring object moves.
 */
export function protectFarmScenery(farm: PlacementFarm): void {
  const map = farm.wilds.map
  const { layout, location, tiles } = farm.doc
  if (!map || layout.hiddenScenery !== undefined) return
  const edge = map.pieces.filter((p) => p.scenery)
  if (!edge.length) return
  const before = { ...map, pieces: map.pieces.filter((p) => !p.scenery) }
  const occupied = takenCells(farm, before, layout)
  for (const [key, tile] of Object.entries(tiles)) if (tile.tilled || tile.crop) occupied.add(key)
  for (const p of layout.placed)
    if (p.map === MAP_ID.farm) occupied.add(cellKey(Math.floor(p.position.x), Math.floor(p.position.y)))
  if (farm.fieldOrigin) {
    const origin = gardenOrigin(layout, farm.fieldOrigin)
    const { u0, v0, u1, v1 } = fenceLines(origin, gardenSizes().at(-1)!)
    for (let v = v0 - 1; v <= v1; v++) for (let u = u0 - 1; u <= u1; u++) occupied.add(cellKey(u, v))
  }
  if (location.mapId === MAP_ID.farm) {
    for (let v = Math.floor(location.y - FOOTPRINT_HALF_SIZE_TILES); v <= location.y + FOOTPRINT_HALF_SIZE_TILES; v++)
      for (let u = Math.floor(location.x - FOOTPRINT_HALF_SIZE_TILES); u <= location.x + FOOTPRINT_HALF_SIZE_TILES; u++)
        occupied.add(cellKey(u, v))
  }
  layout.hiddenScenery = edge
    .filter((p) => cellsOfPiece(p).some((c) => occupied.has(cellKey(c.u, c.v))))
    .map((p) => p.id)
  if (!keepsEveryPath(farm, walksFromGate(farm, map, layout))) layout.hiddenScenery = edge.map((p) => p.id)
}
