import { removeStarterSoil } from '../layout/gardenLayout'
import type { GameMap } from '../maps/GameMap'
import type { Biome } from '../account/biomes'
import type { SpotId } from '../fishing/catalogue'
import type { Ground, GroundCell } from '../ground/Ground'
import { cloneDoc, type EpochMs, type PlayerDoc } from '../player/PlayerDoc'
import type { AppliedCommand } from './applied'
import { INTERIOR_MAP } from '../maps/mapIds'
import { runEstufaCommand } from './estufa'
import { isCellCommand, type PlayerCommand } from './farmCommand'
import { farmContext, replayFarmCommand, type FarmState } from './farmState'
import { runFarmCommand, type CommandOutcome } from './runFarmCommand'
import type { FieldOrigin } from '../farming/garden'
import { applyTilesToGround } from '../farming/plots'
import type { WildSpots } from '../wilds/wildSpots'

/**
 * Dice for commands the server has not answered yet: a roll of 1 never wins a star, so a predicted harvest shows
 * plain quality until the server's roll arrives. Prediction never decides a random outcome.
 */
const PENDING_DICE = () => 1

/** A command sent and not answered yet, as it went to the server. */
export interface PendingCommand {
  seq: number
  command: PlayerCommand
  estufa?: boolean
  now: EpochMs
}

/** What the confirmed command did, and which ground cells the predicted farm redrew. */
export interface Confirmation {
  outcome: CommandOutcome
  /** Whether this client sent the command (its own sequence number came back). */
  ownCommand: boolean
  changedCells: GroundCell[]
}

/**
 * The owner's farm on the client while online (M3). The server decides everything; the client keeps:
 * - `confirmed`: the server's doc and ground, changed only by commands the server applied (AppliedCommand, same time
 *   and dice), so it equals the server's truth;
 * - `state`: confirmed plus the commands sent and not yet answered, run again on top. This is what the player sees.
 * Every answer rebuilds `state` from `confirmed`, so a refused or different result corrects the screen.
 * `state.doc` keeps its identity (rebuilt in place) so views holding it stay valid.
 */
export class PredictedFarm {
  readonly state: FarmState
  private readonly confirmed: FarmState
  private readonly previousGround: Ground
  private pending: PendingCommand[] = []
  private nextSeq = 1

  /**
   * `waterBiome`: a visitor's prediction (#405), their own doc fishing a friend's water of that biome. `spot`: the
   * player's own doc fishing a public spot (#275).
   */
  constructor(
    serverDoc: PlayerDoc,
    mapGround: Ground,
    now: EpochMs,
    wilds?: WildSpots,
    fieldOrigin?: FieldOrigin,
    waterBiome?: Biome,
    spot?: SpotId,
  ) {
    const confirmedGround = mapGround.clone()
    this.confirmed = { doc: cloneDoc(serverDoc), ground: confirmedGround, wilds, fieldOrigin, waterBiome, spot }
    removeStarterSoil(confirmedGround, this.confirmed.doc.layout)
    applyTilesToGround(confirmedGround, this.confirmed.doc, now)
    this.state = { doc: cloneDoc(this.confirmed.doc), ground: mapGround, wilds, fieldOrigin, waterBiome, spot }
    mapGround.copyFrom(confirmedGround)
    this.previousGround = mapGround.clone()
  }

  /** Area travel is acknowledged separately from the farm command stream. */
  enterArea(location: PlayerDoc['location'], interior?: GameMap) {
    for (const farm of [this.confirmed, this.state]) {
      farm.doc.location = { ...location }
      farm.interior = interior
    }
  }

  /** The player's horses are told by the room, never by the farm's commands (#888). */
  keepHorses(horses: PlayerDoc['horses']): void {
    for (const { doc } of [this.confirmed, this.state]) doc.horses = cloneDoc(horses)
  }

  get pendingCount(): number {
    return this.pending.length
  }

  /** Commands sent and not answered yet, oldest first (to send again after a reconnect). */
  get unanswered(): readonly PendingCommand[] {
    return this.pending
  }

  /**
   * Runs a player's command on the predicted farm. Returns its outcome and, when the rules allowed it, the sequence
   * number to send it with (a refused command is not sent: nothing would change).
   */
  run(command: PlayerCommand, now: EpochMs): { outcome: CommandOutcome; seq: number | null } {
    const estufa = this.state.doc.location.mapId === INTERIOR_MAP.estufa && isCellCommand(command)
    const outcome = this.predict(command, now, estufa)
    if (outcome.refusal) return { outcome, seq: null }
    const seq = this.nextSeq++
    this.pending.push(estufa ? { seq, command, now, estufa } : { seq, command, now })
    return { outcome, seq }
  }

  /** The server applied a command (this player's or its own): apply it to the truth and rebuild the prediction. */
  confirm(applied: AppliedCommand): Confirmation {
    const outcome = replayFarmCommand(this.confirmed, applied)
    const ownCommand = applied.seq !== undefined
    if (ownCommand) this.pending = this.pending.filter((p) => p.seq > applied.seq!)
    return { outcome, ownCommand, changedCells: this.rebuild() }
  }

  /**
   * The server sent its whole doc: on joining, on reconnecting, or with the answer to a command it refused (the
   * prediction had drifted from the truth). Starts again from it; commands sent after `answeredSeq` stay predicted
   * on top (the doc already holds the rest).
   */
  reset(serverDoc: PlayerDoc, mapGround: Ground, now: EpochMs, answeredSeq = Number.POSITIVE_INFINITY): GroundCell[] {
    this.confirmed.doc = cloneDoc(serverDoc)
    this.confirmed.ground.copyFrom(mapGround)
    removeStarterSoil(this.confirmed.ground, this.confirmed.doc.layout)
    applyTilesToGround(this.confirmed.ground, this.confirmed.doc, now)
    this.pending = this.pending.filter((p) => p.seq > answeredSeq)
    return this.rebuild()
  }

  // A visitor may walk into a building preview. Reserve neither money nor materials before the server accepts it.
  private predict(command: PlayerCommand, now: EpochMs, estufa = false): CommandOutcome {
    if (command.type === 'construir' && command.position) return { refusal: null }
    const ctx = farmContext(this.state, now, PENDING_DICE)
    if (estufa && isCellCommand(command)) return runEstufaCommand(ctx, ctx.doc.id, command)
    return runFarmCommand(ctx, command)
  }

  private rebuild(): GroundCell[] {
    this.previousGround.copyFrom(this.state.ground)
    replaceContents(this.state.doc, cloneDoc(this.confirmed.doc))
    this.state.ground.copyFrom(this.confirmed.ground)
    for (const p of this.pending) this.predict(p.command, p.now, p.estufa)
    return this.state.ground.cellsChangedFrom(this.previousGround)
  }
}

/** Makes `target` hold exactly `source`'s fields, keeping the target object itself. */
function replaceContents(target: PlayerDoc, source: PlayerDoc): void {
  const loose = target as unknown as Record<string, unknown>
  for (const key of Object.keys(loose)) delete loose[key]
  Object.assign(target, source)
}
