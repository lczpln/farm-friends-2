import {
  type CommandOutcome,
  type FarmCommand,
  type Facing,
  type FieldOrigin,
  type Ground,
  type PlayerDoc,
  type GameMap,
  type GroundCell,
  type PlayerCommand,
  type Vec2,
  type SpotId,
  type WildSpots,
} from '@ff2/shared'
import type { PlayerStore } from '../state/PlayerStore'

/** Only a command queued for the server has a sequence number. */
export interface SessionOutcome extends CommandOutcome {
  seq?: number
}

/** What a session tells the scene, apart from doc changes (the store's listeners hear those). */
export interface FarmSessionEvents {
  /**
   * Ground cells to redraw (a server answer rebuilt the prediction). `byWeather`: the server's hourly tick changed
   * them (rain wetting the plots, #304), so they turn one by one instead of at once.
   */
  cellsChanged: (cells: readonly GroundCell[], byWeather: boolean) => void
  /** The shipping box paid at midnight. */
  paid: (reis: number) => void
  /** An ovenbird built its nest on the gate at dawn, with the owner playing. */
  nested: () => void
  /** The server put the farmer back where it last allowed them. */
  corrected: (position: Vec2) => void
  /** The server applied one of this player's commands: what it did there (a cast's bite, a catch). */
  answered: (command: FarmCommand, outcome: CommandOutcome, seq: number) => void
  /** The server refused one of this player's commands. */
  refused: (refusal: string, command: PlayerCommand | undefined, seq: number) => void
  /** A fresh server doc settled commands through this sequence without individual replies. */
  resynced: (answeredSeq: number) => void
}

/**
 * The farm the scene plays on, always through the game server, which decides everything. The scene only ever sends
 * intents through `run`; it never changes the doc itself.
 */
export interface FarmSession {
  enterArea?: (location: PlayerDoc['location'], interior?: GameMap) => void
  /** The player's own doc (HUD, bag): the owner's farm, or a visitor's own numbers. */
  readonly store: PlayerStore
  /** The farm's ground as shown, kept in step with the doc. */
  readonly ground: Ground
  /** The farm map's wild pieces (weeds, trees, stumps): what the rules know of them. */
  readonly wilds: WildSpots
  /** Back-left corner of the map's field zone, for fenced garden checks. */
  readonly fieldOrigin?: FieldOrigin
  /** A public fishing spot the session fishes instead of a farm's water (the Rio da estrada, #275). */
  readonly fishingSpot?: SpotId
  /** The farm's biome (its ambience). */
  readonly biome: string
  /** The visited farm's name, or null on one's own farm. */
  readonly visitedFarm: string | null
  /** The owner works the farm; a visitor only walks and fishes its water (#405). */
  readonly canWork: boolean
  /** Intents sent and not yet answered. */
  readonly pendingCommands: number
  /** Runs an intent at once on the doc the player sees: a prediction the server will confirm or undo. */
  run(command: PlayerCommand): SessionOutcome
  /** The farmer sets about a command that takes a while: the others see it from its start. */
  setsAbout?(command: PlayerCommand): void
  /** Each frame: where the player's farmer is (sent to the room a few times a second). */
  reportPosition(position: Vec2, facing: Facing, moving: boolean): void
  /** Where the farmer stands now, told at once: the room judges what is asked of it next from there. */
  tellPosition(position: Vec2, facing: Facing): void
  on<K extends keyof FarmSessionEvents>(name: K, listener: FarmSessionEvents[K]): void
  close(): void
}

/** Listeners by event name, for the sessions. */
export class SessionEvents {
  private readonly listeners: { [K in keyof FarmSessionEvents]: FarmSessionEvents[K][] } = {
    cellsChanged: [],
    paid: [],
    nested: [],
    corrected: [],
    answered: [],
    refused: [],
    resynced: [],
  }

  on<K extends keyof FarmSessionEvents>(name: K, listener: FarmSessionEvents[K]): void {
    this.listeners[name].push(listener)
  }

  emit<K extends keyof FarmSessionEvents>(name: K, ...args: Parameters<FarmSessionEvents[K]>): void {
    for (const listener of this.listeners[name]) (listener as (...a: Parameters<FarmSessionEvents[K]>) => void)(...args)
  }
}
