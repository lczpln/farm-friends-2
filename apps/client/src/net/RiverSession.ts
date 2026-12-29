import {
  FARM_MSG,
  isVisitorCommand,
  RIVER_SPOT,
  type SpotId,
  type CommandOutcome,
  type CorrectMessage,
  type DocMessage,
  type Facing,
  type Ground,
  type PlayerCommand,
  type Vec2,
  WildSpots,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { SessionEvents, type FarmSession, type FarmSessionEvents, type SessionOutcome } from '../farm/FarmSession'
import type { GameClock } from '../state/GameClock'
import type { PlayerStore } from '../state/PlayerStore'
import type { ClockSync } from './ClockSync'
import { onRoomMessage } from './onRoomMessage'
import type { PositionReporter } from './PositionReporter'
import { PredictedPlay } from './PredictedPlay'

/** Only fishing (and changing rod or bait) is done on the river: anything else is refused on the spot, as the room would. */
const RIVER_REFUSAL: CommandOutcome = { refusal: 'cannot-till' }

/**
 * The player's own doc on the Rio da estrada (#275), played through the river room: they only walk and fish the
 * public spot. The fishing is the farm's (FishingSpot), so this speaks the same session language.
 */
export class RiverSession implements FarmSession {
  readonly canWork = false
  readonly visitedFarm = null
  readonly wilds = new WildSpots([])
  private readonly play: PredictedPlay
  private readonly events = new SessionEvents()

  constructor(
    private readonly room: Room,
    clock: GameClock,
    sync: ClockSync,
    private readonly reporter: PositionReporter,
    first: DocMessage,
    ground: Ground,
    readonly fishingSpot: SpotId = RIVER_SPOT,
  ) {
    this.play = new PredictedPlay(room, clock, sync, reporter, this.events, first, {
      ground,
      drawsGround: false,
      spot: fishingSpot,
    })
    onRoomMessage<CorrectMessage>(room, FARM_MSG.correct, (message) => this.events.emit('corrected', message))
  }

  get store(): PlayerStore {
    return this.play.store
  }

  get ground(): Ground {
    return this.play.ground
  }

  /** The player's own farm's biome: the river has no ambience of a farm's. */
  get biome(): string {
    return this.play.store.doc.farm.biome
  }

  get pendingCommands(): number {
    return this.play.pendingCount
  }

  run(command: PlayerCommand): SessionOutcome {
    return isVisitorCommand(command) ? this.play.run(command) : RIVER_REFUSAL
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
    void this.room.leave()
  }
}
