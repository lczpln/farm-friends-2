import { CLIENT_ERROR_KIND, type ClientErrorReport } from '@ff2/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ErrorReporter } from '../debug/errorReporter'
import { onRoomMessage, type ListenableRoom } from './onRoomMessage'

describe('onRoomMessage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('reports a thrown handler error to ErrorReporter without rethrowing and keeps handling later messages', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const sent: ClientErrorReport[] = []
    const reporter = new ErrorReporter(
      (report) => sent.push(report),
      () => 5_000,
    )

    let listener: ((payload: unknown) => void) | undefined
    const unsubscribe = vi.fn()
    const room = {
      onMessage: (_type: string, cb: (payload: unknown) => void) => {
        listener = cb
        return unsubscribe
      },
    } as unknown as ListenableRoom

    const received: number[] = []
    const stop = onRoomMessage<number>(
      room,
      'test',
      (value) => {
        if (value === 1) throw new Error('forced handler failure')
        received.push(value)
      },
      reporter,
    )

    expect(() => listener?.(1)).not.toThrow()
    expect(sent).toEqual([
      expect.objectContaining({
        kind: CLIENT_ERROR_KIND.error,
        message: 'Error: forced handler failure',
        uptimeSeconds: 5,
      }),
    ])

    listener?.(2)
    expect(received).toEqual([2])

    stop()
    expect(unsubscribe).toHaveBeenCalledOnce()
  })
})
