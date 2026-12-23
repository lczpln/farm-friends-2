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
 * How long a dropped connection keeps its seat, in seconds: the client reconnects on its own within it (Colyseus
 * retries for about a minute) and goes on where it was, without loading the farm again.
 */
export const RECONNECT_WINDOW_SECONDS = 60
/**
 * How long a farmer stays on the farm after their player closes the game, in seconds (Lucas 2026-12-23): closing is no
 * way out of a chase, the owner may still catch them. Coming back within it takes the same farmer over.
 */
export const CLOSED_SEAT_SECONDS = 10
/** How often a mine floor looks whether the mine day turned (05:00 Brasília) and draws its rocks again (#181), in ms. */
export const MINE_DRAW_CHECK_MS = MINUTE_MS
/** How often a mine floor copy reads the passage rock's blows from the shared mine doc (other copies hit it too). */
export const PASSAGE_SYNC_MS = 250
/** How often the village's NPCs take a step and look around, in ms (10 a second: smooth at the client's delay). */
export const NPC_TICK_MS = 100
