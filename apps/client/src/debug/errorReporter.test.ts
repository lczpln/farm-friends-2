import { CLIENT_ERROR_KIND, CLIENT_ERROR_MAX_PER_PAGE, type ClientErrorReport } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { ErrorReporter } from './errorReporter'

describe('ErrorReporter', () => {
  it('sends an error with its name, message, stack and the time since load', () => {
    const sent: ClientErrorReport[] = []
    const reporter = new ErrorReporter(
      (report) => sent.push(report),
      () => 12_400,
    )
    const error = new TypeError('null is not an object')
    reporter.report(CLIENT_ERROR_KIND.error, error)
    expect(sent).toEqual([
      expect.objectContaining({
        kind: CLIENT_ERROR_KIND.error,
        message: 'TypeError: null is not an object',
        stack: error.stack,
        uptimeSeconds: 12,
      }),
    ])
  })

  it('stops after a few reports, so an error thrown every frame does not flood the log', () => {
    const sent: ClientErrorReport[] = []
    const reporter = new ErrorReporter((report) => sent.push(report))
    for (let i = 0; i < CLIENT_ERROR_MAX_PER_PAGE + 5; i++) reporter.report(CLIENT_ERROR_KIND.rejection, 'boom')
    expect(sent).toHaveLength(CLIENT_ERROR_MAX_PER_PAGE)
    expect(sent[0]).toMatchObject({ kind: CLIENT_ERROR_KIND.rejection, message: 'boom', stack: '' })
  })
})
