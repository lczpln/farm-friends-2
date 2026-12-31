import {
  FARM_MSG,
  isVisitorCommand,
  type Biome,
  type CommandOutcome,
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
import type { ClockSync } from './ClockSync'
import type { PositionReporter } from './PositionReporter'
import { PredictedPlay } from './PredictedPlay'
import { sendIfOpen } from './sendIfOpen'

/** A visitor works nothing on a friend's farm but fishing (#405): everything else is refused on the spot. */
const VISITOR_REFUSAL: CommandOutcome = { refusal: 'cannot-till' }

/** On one's own farm: the owner's doc and the farm's ground, played through the room (PredictedPlay). */
export class OwnerFarmSession implements FarmSession {
  readonly canWork = true
  readonly visitedFarm = null
  readonly biome: string
  private readonly play: PredictedPlay
  private readonly events = new SessionEvents()

  /** `first` is the owner's doc, sent on joining; `mapGround` becomes the farm's ground. */
  constructor(
    private readonly room: Room,
    clock: GameClock,
    sync: ClockSync,
    private readonly reporter: PositionReporter,
    first: DocMessage,
    mapGround: Ground,
    readonly wilds: WildSpots,
    readonly fieldOrigin?: FieldOrigin,
  ) {
    this.play = new PredictedPlay(room, clock, sync, reporter, this.events, first, {
      ground: mapGround,
      drawsGround: true,
      wilds,
      fieldOrigin,
    })
    this.biome = first.doc.farm.biome
  }

  enterArea: NonNullable<FarmSession['enterArea']> = (location, interior) => this.play.enterArea(location, interior)
  get store(): PlayerStore {
    return this.play.store
  }

  get ground(): Ground {
    return this.play.ground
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

  /** `own` is the visitor's own doc, sent on joining. */
  constructor(
    private readonly room: Room,
    clock: GameClock,
    sync: ClockSync,
    private readonly reporter: PositionReporter,
    own: DocMessage,
    readonly ground: Ground,
    readonly wilds: WildSpots,
  ) {
    this.play = new PredictedPlay(room, clock, sync, reporter, this.events, own, {
      ground,
      drawsGround: false,
      waterBiome: (this.roomView.biome || own.doc.farm.biome) as Biome,
    })
  }

  get store(): PlayerStore {
    return this.play.store
  }

  get pendingCommands(): number {
    return this.play.pendingCount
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
}
