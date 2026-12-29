import type { HorseId, Vec2 } from '@ff2/shared'
import type { HorseFigure } from './HorseFigure'

/** A horse somebody goes to get on: its picture, now theirs, and the ground it stands on (tiles). */
export interface TakenHorse {
  figure: HorseFigure
  /** Undefined when it was not waiting on the map: it is new, and they are on it already. */
  at: Vec2 | undefined
}

/**
 * Who has the pictures of the horses waiting on a map, by their owner's player id: a horse stays the same picture as its
 * rider gets on and off, so nothing blinks.
 */
export interface HorseKeeper {
  /** Their horse, to get on: from now on it is the rider's. */
  take(rider: string, horse: HorseId): TakenHorse
  /** They got off it at `at` (tiles): it waits there, or goes to where the room says it does. */
  leave(rider: string, figure: HorseFigure, at: Vec2): void
  /** They are gone from the map with it. */
  forget(rider: string): void
  /** Where the room says their horse waits; undefined when it does not. */
  placeOf(rider: string): Vec2 | undefined
}
