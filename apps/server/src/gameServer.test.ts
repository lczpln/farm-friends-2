import { DEV_CLOCK_PATH } from '@ff2/shared'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { HTTP_STATUS } from './http/httpErrors'
import { ENV, loadServerConfig } from './config/env'
import { MAX_DEV_CLOCK_OFFSET_MS } from './clock/devClockRoute'
import { startGameServer, type GameServer } from './gameServer'
import { sendJson } from './testing/devFarmer'
import { createTestDatabase } from './testing/testDatabase'

const ORIGIN = 'http://localhost:5173'
const HOUR_MS = 3_600_000

let testDb: Awaited<ReturnType<typeof createTestDatabase>>
const servers: GameServer[] = []

beforeAll(async () => {
  testDb = await createTestDatabase()
}, 30_000)

afterEach(async () => {
  await servers.pop()?.close()
})

afterAll(async () => {
  await testDb.close()
})

async function start(env: Record<string, string>): Promise<string> {
  // Port 0: the system picks a free one.
  const config = {
    ...loadServerConfig({ [ENV.databaseUrl]: 'pglite://memory', [ENV.clientOrigin]: ORIGIN, ...env }),
    port: 0,
  }
  const server = await startGameServer(testDb.db, config, (error) => console.error(error))
  servers.push(server)
  return `http://127.0.0.1:${server.port}`
}

describe('dev clock route', () => {
  it('moves the game clock on a dev-login server, within a year either way', async () => {
    const url = await start({ [ENV.devLogin]: '1' })
    const before = Date.now()
    const moved = await sendJson(url, ORIGIN, DEV_CLOCK_PATH, undefined, { offsetMs: 5 * HOUR_MS })
    expect(moved.status).toBe(HTTP_STATUS.ok)
    const body = (await moved.json()) as { offsetMs: number; now: number }
    expect(body.offsetMs).toBe(5 * HOUR_MS)
    expect(body.now - before).toBeGreaterThanOrEqual(5 * HOUR_MS)

    for (const offsetMs of ['soon', null, Number.NaN, MAX_DEV_CLOCK_OFFSET_MS + 1]) {
      const refused = await sendJson(url, ORIGIN, DEV_CLOCK_PATH, undefined, { offsetMs })
      expect(refused.status).toBe(HTTP_STATUS.badRequest)
    }
  })

  it('does not exist on a server without dev login (production cannot have it)', async () => {
    const url = await start({})
    const response = await sendJson(url, ORIGIN, DEV_CLOCK_PATH, undefined, { offsetMs: HOUR_MS })
    expect(response.status).toBe(HTTP_STATUS.notFound)
  })
})
