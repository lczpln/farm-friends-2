import { SECOND_MS } from '@ff2/shared'

/** Server clock sync: samples per burst, their spacing, and how often a burst runs. */
export const CLOCK_SYNC = { samples: 5, spacingMs: 200, everyMs: 30 * SECOND_MS } as const

/** Remote farmers are drawn this far in the past, so there are always two positions to move between (ms). */
export const REMOTE_DELAY_MS = 100

/** Positions closer than this are the same for sending (tiles). */
export const POSITION_EPSILON_TILES = 0.001

/** After the connection drops, the farm reconnects after this long (ms). */
export const RECONNECT_AFTER_MS = 2 * SECOND_MS

/** A dev build visits another farm with `?visitar=<farm name>` (Lucas, 2026-12-07: visits are dev only in M3). */
export const VISIT_PARAM = 'visitar'

/** How long the client waits for the room to answer a trip through a door before giving up (ms). */
export const TRAVEL_ANSWER_TIMEOUT_MS = 5 * SECOND_MS
