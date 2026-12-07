import {
  createPlayerDoc,
  FARM_MSG,
  PredictedFarm,
  type AppliedMessage,
  type CharacterLook,
  type FarmerView,
  type CommandOutcome,
  type CorrectMessage,
  type DocMessage,
  type Facing,
  type Ground,
  type PlayerCommand,
  type PlayerDoc,
  type RefusedMessage,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { DEFAULT_FARM } from '../constants/farm'
import { SessionEvents, type FarmSession, type FarmSessionEvents } from '../farm/FarmSession'
import type { GameClock } from '../state/GameClock'
import { PlayerStore } from '../state/PlayerStore'
import { ClockSync } from './ClockSync'
import { PositionReporter } from './PositionReporter'
import { parseLook } from './parseLook'

/** A visitor never works the farm: every intent is refused on the spot (the server would refuse it too). */
const VISITOR_REFUSAL: CommandOutcome = { refusal: 'cannot-till' }

/**
 * Online (M3), on one's own farm: the server decides everything. Intents run at once on a prediction
 * (PredictedFarm) and go to the room; every answer rebuilds the prediction from what the server applied, so the
 * screen always ends on the server's truth. Nothing is saved here.
 */
export class OwnerFarmSession implements FarmSession {
  readonly canWork = true
  readonly store: PlayerStore
  readonly ground: Ground
  private readonly predicted: PredictedFarm
  private readonly pristine: Ground
  private readonly events = new SessionEvents()
  private readonly reporter: PositionReporter

  private constructor(
    private readonly room: Room,
    private readonly clock: GameClock,
    private readonly sync: ClockSync,
    first: DocMessage,
    mapGround: Ground,
  ) {
    this.pristine = mapGround.clone()
    sync.seed(first.serverTime)
    this.predicted = new PredictedFarm(first.doc, mapGround, clock.now())
    this.ground = this.predicted.state.ground
    this.store = new PlayerStore(this.predicted.state.doc, clock, null)
    this.reporter = new PositionReporter(room)
    room.onMessage(FARM_MSG.applied, (message: AppliedMessage) => this.onApplied(message))
    room.onMessage(FARM_MSG.refused, (message: RefusedMessage) => this.onRefused(message))
    room.onMessage(FARM_MSG.correct, (message: CorrectMessage) => this.onCorrect(message))
  }

  /** Waits for the owner's doc (sent on joining), then plays on it. `mapGround` becomes the farm's ground. */
  static start(room: Room, clock: GameClock, mapGround: Ground): Promise<OwnerFarmSession> {
    const sync = new ClockSync(room, clock)
    return new Promise((resolve) => {
      room.onMessage(FARM_MSG.doc, (first: DocMessage) => {
        resolve(new OwnerFarmSession(room, clock, sync, first, mapGround))
      })
      // Answers sent before the doc are already in it.
      room.onMessage(FARM_MSG.applied, () => undefined)
    })
  }

  get pendingCommands(): number {
    return this.predicted.pendingCount
  }

  run(command: PlayerCommand): CommandOutcome {
    this.reporter.flush()
    const { outcome, seq } = this.predicted.run(command, this.clock.now())
    if (seq === null) return outcome
    this.room.send(FARM_MSG.command, { seq, command })
    this.store.changed()
    return outcome
  }

  /** The server ticks the owner (rested XP, the box); its answers arrive as applied commands. */
  settle(): void {}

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

  private onApplied(message: AppliedMessage): void {
    const confirmation = this.predicted.confirm(message)
    this.store.changed()
    if (confirmation.changedCells.length > 0) this.events.emit('cellsChanged', confirmation.changedCells)
    if (confirmation.outcome.paid) this.events.emit('paid', confirmation.outcome.paid)
  }

  private onRefused(message: RefusedMessage): void {
    this.sync.seed(message.serverTime)
    const cells = this.predicted.reset(message.doc, this.pristine, this.clock.now(), message.seq)
    this.store.changed()
    if (cells.length > 0) this.events.emit('cellsChanged', cells)
  }

  private onCorrect(message: CorrectMessage): void {
    this.reporter.corrected(message)
    this.events.emit('corrected', message)
  }
}

/** Online, visiting someone's farm (dev only in M3): walking only; the farm is drawn from the room's plots. */
export class VisitorFarmSession implements FarmSession {
  readonly canWork = false
  readonly pendingCommands = 0
  readonly store: PlayerStore
  private readonly events = new SessionEvents()
  private readonly reporter: PositionReporter
  private readonly sync: ClockSync

  private constructor(
    private readonly room: Room,
    clock: GameClock,
    readonly ground: Ground,
    look: CharacterLook,
  ) {
    this.sync = new ClockSync(room, clock)
    // The HUD reads a doc; a visitor's own doc is not on this farm, so it shows a blank one with their look (dev only).
    this.store = new PlayerStore(blankDoc(clock.now(), look), clock, null)
    this.reporter = new PositionReporter(room)
    room.onMessage(FARM_MSG.correct, (message: CorrectMessage) => {
      this.reporter.corrected(message)
      this.events.emit('corrected', message)
    })
  }

  /** Waits for the room's first state (the visitor's own farmer, with their look), then walks on the farm. */
  static start(room: Room, clock: GameClock, ground: Ground): Promise<VisitorFarmSession> {
    const mine = (state: unknown) => (state as { farmers?: Map<string, FarmerView> }).farmers?.get(room.sessionId)
    const begin = (view: FarmerView) => new VisitorFarmSession(room, clock, ground, parseLook(view.look))
    const now = mine(room.state)
    if (now) return Promise.resolve(begin(now))
    return new Promise((resolve) => {
      const wait = (state: unknown) => {
        const view = mine(state)
        if (!view) return
        room.onStateChange.remove(wait)
        resolve(begin(view))
      }
      room.onStateChange(wait)
    })
  }

  run(): CommandOutcome {
    return VISITOR_REFUSAL
  }

  settle(): void {}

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

function blankDoc(now: number, look: CharacterLook): PlayerDoc {
  return createPlayerDoc({
    id: '',
    look,
    farm: { ...DEFAULT_FARM, world: { x: 0, y: 0 } },
    spawn: { mapId: '', x: 0, y: 0 },
    now,
  })
}
