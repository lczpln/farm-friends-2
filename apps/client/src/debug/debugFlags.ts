import { DEBUG_QUERY_FLAG, PERF_QUERY_FLAG } from '../constants/debug'
import { GRAPHICS_QUERY } from '../constants/graphics'
import { LIGHT_HOUR_QUERY, MOON_QUERY } from '../constants/lighting'
import { WEATHER_QUERY } from '../constants/weather'
import { graphicsLevelOf } from '../graphics/graphicsRecord'
import { parseLightHour, parseMoon } from '../world/daylight'

const query = new URLSearchParams(window.location.search)

/** Debug helpers (collision overlay, window.__ff2) are on in `vite dev` and with ?debug or ?perf. */
export const DEBUG_ENABLED = import.meta.env.DEV || query.has(DEBUG_QUERY_FLAG) || query.has(PERF_QUERY_FLAG)
/** The perf probe (frame times, draw calls) is on with ?perf only, so it never skews normal play. */
export const PERF_ENABLED = query.has(PERF_QUERY_FLAG)

/** Debug builds only: the Brasília minute of the day the world's light shows instead of the clock's (`?hora=21:30`). */
export const DEBUG_LIGHT_MINUTE = DEBUG_ENABLED ? parseLightHour(query.get(LIGHT_HOUR_QUERY)) : undefined

/** Debug builds only: the moon of the night shown instead of the real one (`?lua=nova`). */
export const DEBUG_MOON = DEBUG_ENABLED ? parseMoon(query.get(MOON_QUERY)) : undefined

/** The hour and moon a map's light is held at in debug builds (WorldLighting). */
export const DEBUG_HOUR = { minute: DEBUG_LIGHT_MINUTE, moon: DEBUG_MOON } as const

/** Debug builds only: the sky drawn instead of the server's (`?tempo=limpo|nublado|chuva|tempestade|neblina|geada`, #304). */
export const DEBUG_SKY = DEBUG_ENABLED ? (query.get(WEATHER_QUERY) ?? undefined) : undefined

/** Debug builds only: the graphics level held, instead of the one the device plays well at (`?grafico=low|medium|high|ultra`). */
export const DEBUG_GRAPHICS = DEBUG_ENABLED ? graphicsLevelOf(query.get(GRAPHICS_QUERY)) : undefined

/** Local preview of Danilo's sale. No server payout or wallet changes. */
export const RECEIPT_PREVIEW = import.meta.env.DEV ? query.get('recibo') : null
