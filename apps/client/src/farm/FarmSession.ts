import {
  FARM_COMMAND,
  farmContext,
  runFarmCommand,
  type CommandOutcome,
  type Facing,
  type Ground,
  type GroundCell,
  type PlayerCommand,
  type Vec2,
} from '@ff2/shared'
import type { PlayerStore } from '../state/PlayerStore'

/** What a session tells the scene, apart from doc changes (the store's listeners hear those). */
export interface FarmSessionEvents {
  /** Ground cells to redraw (a server answer rebuilt the prediction). */
  cellsChanged: (cells: readonly GroundCell[]) => void
  /** The shipping box paid at midnight. */
  paid: (reis: number) => void
  /** The server put the farmer back where it last allowed them. */
  corrected: (position: Vec2) => void
}

/**
 * The farm the scene plays on: offline (M2, the browser keeps the truth) or online (M3, the server decides). The
 * scene only ever sends intents through `run`; it never changes the doc itself.
 */
export interface FarmSession {
  readonly store: PlayerStore
  /** The farm's ground as shown, kept in step with the doc. */
  readonly ground: Ground
  /** The owner works the farm; a visitor (dev only in M3) only walks. */
  readonly canWork: boolean
  /** Intents sent and not yet answered (always 0 offline). */
  readonly pendingCommands: number
  /** Runs an intent at once on the doc the player sees (online: a prediction the server will confirm). */
  run(command: PlayerCommand): CommandOutcome
  /** Once a second: the game sees the player and the box pays at midnight (online the server does this). */
  settle(): void
  /** Each frame: where the player's farmer is (online: sent to the room a few times a second). */
  reportPosition(position: Vec2, facing: Facing, moving: boolean): void
  on<K extends keyof FarmSessionEvents>(name: K, listener: FarmSessionEvents[K]): void
  close(): void
}

/** Listeners by event name, for the sessions. */
export class SessionEvents {
  private readonly listeners: { [K in keyof FarmSessionEvents]: FarmSessionEvents[K][] } = {
    cellsChanged: [],
    paid: [],
    corrected: [],
  }

  on<K extends keyof FarmSessionEvents>(name: K, listener: FarmSessionEvents[K]): void {
    this.listeners[name].push(listener)
  }

  emit<K extends keyof FarmSessionEvents>(name: K, ...args: Parameters<FarmSessionEvents[K]>): void {
    for (const listener of this.listeners[name]) (listener as (...a: Parameters<FarmSessionEvents[K]>) => void)(...args)
  }
}

/** Offline (M1-M2): the rules run on the browser's own doc, which is saved locally. */
export class LocalFarmSession implements FarmSession {
  readonly canWork = true
  readonly pendingCommands = 0
  private readonly events = new SessionEvents()

  constructor(
    readonly store: PlayerStore,
    readonly ground: Ground,
  ) {}

  run(command: PlayerCommand): CommandOutcome {
    const outcome = runFarmCommand(this.context(), command)
    if (!outcome.refusal) this.store.changed()
    return outcome
  }

  settle(): void {
    const restedBefore = this.store.doc.progress.restedXp
    const outcome = runFarmCommand(this.context(), { type: FARM_COMMAND.tick })
    if (outcome.paid) {
      this.store.changed()
      this.events.emit('paid', outcome.paid)
    } else if (this.store.doc.progress.restedXp !== restedBefore) this.store.changed()
    else this.store.touch()
  }

  reportPosition(): void {}

  on<K extends keyof FarmSessionEvents>(name: K, listener: FarmSessionEvents[K]): void {
    this.events.on(name, listener)
  }

  close(): void {}

  private context() {
    return farmContext({ doc: this.store.doc, ground: this.ground }, this.store.now(), Math.random)
  }
}
