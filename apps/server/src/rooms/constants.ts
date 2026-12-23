import { MINUTE_MS, SECOND_MS } from '@ff2/shared'

/** How often the room settles the owner's doc on its own (rested XP sighting, shipping box), in ms. */
export const OWNER_TICK_MS = MINUTE_MS
/** How often visitors' plot views catch up with time (water drying, crops growing), in ms. */
export const PLOT_VIEW_REFRESH_MS = 5 * SECOND_MS
/** Messages a client may send per second before Colyseus closes its connection (moves ~10/s plus work and clock). */
export const MAX_MESSAGES_PER_SECOND = 40
/**
 * The biggest message a client may send; Colyseus closes the connection past it. Its default (4 KB) is too tight for a
 * voice connection's setup (VOICE_SIGNAL_LIMITS, #660).
 */
export const MAX_MESSAGE_BYTES = 16 * 1024
/** How long a reserved seat waits for its WebSocket, in seconds. */
export const SEAT_RESERVATION_SECONDS = 15
/**
 * How long a farmer stays in the world after their player leaves without going through a door, in seconds: one time for
 * closing the game and for losing the connection, on every map (Lucas 2026-12-23). Closing is no way out of a chase, and
 * a client that reconnects within it goes on where it was without loading the map again.
 */
export const SEAT_HOLD_SECONDS = 30
/** How far from a spot something now stands on a farmer looks for free ground, in tiles. */
export const STEP_OFF_REACH_TILES = 3
/** How often a mine floor looks whether the mine day turned (05:00 Brasília) and draws its rocks again (#181), in ms. */
export const MINE_DRAW_CHECK_MS = MINUTE_MS
/** How often a mine floor copy reads the passage rock's blows from the shared mine doc (other copies hit it too). */
export const PASSAGE_SYNC_MS = 250
/** How often the village's NPCs take a step and look around, in ms (10 a second: smooth at the client's delay). */
export const NPC_TICK_MS = 100
