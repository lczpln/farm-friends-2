import { REPAIR_ID } from '../constants/repairs'
import { NORMAL_GROWTH } from '../farming/growth'
import { applyTilesToGround, FARM_REFUSAL, isEstufaPlot, type FarmContext } from '../farming/plots'
import { Ground } from '../ground/Ground'
import { ESTUFA_SIDES, type EstufaSide } from '../maps/mapIds'
import type { PlayerDoc } from '../player/PlayerDoc'
import { repairLevelOf } from '../repairs/repairs'
import { isCellCommand, type CellTargetCommand } from './farmCommand'
import { runFarmCommand, type CommandOutcome } from './runFarmCommand'

/** Only completed repairs count. Coordinates stay fixed as each new row and column opens. */
export function estufaSideOf(doc: PlayerDoc): EstufaSide | 0 {
  const level = repairLevelOf(doc, REPAIR_ID.estufa)
  return ESTUFA_SIDES[level - 1] ?? 0
}

/** A separate ground and climate, sharing the owner's inventory, energy, XP and theft counters.
 * Rebuild on entry or upgrade. No outdoor field origin, rain, wilds or seasonal slowdown. */
export function estufaContext(farm: FarmContext): (FarmContext & { estufaSide: number }) | undefined {
  const side = estufaSideOf(farm.doc)
  if (!side) return
  const ground = new Ground(farm.ground.tileset, side + 2, side + 3)
  applyTilesToGround(ground, { tiles: farm.doc.estufa ?? {} }, farm.now)
  return { doc: farm.doc, ground, estufaSide: side, now: farm.now, random: farm.random, growth: NORMAL_GROWTH }
}

/** The caller still verifies the actor's room and reach. Visitors use the normal theft rules separately. */
export function runEstufaCommand(farm: FarmContext, actorId: string, command: CellTargetCommand): CommandOutcome {
  if (actorId !== farm.doc.id || !isCellCommand(command)) return { refusal: FARM_REFUSAL.locked }
  const ctx = estufaContext(farm)
  if (!ctx) return { refusal: FARM_REFUSAL.locked }
  if (!isEstufaPlot(ctx.estufaSide, command.u, command.v)) return { refusal: FARM_REFUSAL.outsideGarden }
  return runFarmCommand(ctx, command)
}
