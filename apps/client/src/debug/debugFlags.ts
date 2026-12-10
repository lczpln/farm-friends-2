import { DEBUG_QUERY_FLAG, PERF_QUERY_FLAG } from '../constants/debug'
import { CUTOUT_QUERY_FLAG } from '../constants/render'
import { LIGHT_HOUR_QUERY } from '../constants/lighting'
import { parseLightHour } from '../world/daylight'

const query = new URLSearchParams(window.location.search)

/** Debug helpers (collision overlay, window.__ff2) are on in `vite dev` and with ?debug or ?perf. */
export const DEBUG_ENABLED = import.meta.env.DEV || query.has(DEBUG_QUERY_FLAG) || query.has(PERF_QUERY_FLAG)
/** The perf probe (frame times, draw calls) is on with ?perf only, so it never skews normal play. */
export const PERF_ENABLED = query.has(PERF_QUERY_FLAG)

/** Debug builds only: the Brasília minute of the day the world's light shows instead of the clock's (`?hora=21:30`). */
export const DEBUG_LIGHT_MINUTE = DEBUG_ENABLED ? parseLightHour(query.get(LIGHT_HOUR_QUERY)) : undefined

/** Debug builds only (spike): pieces in front of the farmer open a round window instead of fading (`?recorte`). */
export const DEBUG_OCCLUSION_CUTOUT = DEBUG_ENABLED && query.has(CUTOUT_QUERY_FLAG)
