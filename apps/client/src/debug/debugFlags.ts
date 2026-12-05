import { DEBUG_QUERY_FLAG, PERF_QUERY_FLAG } from '../constants/debug'

const query = new URLSearchParams(window.location.search)

/** Debug helpers (collision overlay, window.__ff2) are on in `vite dev` and with ?debug or ?perf. */
export const DEBUG_ENABLED = import.meta.env.DEV || query.has(DEBUG_QUERY_FLAG) || query.has(PERF_QUERY_FLAG)
/** The perf probe (frame times, draw calls) is on with ?perf only, so it never skews normal play. */
export const PERF_ENABLED = query.has(PERF_QUERY_FLAG)
