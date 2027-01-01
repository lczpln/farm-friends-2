import { SECOND_BICA_ID } from '../layout/gardenLayout'
import { barnSize, barnStations } from '../barn/room'
import { coopStations, roomSize } from '../coop/room'
import { WORKBENCH_FRAME } from '../constants/machines'
import { isProcessorId } from '../constants/processors'
import { closestPointOfPolygon, isPointInPolygon } from '../collision/polygon'
import {
  FARM_PIECE,
  FISHING_REACH_TILES,
  HOUSE_PIECE,
  PIECE_REACH_TILES,
  WILD_REACH_TILES,
  WORK_REACH_TILES,
  ZONE_KIND,
} from '../constants/reach'
import { vec2, type Vec2 } from '../iso/vector'
import type { GameMap } from '../maps/GameMap'
import { FARM_COMMAND, type PlayerCommand } from './farmCommand'

/** Offset from a cell's corner to its centre, in tiles. */
const CELL_CENTRE = 0.5

export const PLACE_REFUSAL = {
  notInField: 'not-in-field',
  tooFar: 'too-far',
} as const
export type PlaceRefusal = (typeof PLACE_REFUSAL)[keyof typeof PLACE_REFUSAL]

/** Whether a cell's centre lies in a zone of this kind. */
export function cellInZone(map: GameMap, u: number, v: number, kind: string): boolean {
  const cu = u + CELL_CENTRE
  const cv = v + CELL_CENTRE
  return map.zones.some((zone) => zone.kind === kind && isPointInPolygon(cu, cv, zone.area))
}

/**
 * The point of any zone of this kind nearest to `point` (the water's edge seen from the bank), written into `out`;
 * returns its distance, or Infinity when the map has no such zone.
 */
export function closestInZone(map: GameMap, kind: string, point: Vec2, out: Vec2): number {
  let best = Number.POSITIVE_INFINITY
  const candidate = vec2()
  for (const zone of map.zones) {
    if (zone.kind !== kind) continue
    const distance = closestPointOfPolygon(point.x, point.y, zone.area, candidate)
    if (distance < best) {
      best = distance
      out.x = candidate.x
      out.y = candidate.y
    }
  }
  return best
}

/** Whether the farmer stands within casting reach of water (a water zone). */
export function isNearWater(map: GameMap, farmer: Vec2, slack = 0): boolean {
  return closestInZone(map, ZONE_KIND.water, farmer, vec2()) <= FISHING_REACH_TILES + slack
}

/** Whether a farm cell can be worked at all: inside the field and not under something solid. */
export function isWorkableCell(map: GameMap, u: number, v: number): boolean {
  return cellInZone(map, u, v, ZONE_KIND.plot) && !map.collision.isBlockedAt(u + CELL_CENTRE, v + CELL_CENTRE)
}

/**
 * Where a command may happen (the server's check; the farm rules check the rest): plot work inside the field and
 * within the farmer's reach, the well, the shipping box and the seed crate only standing by them. `slack` widens every reach (the
 * server passes POSITION_SLACK_TILES for a position that arrives a little late).
 */
/** Where a wild thing's foot stands now (tiles), by its doc key; undefined when nothing does. */
export type WildFootOf = (pieceId: number) => Vec2 | undefined

/** Where the garden gate's sign stands now (tiles), or undefined on a map without a field (#139). */
export type SignFoot = Vec2 | undefined

/** By default a wild thing stands where the map put it. */
const mapFootOf =
  (map: GameMap): WildFootOf =>
  (pieceId) =>
    map.pieces.find((p) => p.id === pieceId)?.position

/**
 * Whether the farmer stands where a command can be done. `wildFootOf` says where a wild thing stands now (moved, or
 * grown by itself with no map piece, #147); the map's spot when missing.
 */
