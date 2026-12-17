import { MINUTE_MS, SECOND_MS } from '@ff2/shared'

/** How often dirty docs are written to Postgres. Only bounds what a hard crash can lose; shutdown flushes all. */
export const DEFAULT_FLUSH_INTERVAL_MS = 5 * SECOND_MS

/** Rows per INSERT when saving docs, far below Postgres' 65k parameter limit. */
export const SAVE_CHUNK_SIZE = 500

/** HTTP port (Colyseus' usual port, so the client proxy stays the same when rooms land in M3). */
export const DEFAULT_PORT = 2567

/** Path prefix Better Auth serves. */
export const AUTH_BASE_PATH = '/api/auth'

/** How often the server checks whether a new game hour began, to step the sky (#300). */
export const WEATHER_TICK_MS = MINUTE_MS
