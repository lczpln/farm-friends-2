import { CLIENT_ERROR_PATH, parseClientErrorReport, type ClientErrorReport } from '@ff2/shared'
import type { FastifyInstance } from 'fastify'
import { HTTP_ERROR_CODE, HTTP_STATUS } from './httpErrors'

/** Writes one device error to the log. */
export type ClientErrorLog = (report: ClientErrorReport) => void

/** The server log's line for a device error: easy to grep for, the stack below it. */
export const logClientError: ClientErrorLog = (report) => {
  console.warn(
    `[client-error] ${report.kind}: ${report.message} (${report.uptimeSeconds} s after load, ${report.page})\n` +
      `  ${report.userAgent}\n${report.stack}`,
  )
}

/**
 * Takes the game's error reports and logs them (test servers and dev only: production never registers it). No
 * session needed: an error can come before the login.
 */
export function registerClientErrorRoute(app: FastifyInstance, log: ClientErrorLog = logClientError): void {
  app.post(CLIENT_ERROR_PATH, async (request, reply) => {
    const report = parseClientErrorReport(request.body)
    if (!report) return reply.status(HTTP_STATUS.badRequest).send({ error: HTTP_ERROR_CODE.invalidReport })
    log(report)
    return reply.status(HTTP_STATUS.noContent).send()
  })
}
