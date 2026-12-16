import { DEV_CLOCK_PATH } from '@ff2/shared'
import type { FastifyInstance } from 'fastify'
import { HTTP_ERROR_CODE, HTTP_STATUS } from '../http/httpErrors'
import type { ServerClock } from './ServerClock'

/** The farthest the clock may be moved either way: a year (a typo must not send the game to the year 50000). */
export const MAX_DEV_CLOCK_OFFSET_MS = 366 * 24 * 60 * 60 * 1000

/**
 * DEVELOPMENT ONLY (exception to "no dev cheats", Lucas 2026-12-15): `POST /api/dev/clock { offsetMs }` sets how far
 * this server's game clock runs from the real time, so a check can reach the night, a crop's ripening or the 05:00
 * re-roll. Registered only when dev login is on (`gameServer`), so a production server answers 404.
 */
export function registerDevClockRoute(app: FastifyInstance, clock: ServerClock): void {
  app.post<{ Body: { offsetMs?: unknown } | undefined }>(DEV_CLOCK_PATH, async (request, reply) => {
    const offsetMs = request.body?.offsetMs
    if (typeof offsetMs !== 'number' || !Number.isFinite(offsetMs) || Math.abs(offsetMs) > MAX_DEV_CLOCK_OFFSET_MS) {
      return reply.status(HTTP_STATUS.badRequest).send({ error: HTTP_ERROR_CODE.invalidClock })
    }
    clock.setOffset(offsetMs)
    return { offsetMs: clock.offset, now: clock.now() }
  })
}
