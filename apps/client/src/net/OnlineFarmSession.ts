import {
  FARM_MSG,
  PredictedFarm,
  type AppliedMessage,
  type CommandOutcome,
  type CorrectMessage,
  type DocMessage,
  type FarmRoomView,
  type Facing,
  type FieldOrigin,
  type Ground,
  type PlayerCommand,
  type RefusedMessage,
  type Vec2,
  type WildSpots,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { SessionEvents, type FarmSession, type FarmSessionEvents } from '../farm/FarmSession'
import type { GameClock } from '../state/GameClock'
import { PlayerStore } from '../state/PlayerStore'
import { ClockSync } from './ClockSync'
import { onRoomMessage } from './onRoomMessage'
import { PositionReporter } from './PositionReporter'
import { waitForDoc } from './roomLoad'
import { sendIfOpen } from './sendIfOpen'

/** A visitor never works the farm: every intent is refused on the spot (the server would refuse it too). */
const VISITOR_REFUSAL: CommandOutcome = { refusal: 'cannot-till' }

/**
 * On one's own farm: the server decides everything. Intents run at once on a prediction
 * (PredictedFarm) and go to the room; every answer rebuilds the prediction from what the server applied, so the
 * screen always ends on the server's truth. Nothing is saved here. After a dropped connection comes back on the same
 * seat, the server sends the doc again with the last command it took, and the commands after it are sent again.
 */
export class OwnerFarmSession implements FarmSession {
  readonly canWork = true
  readonly visitedFarm = null
  readonly biome: string
  readonly store: PlayerStore
  readonly ground: Ground
  private readonly predicted: PredictedFarm
  private readonly pristine: Ground
  private readonly events = new SessionEvents()
  private readonly reporter: PositionReporter
  /** The seat dropped: commands wait (kept as pending) until the server's doc says where to resume from. */
  private awaitingDoc = false

  private constructor(
    private readonly room: Room,
    private readonly clock: GameClock,
    private readonly sync: ClockSync,
    first: DocMessage,
    mapGround: Ground,
    readonly wilds: WildSpots,
    readonly fieldOrigin?: FieldOrigin,
  ) {
    this.pristine = mapGround.clone()
    sync.seed(first.serverTime)
    this.predicted = new PredictedFarm(first.doc, mapGround, clock.now(), wilds, fieldOrigin)
    this.ground = this.predicted.state.ground
    this.store = new PlayerStore(this.predicted.state.doc, clock)
    this.biome = first.doc.farm.biome
    this.reporter = new PositionReporter(room)
    room.onDrop(() => {
      this.awaitingDoc = true
    })
    onRoomMessage<DocMessage>(room, FARM_MSG.doc, (message) => this.onDoc(message))
    onRoomMessage<AppliedMessage>(room, FARM_MSG.applied, (message) => this.onApplied(message))
    onRoomMessage<RefusedMessage>(room, FARM_MSG.refused, (message) => this.onRefused(message))
    onRoomMessage<CorrectMessage>(room, FARM_MSG.correct, (message) => this.onCorrect(message))
  }

  /** Waits for the owner's doc (sent on joining), then plays on it. `mapGround` becomes the farm's ground. */
  static async start(
    room: Room,
    clock: GameClock,
    mapGround: Ground,
    wilds: WildSpots,
    fieldOrigin?: FieldOrigin,
  ): Promise<OwnerFarmSession> {
    const sync = new ClockSync(room, clock)
    // Answers sent before the doc are already in it.
    const stopApplied = onRoomMessage(room, FARM_MSG.applied, () => undefined)
    try {
      const first = await waitForDoc(room)
      return new OwnerFarmSession(room, clock, sync, first, mapGround, wilds, fieldOrigin)
    } catch (error) {
      sync.stop()
      void room.leave()
      throw error
    } finally {
      stopApplied()
    }
  }

  get pendingCommands(): number {
    return this.predicted.pendingCount
  }

  run(command: PlayerCommand): CommandOutcome {
    this.reporter.flush()
    const { outcome, seq } = this.predicted.run(command, this.clock.now())
    if (seq === null) return outcome
    // While the seat is down the command only waits: the server takes them in order, so a later one must not
    // arrive before the ones lost with the connection (onDoc sends them all again, in order).
    if (!this.awaitingDoc) sendIfOpen(this.room, FARM_MSG.command, { seq, command })
    this.store.changed()
    return outcome
  }

  reportPosition(position: Vec2, facing: Facing, moving: boolean): void {
    this.reporter.report(position, facing, moving)
  }

  on<K extends keyof FarmSessionEvents>(name: K, listener: FarmSessionEvents[K]): void {
    this.events.on(name, listener)
  }

  close(): void {
    this.sync.stop()
    void this.room.leave()
  }

  /**
   * Back on the seat after a drop: start again from the server's doc and send what it never took. The steps walked
   * while away were lost too, so where the farmer stands goes first: the server judges reach on it, and the doc can
   * arrive before the next frame reports it.
   */
  private onDoc(message: DocMessage): void {
    this.awaitingDoc = false
    this.sync.seed(message.serverTime)
    const cells = this.predicted.reset(message.doc, this.pristine, this.clock.now(), message.answeredSeq)
    this.reporter.forget()
    this.reporter.flush()
    for (const { seq, command } of this.predicted.unanswered) sendIfOpen(this.room, FARM_MSG.command, { seq, command })
    this.store.changed()
    if (cells.length > 0) this.events.emit('cellsChanged', cells)
  }

  private onApplied(message: AppliedMessage): void {
    const confirmation = this.predicted.confirm(message)
    this.store.changed()
    if (confirmation.changedCells.length > 0) this.events.emit('cellsChanged', confirmation.changedCells)
    if (confirmation.outcome.paid) this.events.emit('paid', confirmation.outcome.paid)
    if (confirmation.ownCommand) this.events.emit('answered', message.command, confirmation.outcome)
  }

  private onRefused(message: RefusedMessage): void {
    this.sync.seed(message.serverTime)
    const cells = this.predicted.reset(message.doc, this.pristine, this.clock.now(), message.seq)
    this.store.changed()
    if (cells.length > 0) this.events.emit('cellsChanged', cells)
    this.events.emit('refused', message.refusal)
  }

  private onCorrect(message: CorrectMessage): void {
    this.reporter.corrected(message)
    this.events.emit('corrected', message)
  }
}

/**
 * Online, visiting someone's farm (dev only in M3): walking only; the farm is drawn from the room's plots. The HUD
 * and the bag show the visitor's own doc, which the server sends on joining.
 */
export class VisitorFarmSession implements FarmSession {
  readonly canWork = false
  readonly pendingCommands = 0
  readonly store: PlayerStore
  private readonly events = new SessionEvents()
  private readonly reporter: PositionReporter

  private constructor(
    private readonly room: Room,
    private readonly sync: ClockSync,
    clock: GameClock,
    readonly ground: Ground,
    readonly wilds: WildSpots,
    own: DocMessage,
  ) {
    sync.seed(own.serverTime)
    this.store = new PlayerStore(own.doc, clock)
    this.reporter = new PositionReporter(room)
    onRoomMessage<CorrectMessage>(room, FARM_MSG.correct, (message) => {
      this.reporter.corrected(message)
      this.events.emit('corrected', message)
    })
    // The visitor's own doc again: after a reconnect, or a unit taken from a friend's plot (#191).
    onRoomMessage<DocMessage>(room, FARM_MSG.doc, (message) => {
      Object.assign(this.store.doc, message.doc)
      this.store.changed()
    })
  }

  /** Waits for the visitor's own doc (sent on joining), then walks on the farm. */
  static async start(room: Room, clock: GameClock, ground: Ground, wilds: WildSpots): Promise<VisitorFarmSession> {
    const sync = new ClockSync(room, clock)
    try {
      const own = await waitForDoc(room)
      return new VisitorFarmSession(room, sync, clock, ground, wilds, own)
    } catch (error) {
      sync.stop()
      void room.leave()
      throw error
    }
  }

  /** The visited farm's biome, from the room (the visitor's own doc holds their own farm's). */
  get biome(): string {
    return this.roomView.biome || this.store.doc.farm.biome
  }

  get visitedFarm(): string {
    return this.roomView.farmName ?? ''
  }

  private get roomView(): Partial<FarmRoomView> {
    return this.room.state as Partial<FarmRoomView>
  }

  run(): CommandOutcome {
    return VISITOR_REFUSAL
  }

  reportPosition(position: Vec2, facing: Facing, moving: boolean): void {
    this.reporter.report(position, facing, moving)
  }

  on<K extends keyof FarmSessionEvents>(name: K, listener: FarmSessionEvents[K]): void {
    this.events.on(name, listener)
  }

  close(): void {
    this.sync.stop()
    void this.room.leave()
  }
}
