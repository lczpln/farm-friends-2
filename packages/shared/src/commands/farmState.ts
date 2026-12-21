import type { GameMap } from '../maps/GameMap'
import type { SiteOccupant } from '../layout/placement'
import type { Biome } from '../account/biomes'
import type { FieldOrigin } from '../farming/garden'
import type { FarmContext } from '../farming/plots'
import { applyTilesToGround } from '../farming/plots'
import type { Ground } from '../ground/Ground'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import type { WildSpots } from '../wilds/wildSpots'
import { seasonGrowth } from '../seasons/seasonGrowth'
import type { AppliedCommand } from './applied'
import { recordDice, replayDice } from './dice'
import type { FarmCommand } from './farmCommand'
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
}

/** The rules' context for a farm at a time: the farm's seasons decide growth speed. */
export function farmContext(state: FarmState, now: EpochMs, random?: () => number): FarmContext {
  return {
    interior: state.interior,
    occupants: state.occupants,
    doc: state.doc,
    ground: state.ground,
    now,
    growth: seasonGrowth(state.doc.farm.biome),
    random,
    wilds: state.wilds,
    fieldOrigin: state.fieldOrigin,
    waterBiome: state.waterBiome,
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
): { outcome: CommandOutcome; applied: AppliedCommand } {
  const dice = recordDice(source)
  applyTilesToGround(state.ground, state.doc, now)
  const outcome = runFarmCommand(farmContext(state, now, dice.random), command)
  const applied: AppliedCommand = { command, now, rolls: dice.rolls }
  if (seq !== undefined) applied.seq = seq
  return { outcome, applied }
}

/** The client's side: applies what the server applied, with its time and its dice, to a copy of the truth. */
export function replayFarmCommand(state: FarmState, applied: AppliedCommand): CommandOutcome {
  applyTilesToGround(state.ground, state.doc, applied.now)
  return runFarmCommand(farmContext(state, applied.now, replayDice(applied.rolls)), applied.command)
}
