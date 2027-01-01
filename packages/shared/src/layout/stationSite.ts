import { PLACED_BUILDS, type PlannedBuildId } from '../constants/construction'
import { REPAIR_ID, REPAIRS, type RepairId } from '../constants/repairs'
import { checkPlacedBuild } from '../coop/construction'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import type { Vec2 } from '../iso/vector'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { repairOfFrame } from '../repairs/repairPieces'
import { checkOrderRepair, orderRepair, REPAIR_REFUSAL, repairLevelOf, type RepairRefusal } from '../repairs/repairs'
import { pieceOf, snappedPosition } from './layout'
import { checkPlacement } from './placement'
import type { PlacementFarm } from './placementFarm'
import { PLACEMENT_REFUSAL } from './placementRefusal'

/** Whether the next order of this repair is the first weather station, whose place the owner chooses. */
export function isFirstStation(doc: PlayerDoc, repair: RepairId): boolean {
  return repair === REPAIR_ID.estacao && repairLevelOf(doc, repair) === 0
}

const STATION_REFUSAL: Readonly<Partial<Record<RepairRefusal, FarmRefusal>>> = {
  [REPAIR_REFUSAL.level]: FARM_REFUSAL.locked,
  [REPAIR_REFUSAL.busy]: FARM_REFUSAL.workBusy,
  [REPAIR_REFUSAL.coins]: FARM_REFUSAL.notEnoughMoney,
}

/** The réis paid as the place is confirmed. */
export function plannedPrice(what: PlannedBuildId): number {
  return what === REPAIR_ID.estacao ? REPAIRS[what][0]!.reis : PLACED_BUILDS[what].reis
}

/** Why the work cannot be planned or paid now, wherever it is going to stand; null when it can. */
export function checkPlannedBuild(doc: PlayerDoc, what: PlannedBuildId): FarmRefusal | null {
  if (what !== REPAIR_ID.estacao) return checkPlacedBuild(doc, what)
  if (!isFirstStation(doc, what)) return FARM_REFUSAL.locked
  const refusal = checkOrderRepair(doc, what, true)
  return refusal && (STATION_REFUSAL[refusal] ?? FARM_REFUSAL.notEnoughItems)
}

/** The weather station at the spot nearest to `wanted`, checked as if it already stood there; undefined with no map. */
export function stationCandidate(farm: PlacementFarm, wanted: Vec2, check = checkPlacement) {
  const { map } = farm.wilds
  const drawn = map?.pieces.find((piece) => repairOfFrame(piece.piece) === REPAIR_ID.estacao)
  if (!map || !drawn) return undefined
  const ref = { map: drawn.id }
  const position = snappedPosition(drawn, wanted, map)
  const built = { ...farm.doc, repairs: { ...farm.doc.repairs, [REPAIR_ID.estacao]: 1 } }
  const refusal = check({ ...farm, doc: built }, ref, position)
  const piece = pieceOf(map, { ...farm.doc.layout, moved: { [drawn.id]: position } }, ref)!
  return { ref, piece, refusal }
}

/** Orders the first station where the owner showed: it is paid now and its work starts. */
export function confirmStation(farm: PlacementFarm, wanted: Vec2, now: EpochMs): FarmRefusal | null {
  const { doc } = farm
  const site = stationCandidate(farm, wanted)
  const refusal = (site ? site.refusal : PLACEMENT_REFUSAL.occupied) ?? checkPlannedBuild(doc, REPAIR_ID.estacao)
  if (!site || refusal) return refusal
  orderRepair(doc, REPAIR_ID.estacao, now, true)
  doc.layout.moved[site.ref.map] = site.piece.position
  return null
}
