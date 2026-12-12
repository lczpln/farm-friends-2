import { CLIENT_ERROR_MAX_CHARS, CLIENT_ERROR_PATH, type ClientErrorReport } from '@ff2/shared'
import Fastify from 'fastify'
import { describe, expect, it } from 'vitest'
import { registerClientErrorRoute } from './clientErrorRoute'
import { HTTP_STATUS } from './httpErrors'

function appLogging(logged: ClientErrorReport[]) {
  const app = Fastify()
  registerClientErrorRoute(app, (report) => logged.push(report))
  return app
}

describe('client error route', () => {
  it('logs a device error, cutting long fields', async () => {
    const logged: ClientErrorReport[] = []
    const response = await appLogging(logged).inject({
      method: 'POST',
      url: CLIENT_ERROR_PATH,
      payload: {
        kind: 'error',
        message: 'TypeError: x',
        stack: 'a'.repeat(CLIENT_ERROR_MAX_CHARS + 10),
        uptimeSeconds: 7,
      },
    })
    expect(response.statusCode).toBe(HTTP_STATUS.noContent)
    expect(logged).toHaveLength(1)
    expect(logged[0]).toMatchObject({ kind: 'error', message: 'TypeError: x', uptimeSeconds: 7 })
    expect(logged[0]!.stack).toHaveLength(CLIENT_ERROR_MAX_CHARS)
  })

  it('refuses a body that is not a report', async () => {
    const logged: ClientErrorReport[] = []
    const response = await appLogging(logged).inject({ method: 'POST', url: CLIENT_ERROR_PATH, payload: { nope: 1 } })
    expect(response.statusCode).toBe(HTTP_STATUS.badRequest)
    expect(logged).toEqual([])
  })
})
