import type { GameMap, MapPiece } from '../maps/GameMap'
import { REPAIR_ID, REPAIRS, type RepairId } from '../constants/repairs'
import type { EpochMs, GardenId, PlayerDoc } from '../player/PlayerDoc'
import { hasWorkbench } from '../commands/machines'
import { repairLevelOf } from './repairs'

/**
 * The broken pieces standing on the farm (#272): each repair's frames by level, index 0 the broken look and index n the
 * look once level n is done (the bica grows a frame per upgrade; the estufa's 4x4 and 5x5 looks come with #278's
 * interiors, so its upgrades keep the 3x3 frame). The "Em breve" repairs (`REPAIRS_SOON`) have only their broken look.
 */
export const REPAIR_FRAMES: Readonly<Partial<Record<RepairId, readonly string[]>>> = {
  // The first frame reserves the site's anchor. The client hides it until Tio finishes level one.
  [REPAIR_ID.estacao]: ['estacao', 'estacao', 'estacao_nivel-2', 'estacao_nivel-3'],
  [REPAIR_ID.casinha]: ['casinha-cachorro_quebrada', 'casinha-cachorro'],
  [REPAIR_ID.ponte]: ['ponte_ruina', 'ponte_restaurada'],
  [REPAIR_ID.estufa]: ['estufa_quebrada', 'estufa_restaurada'],
  [REPAIR_ID.bica]: ['bica_quebrada', 'bica_nivel1', 'bica_nivel2', 'bica_nivel3'],
  [REPAIR_ID.monjolo]: ['monjolo_quebrada', 'monjolo_consertado'],
  [REPAIR_ID.forno]: ['forno_quebrada', 'forno_consertado'],
  [REPAIR_ID.engenho]: ['engenho_quebrada'],
  [REPAIR_ID.viveiro]: ['viveiro_quebrada', 'viveiro_consertado'],
}

/** The zone kind over the bridge's deck: water the farmer may cross only once the bridge is repaired (#275). */
export const BRIDGE_ZONE_KIND = 'ponte'

const REPAIR_OF_FRAME: ReadonlyMap<string, RepairId> = new Map(
  Object.entries(REPAIR_FRAMES).flatMap(([repair, frames]) => frames.map((frame) => [frame, repair as RepairId])),
)

/** The repair a map frame belongs to (any of its looks), or undefined. */
export function repairOfFrame(frame: string): RepairId | undefined {
  return REPAIR_OF_FRAME.get(frame)
}

/** The frame a repair piece shows at a level: the last one drawn when the art has no frame for that level yet. */
export function repairFrame(repair: RepairId, level: number): string | undefined {
  const frames = REPAIR_FRAMES[repair]
  if (!frames) return undefined
  return frames[Math.min(level, frames.length - 1)]
}

// All levels share the same Tiled object and anchor, but their pipes have different footprints.
export function bicaAtLevel(map: GameMap, piece: MapPiece, level = 0): MapPiece {
  if (piece.piece !== 'bica_quebrada' || level === 0) return piece
  const frame = repairFrame(REPAIR_ID.bica, level)
  const shape = frame && map.footprints?.get(frame)
  if (!shape) return piece
  const footprint = shape.map((p) => ({ x: piece.position.x + p.x, y: piece.position.y + p.y }))
  return { ...piece, footprint }
}

/**
 * The weather station with the ground its level really covers: each instrument stands on a post of its own beside the
 * box. What is put somewhere keeps off all of it; the walking ground blocks only the box, as it always has.
 */
export function stationAsBuilt(map: GameMap, piece: MapPiece, doc: PlayerDoc): MapPiece {
  if (repairOfFrame(piece.piece) !== REPAIR_ID.estacao) return piece
  const frame = repairFrame(REPAIR_ID.estacao, repairLevelOf(doc, REPAIR_ID.estacao))
  const shape = frame && map.footprints?.get(frame)
  if (!shape) return piece
  const { x, y } = piece.position
  return { ...piece, piece: frame, footprint: shape.map((point) => ({ x: x + point.x, y: y + point.y })) }
}