export function checkPlace(
  map: GameMap,
  farmer: Vec2,
  command: PlayerCommand,
  slack = 0,
  wildFootOf: WildFootOf = mapFootOf(map),
  signFoot?: SignFoot,
  hens: readonly { id: number }[] = [],
  animals: readonly { id: number; stall: number }[] = [],
): PlaceRefusal | null {
  switch (command.type) {
    case FARM_COMMAND.deitar:
      return map.zones.some((zone) => zone.name === 'cama' && isPointInPolygon(farmer.x, farmer.y, zone.area))
        ? null
        : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.acordar:
      return null
    case FARM_COMMAND.till:
    case FARM_COMMAND.plant:
    case FARM_COMMAND.water:
    case FARM_COMMAND.harvest: {
      if (!isWorkableCell(map, command.u, command.v)) return PLACE_REFUSAL.notInField
      const reach = WORK_REACH_TILES + slack
      const far = Math.hypot(command.u + CELL_CENTRE - farmer.x, command.v + CELL_CENTRE - farmer.y) > reach
      return far ? PLACE_REFUSAL.tooFar : null
    }
    case FARM_COMMAND.refill:
      return isNearPiece(map, farmer, FARM_PIECE.well, slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.ship:
    case FARM_COMMAND.unship:
      return isNearPiece(map, farmer, FARM_PIECE.shippingBox, slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.cast:
      return isNearWater(map, farmer, slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.reel:
      // The fight already started where the line was cast; the client keeps the farmer still until it ends.
      return null
    case FARM_COMMAND.plantTree: {
      // A tree seed goes on grass anywhere the rules find room (#150): only within the farmer's reach of the cell.
      const reach = WORK_REACH_TILES + slack
      const far = Math.hypot(command.u + CELL_CENTRE - farmer.x, command.v + CELL_CENTRE - farmer.y) > reach
      return far ? PLACE_REFUSAL.tooFar : null
    }
    case FARM_COMMAND.cut: {
      const foot = wildFootOf(command.pieceId)
      if (!foot) return PLACE_REFUSAL.tooFar
      const far = Math.hypot(foot.x - farmer.x, foot.y - farmer.y) > WILD_REACH_TILES + slack
      return far ? PLACE_REFUSAL.tooFar : null
    }
    case FARM_COMMAND.comerFornada:
    case FARM_COMMAND.equipFishingGear:
    case FARM_COMMAND.readNote:
    case FARM_COMMAND.readThefts:
    case FARM_COMMAND.readBuild:
    case FARM_COMMAND.openJar:
    case FARM_COMMAND.skipTour:
      return null
    case FARM_COMMAND.assar:
    case FARM_COMMAND.retirarFornada:
    case FARM_COMMAND.aumentarFilaDoForno:
      return isNearPiece(map, farmer, FARM_PIECE.forno, slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.cozinhar:
    case FARM_COMMAND.tirarDoFogao:
    case FARM_COMMAND.aumentarFilaDoFogao:
      return isNearPiece(map, farmer, HOUSE_PIECE.stove, slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.fazerMuda:
    case FARM_COMMAND.pegarMuda:
      return isNearPiece(map, farmer, FARM_PIECE.viveiro, slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.nameDog:
      return isNearPiece(map, farmer, FARM_PIECE.doghouse, slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.moerMilho:
    case FARM_COMMAND.pegarFuba:
      return isNearPiece(map, farmer, FARM_PIECE.monjolo, slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.construirMaquina:
    case FARM_COMMAND.pegarMaquina:
      return isNearPiece(map, farmer, WORKBENCH_FRAME, slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.ordenhar:
    case FARM_COMMAND.alimentar:
    case FARM_COMMAND.pegarOvo: {
      if (command.type === 'ordenhar' || (command.type === 'alimentar' && 'barn' in command.target)) {
        const animal =
          command.type === 'ordenhar' ? command.animal : 'barn' in command.target ? command.target.barn : undefined
        const size = barnSize(map),
          match = animals.find((a) => a.id === animal)
        const station = size && match ? barnStations(size)[match.stall] : undefined
        if (!station) return PLACE_REFUSAL.tooFar
        const at = command.type === 'ordenhar' ? station.approach : station.feeder
        return Math.hypot(at.x - farmer.x, at.y - farmer.y) <=
          (command.type === 'ordenhar' ? 0.5 : PIECE_REACH_TILES) + slack
          ? null
          : PLACE_REFUSAL.tooFar
      }
      const id =
        command.type === FARM_COMMAND.pegarOvo
          ? command.hen
          : 'coop' in command.target
            ? command.target.coop
            : undefined
      if (id === undefined) return PLACE_REFUSAL.tooFar
      const size = roomSize(map)
      const station = size ? coopStations(size)[hens.findIndex((h) => h.id === id)] : undefined
      if (!station) return PLACE_REFUSAL.tooFar
      const at = command.type === FARM_COMMAND.pegarOvo ? station.nest : station.feeder
      return Math.hypot(at.x - farmer.x, at.y - farmer.y) <= PIECE_REACH_TILES + slack ? null : PLACE_REFUSAL.tooFar
    }
    case FARM_COMMAND.guardarNoSilo:
      return isNearPiece(map, farmer, 'silo', slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.porNaMaquina:
    case FARM_COMMAND.pegarDaMaquina:
    case FARM_COMMAND.moer: {
      const isRight = (piece: string) =>
        command.type === FARM_COMMAND.moer ? piece === 'moedor' : isProcessorId(piece)
      const p = map.pieces.find(({ id, piece }) => id === command.placed && isRight(piece))
      return p && Math.hypot(p.position.x - farmer.x, p.position.y - farmer.y) <= PIECE_REACH_TILES + slack
        ? null
        : PLACE_REFUSAL.tooFar
    }
    case FARM_COMMAND.bica: {
      const piece = map.pieces.find(
        (p) => p.piece === 'bica_quebrada' && (p.id === SECOND_BICA_ID) === (command.garden === 'second'),
      )
      return piece && Math.hypot(piece.position.x - farmer.x, piece.position.y - farmer.y) <= PIECE_REACH_TILES + slack
        ? null
        : PLACE_REFUSAL.tooFar
    }
    case FARM_COMMAND.colocar:
    case FARM_COMMAND.guardar:
    case FARM_COMMAND.cercar:
    case FARM_COMMAND.guardarCerca:
    case FARM_COMMAND.mover:
      return null
    case FARM_COMMAND.growGarden: {
      // The fence is paid at the sign by the garden gate, which moves out with the front side (#139).
      if (!signFoot) return PLACE_REFUSAL.tooFar
      const far = Math.hypot(signFoot.x - farmer.x, signFoot.y - farmer.y) > PIECE_REACH_TILES + slack
      return far ? PLACE_REFUSAL.tooFar : null
    }
    case FARM_COMMAND.guardarNoBau:
    case FARM_COMMAND.pegarDoBau:
    case FARM_COMMAND.guardarIguais:
    case FARM_COMMAND.aumentarBau:
      // The Baú is used standing by it, beside the house door (#410).
      return isNearPiece(map, farmer, FARM_PIECE.chest, slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.claimOrder:
    case FARM_COMMAND.openGift:
    case FARM_COMMAND.readLetter:
      // Letters are read at the mailbox by the house (#289).
      return isNearPiece(map, farmer, FARM_PIECE.mailbox, slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.buySeed:
      // Seeds on the farm come from Tia Lurdinha's crate at the gate (#135): only standing by it.
      return isNearPiece(map, farmer, FARM_PIECE.seedCrate, slack) ? null : PLACE_REFUSAL.tooFar
  }
}

/** Whether the farmer stands within reach (`pieceReach`, from the piece's foot) of a piece of this kind. */
export function isNearPiece(
  map: GameMap,
  farmer: Vec2,
  piece: string,
  slack = 0,
  pieceReach = PIECE_REACH_TILES,
): boolean {
  const reach = pieceReach + slack
  return map.pieces.some(
    (p) => p.piece === piece && Math.hypot(p.position.x - farmer.x, p.position.y - farmer.y) <= reach,
  )
}
