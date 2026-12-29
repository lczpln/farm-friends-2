import {
  FARM_MSG,
  isVisitorCommand,
  type Biome,
  type CommandOutcome,
  type CorrectMessage,
  type DocMessage,
  type FarmRoomView,
  type Facing,
  type FieldOrigin,
  type Ground,
  type PlayerCommand,
  type Vec2,
  type WildSpots,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { SessionEvents, type FarmSession, type FarmSessionEvents, type SessionOutcome } from '../farm/FarmSession'
import type { GameClock } from '../state/GameClock'
import type { PlayerStore } from '../state/PlayerStore'
import { ClockSync } from './ClockSync'
import { onRoomMessage } from './onRoomMessage'
import { PositionReporter } from './PositionReporter'
import { PredictedPlay } from './PredictedPlay'
import { sendIfOpen } from './sendIfOpen'
import { waitForDoc } from './roomLoad'

/** A visitor works nothing on a friend's farm but fishing (#405): everything else is refused on the spot. */
const VISITOR_REFUSAL: CommandOutcome = { refusal: 'cannot-till' }

/** On one's own farm: the owner's doc and the farm's ground, played through the room (PredictedPlay). */
export class OwnerFarmSession implements FarmSession {
  readonly canWork = true
  readonly visitedFarm = null
  readonly biome: string
  private readonly play: PredictedPlay
  private readonly events = new SessionEvents()
  private readonly reporter: PositionReporter

  private constructor(
    private readonly room: Room,
    clock: GameClock,
    private readonly sync: ClockSync,
    first: DocMessage,
    mapGround: Ground,
    readonly wilds: WildSpots,
    readonly fieldOrigin?: FieldOrigin,
  ) {
    this.reporter = new PositionReporter(room)
    this.play = new PredictedPlay(room, clock, sync, this.reporter, this.events, first, {
      ground: mapGround,
      drawsGround: true,
      wilds,
      fieldOrigin,
    })
    this.biome = first.doc.farm.biome
    onRoomMessage<CorrectMessage>(room, FARM_MSG.correct, (message) => this.onCorrect(message))
  }

  enterArea: NonNullable<FarmSession['enterArea']> = (location, interior) => this.play.enterArea(location, interior)
  get store(): PlayerStore {
    return this.play.store
  }

  get ground(): Ground {
    return this.play.ground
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
    return this.play.pendingCount
  }

  run(command: PlayerCommand): SessionOutcome {
    return this.play.run(command)
  }

  setsAbout(command: PlayerCommand): void {
    sendIfOpen(this.room, FARM_MSG.setsAbout, command)
  }

  reportPosition(position: Vec2, facing: Facing, moving: boolean): void {
    this.reporter.report(position, facing, moving)
  }

  tellPosition(position: Vec2, facing: Facing): void {
    this.reporter.tell(position, facing)
  }

  on<K extends keyof FarmSessionEvents>(name: K, listener: FarmSessionEvents[K]): void {
    this.events.on(name, listener)
  }

  close(): void {
    this.sync.stop()
    void this.room.leave()
  }

  private onCorrect(message: CorrectMessage): void {
    this.reporter.corrected(message)
    this.events.emit('corrected', message)
  }
}

/**
 * Visiting a friend's farm: the farm is drawn from the room's plots and walked; the visitor works nothing on it but
 * fishing its water (#405), which plays their own doc (HUD, bag) through the room, on a ground of its own so their
 * farm never shows on the friend's.
 */
export class VisitorFarmSession implements FarmSession {
  readonly canWork = false
  private readonly play: PredictedPlay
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
    this.reporter = new PositionReporter(room)
    this.play = new PredictedPlay(room, clock, sync, this.reporter, this.events, own, {
      ground: ground.clone(),
      drawsGround: false,
      waterBiome: (this.roomView.biome || own.doc.farm.biome) as Biome,
    })
    onRoomMessage<CorrectMessage>(room, FARM_MSG.correct, (message) => {
      this.reporter.corrected(message)
      this.events.emit('corrected', message)
    })
  }

  get store(): PlayerStore {
    return this.play.store
  }

  get pendingCommands(): number {
    return this.play.pendingCount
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
    return this.roomView.biome || this.play.store.doc.farm.biome
  }

  get visitedFarm(): string {
    return this.roomView.farmName ?? ''
  }

  private get roomView(): Partial<FarmRoomView> {
    return this.room.state as Partial<FarmRoomView>
  }

  run(command: PlayerCommand): SessionOutcome {
    return isVisitorCommand(command) ? this.play.run(command) : VISITOR_REFUSAL
  }

  reportPosition(position: Vec2, facing: Facing, moving: boolean): void {
    this.reporter.report(position, facing, moving)
  }

  tellPosition(position: Vec2, facing: Facing): void {
    this.reporter.tell(position, facing)
  }

  on<K extends keyof FarmSessionEvents>(name: K, listener: FarmSessionEvents[K]): void {
    this.events.on(name, listener)
  }

  close(): void {
    this.sync.stop()
    void this.room.leave()
  }
}