/** What everyone on a farm sees of its repairs: the level each reached, and the one Tio is working on now. */
export interface RepairsView {
  dogName?: string
  dogPlaque?: string
  /** The dishes in the oven, their stars left out; absent when it is empty. */
  oven?: Omit<PlayerDoc['cooking']['oven']['dishes'][number], 'quality'>[]
  nursery?: PlayerDoc['nursery']
  mill?: { startedAt: EpochMs; readyAt: EpochMs }
  /** The machine being put together on the workbench; which one it is stays with its owner. */
  bench?: { startedAt: EpochMs; readyAt: EpochMs }
  levels: Partial<Record<RepairId, number>>
  working: RepairId | null
  workingGarden?: GardenId
}

/** The repair whose job is running now (one job at a time, #242), or null. */
export function repairWorkingOn(doc: PlayerDoc, now: EpochMs): RepairId | null {
  for (const build of doc.builds) {
    if (build.readyAt <= now) continue
    if (typeof build.what === 'object') return build.what.repair
  }
  return null
}

/** The farm's repairs as the room shows them to visitors (#272). */
export function repairsView(doc: PlayerDoc, now: EpochMs): RepairsView {
  const levels: Partial<Record<RepairId, number>> = {}
  for (const repair of Object.keys(REPAIRS) as RepairId[]) {
    const level = repairLevelOf(doc, repair)
    if (level > 0) levels[repair] = level
  }
  const working = repairWorkingOn(doc, now)
  const what = doc.builds[0]?.what
  const baking = doc.cooking.oven.dishes
  return {
    ...(levels.casinha && doc.story.dogPlaque && { dogPlaque: doc.story.dogPlaque }),
    ...(levels.casinha && doc.dogName && { dogName: doc.dogName }),
    ...(baking.length > 0 && {
      oven: baking.map(({ product, startedAt, readyAt }) => ({ product, startedAt, readyAt })),
    }),
    ...(doc.nursery && { nursery: { ...doc.nursery } }),
    ...(doc.mill && { mill: { startedAt: doc.mill.startedAt, readyAt: doc.mill.readyAt } }),
    ...(doc.bench && hasWorkbench(doc) && { bench: { startedAt: doc.bench.startedAt, readyAt: doc.bench.readyAt } }),
    levels,
    working,
    ...(working === 'bica' && typeof what === 'object' && what.garden && { workingGarden: what.garden }),
  }
}

// Before the first scaffold, the reserved station site is walkable grass.
export function hasWeatherStationSite(view: RepairsView): boolean {
  return (view.levels.estacao ?? 0) > 0 || view.working === 'estacao'
}

/**
 * Whether a map piece is only the place kept for a weather station nobody ordered yet: it is drawn nowhere, so it takes
 * no ground either. What is planted or laid there stays: the owner chooses where the station goes
 * (`stationCandidate`).
 */
export function isEmptySite(piece: Pick<MapPiece, 'piece'>, doc: PlayerDoc): boolean {
  if (repairOfFrame(piece.piece) !== REPAIR_ID.estacao || repairLevelOf(doc, REPAIR_ID.estacao) > 0) return false
  return !doc.builds.some(({ what }) => typeof what === 'object' && what.repair === REPAIR_ID.estacao)
}

/** Whether the farmer may walk across the bridge: only once it is repaired. */
export function isBridgeOpen(levels: RepairsView['levels']): boolean {
  return (levels[REPAIR_ID.ponte] ?? 0) > 0
}

/** No repair done and none running: a new farm, or a room view not received yet. */
export const NO_REPAIRS: RepairsView = { levels: {}, working: null }

/** A room's `repairs` JSON read back (#272); anything unreadable is a farm with no repairs. */
export function parseRepairsView(json: string | undefined): RepairsView {
  if (!json) return NO_REPAIRS
  try {
    const view = JSON.parse(json) as Partial<RepairsView>
    return {
      ...(view.dogPlaque && { dogPlaque: view.dogPlaque }),
      ...(view.dogName && { dogName: view.dogName }),
      ...(view.oven && { oven: view.oven }),
      ...(view.nursery && { nursery: view.nursery }),
      ...(view.mill && { mill: view.mill }),
      ...(view.bench && { bench: view.bench }),
      levels: view.levels ?? {},
      working: view.working ?? null,
      ...(view.workingGarden && { workingGarden: view.workingGarden }),
    }
  } catch {
    return NO_REPAIRS
  }
}
