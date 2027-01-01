import type { GameMap } from '../maps/GameMap'
import type { SiteOccupant } from '../layout/placementFarm'
import type { Biome } from '../account/biomes'
import type { SpotId } from '../fishing/catalogue'
import type { FieldOrigin } from '../farming/garden'
import type { FarmContext } from '../farming/plots'
import { applyTilesToGround, FARM_REFUSAL } from '../farming/plots'
import type { Ground } from '../ground/Ground'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import type { WildSpots } from '../wilds/wildSpots'
import { farmGrowth } from '../seasons/farmGrowth'
import type { AppliedCommand } from './applied'
import { recordDice, replayDice } from './dice'
import { estufaContext, runEstufaCommand } from './estufa'
import { FARM_COMMAND, isCellCommand, type FarmCommand } from './farmCommand'
import { runFarmCommand, type CommandOutcome } from './runFarmCommand'

/** A farm as the rules see it: its owner's doc and its ground, kept in step with each other. */
export interface FarmState {
  interior?: GameMap
  occupants?: Iterable<SiteOccupant>
  doc: PlayerDoc
  ground: Ground
  /** The map's wild pieces (what the player can cut); none on a farm without them. */
  wilds?: WildSpots
  /** Back-left corner of the map's field zone, for fenced garden checks. */
  fieldOrigin?: FieldOrigin
  /** A visitor's farm (#405): their own doc fishing a friend's water, of this biome. */
  waterBiome?: Biome
  /** A public fishing spot, off any farm (#275): the player's own doc fishing there. */
  spot?: SpotId
}

/** The rules' context for a farm at a time: the farm's weather decides growth speed. */
export function farmContext(state: FarmState, now: EpochMs, random?: () => number): FarmContext {
  return {
    interior: state.interior,
    occupants: state.occupants,
    doc: state.doc,
    ground: state.ground,
    now,
    growth: farmGrowth(state.doc),
    random,
    wilds: state.wilds,
    fieldOrigin: state.fieldOrigin,
    waterBiome: state.waterBiome,
    spot: state.spot,
  }
}

/**
 * The server's side: runs a command on the truth with real dice and returns what to stream to the owner. The ground
 * is brought up to `now` first (water dried), as the client does before replaying.
 */
export function executeFarmCommand(
  state: FarmState,
  command: FarmCommand,
  now: EpochMs,
  seq?: number,
  source: () => number = Math.random,
  estufa = false,
): { outcome: CommandOutcome; applied: AppliedCommand } {
  const dice = recordDice(source)
  applyTilesToGround(state.ground, state.doc, now)
  const applied: AppliedCommand = { command, now, rolls: dice.rolls }
  if (estufa) applied.estufa = true
  const outcome = runApplied(farmContext(state, now, dice.random), applied)
  if (seq !== undefined) applied.seq = seq
  return { outcome, applied }
}

/** The client's side: applies what the server applied, with its time and its dice, to a copy of the truth. */
export function replayFarmCommand(state: FarmState, applied: AppliedCommand): CommandOutcome {
  applyTilesToGround(state.ground, state.doc, applied.now)
  return runApplied(farmContext(state, applied.now, replayDice(applied.rolls)), applied)
}

function runApplied(ctx: FarmContext, applied: AppliedCommand): CommandOutcome {
  const { command } = applied
  if (!applied.estufa) return runFarmCommand(ctx, command)
  if (isCellCommand(command)) return runEstufaCommand(ctx, ctx.doc.id, command)
  const room = estufaContext(ctx)
  if (room && isFriendsDoing(command)) return runFarmCommand(room, command)
  return { refusal: FARM_REFUSAL.locked }
}

/** What a visiting friend did to a plot, which the server runs on its owner's doc. */
function isFriendsDoing({ type }: FarmCommand): boolean {
  return type === FARM_COMMAND.robbed || type === FARM_COMMAND.blessed
}
