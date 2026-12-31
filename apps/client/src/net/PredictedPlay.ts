import {
  FARM_COMMAND,
  BREJO_MSG,
  type BrejoGathered,
  BREJO_SPOT,
  FARM_MSG,
  HORSE_MSG,
  PredictedFarm,
  type AppliedMessage,
  type Biome,
  type DocMessage,
  type FieldOrigin,
  type Ground,
  type GroundCell,
  type HorseReply,
  type PlayerCommand,
  type RefusedMessage,
  type SpotId,
  type WildSpots,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type { SessionEvents, SessionOutcome } from '../farm/FarmSession'
import type { GameClock } from '../state/GameClock'
import { PlayerStore } from '../state/PlayerStore'
import type { ClockSync } from './ClockSync'
import { onRoomMessage } from './onRoomMessage'
import type { PositionReporter } from './PositionReporter'
import { sendIfOpen } from './sendIfOpen'

/** Where a player's own doc is played and what it plays against. */
export interface PredictedPlayWorld {
  /** The map's ground: the prediction keeps it in step with the doc's plots, or a copy of it (`drawsGround`). */
  ground: Ground
  /**
   * Whether that ground is the player's own farm, drawn on screen: only then does it take the doc's plots, and are its
   * changed cells told to the scene. Any other map's is left alone, or the garden would show up on it.
   */
  drawsGround: boolean
  wilds?: WildSpots
  fieldOrigin?: FieldOrigin
  /** A visitor's prediction (#405): their own doc fishing the visited farm's water, of this biome. */
  waterBiome?: Biome
  /** A public fishing spot off any farm (the Rio da estrada, #275): their own doc fishing there. */
  spot?: SpotId
}

/**
 * The player's own doc, played through the room: the server decides everything. Intents run at once on a prediction
 * (PredictedFarm) and go to the room; every answer rebuilds the prediction from what the server applied, so the
 * screen always ends on the server's truth. Nothing is saved here. After a dropped connection comes back on the same
 * seat, the server sends the doc again with the last command it took, and the commands after it are sent again.
 * The owner plays their farm with it; a visitor their fishing on a friend's farm (#405).
 */
export class PredictedPlay {
  readonly store: PlayerStore
  enterArea: PredictedFarm['enterArea'] = (location, interior) => this.predicted.enterArea(location, interior)
  private readonly predicted: PredictedFarm
  private readonly pristine: Ground
  /** The seat dropped: commands wait (kept as pending) until the server's doc says where to resume from. */
  private awaitingDoc = false

  constructor(
    private readonly room: Room,
    private readonly clock: GameClock,
    private readonly sync: ClockSync,
    private readonly reporter: PositionReporter,
    private readonly events: SessionEvents,
    first: DocMessage,
    private readonly world: PredictedPlayWorld,
  ) {
    const { wilds, fieldOrigin, waterBiome, spot } = world
    const ground = world.drawsGround ? world.ground : world.ground.clone()
    this.pristine = ground.clone()
    sync.seed(first.serverTime)
    this.predicted = new PredictedFarm(first.doc, ground, clock.now(), wilds, fieldOrigin, waterBiome, spot)
    this.store = new PlayerStore(this.predicted.state.doc, clock)
    room.onDrop(() => {
      this.awaitingDoc = true
    })
    if (spot === BREJO_SPOT) onRoomMessage<BrejoGathered>(room, BREJO_MSG.gathered, (message) => this.onDoc(message))
    onRoomMessage<DocMessage>(room, FARM_MSG.doc, (message) => this.onDoc(message))
    onRoomMessage<AppliedMessage>(room, FARM_MSG.applied, (message) => this.onApplied(message))
    onRoomMessage<RefusedMessage>(room, FARM_MSG.refused, (message) => this.onRefused(message))
    onRoomMessage<HorseReply>(room, HORSE_MSG.result, ({ horses }) => this.predicted.keepHorses(horses))
  }

  /** The predicted ground (the one given, kept in step, when it is the one on screen). */
  get ground(): Ground {
    return this.predicted.state.ground
  }

  get pendingCount(): number {
    return this.predicted.pendingCount
  }

  run(command: PlayerCommand): SessionOutcome {
    this.reporter.flush()
    const { outcome, seq } = this.predicted.run(command, this.clock.now())
    if (seq === null) return outcome
    // While the seat is down the command only waits: the server takes them in order, so a later one must not
    // arrive before the ones lost with the connection (onDoc sends them all again, in order).
    if (!this.awaitingDoc) sendIfOpen(this.room, FARM_MSG.command, { seq, command })
    this.store.changed()
    return { ...outcome, seq }
  }

  /**
   * Back on the seat after a drop (or a doc the server sent on its own, a theft's): start again from the server's doc
   * and send what it never took. The steps walked while away were lost too, so where the farmer stands goes first: the
   * server judges reach on it, and the doc can arrive before the next frame reports it.
   */
  private onDoc(message: DocMessage): void {
    this.awaitingDoc = false
    this.sync.seed(message.serverTime)
    const cells = this.predicted.reset(message.doc, this.pristine, this.clock.now(), message.answeredSeq)
    this.reporter.forget()
    this.reporter.flush()
    for (const { seq, command } of this.predicted.unanswered) sendIfOpen(this.room, FARM_MSG.command, { seq, command })
    this.store.changed()
    this.cellsChanged(cells)
    this.events.emit('resynced', message.answeredSeq)
  }

  private onApplied(message: AppliedMessage): void {
    const confirmation = this.predicted.confirm(message)
    this.store.changed()
    this.cellsChanged(confirmation.changedCells, message.command.type === FARM_COMMAND.tick)
    if (confirmation.outcome.paid) this.events.emit('paid', confirmation.outcome.paid)
    if (confirmation.outcome.nest !== undefined) this.events.emit('nested')
    if (message.seq !== undefined) this.events.emit('answered', message.command, confirmation.outcome, message.seq)
  }

  private onRefused(message: RefusedMessage): void {
    const command = this.predicted.unanswered.find((entry) => entry.seq === message.seq)?.command
    this.sync.seed(message.serverTime)
    const cells = this.predicted.reset(message.doc, this.pristine, this.clock.now(), message.seq)
    this.store.changed()
    this.cellsChanged(cells)
    this.events.emit('refused', message.refusal, command, message.seq)
  }

  private cellsChanged(cells: readonly GroundCell[], byWeather = false): void {
    if (this.world.drawsGround && cells.length > 0) this.events.emit('cellsChanged', cells, byWeather)
  }
}
