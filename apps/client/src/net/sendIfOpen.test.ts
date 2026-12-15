import { FARM_MSG, MOVE_SEND_INTERVAL_MS } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { describe, expect, it, vi } from 'vitest'
import { PositionReporter } from './PositionReporter'
import { sendIfOpen, type SendableRoom } from './sendIfOpen'

describe('sendIfOpen', () => {
  it('sends when the room connection is open and drops when closed', () => {
    const send = vi.fn()
    const connection = { isOpen: false }
    const room: SendableRoom = { connection, send }

    expect(sendIfOpen(room, FARM_MSG.move, { x: 1, y: 2 })).toBe(false)
    expect(send).not.toHaveBeenCalled()

    connection.isOpen = true
    expect(sendIfOpen(room, FARM_MSG.move, { x: 1, y: 2 })).toBe(true)
    expect(send).toHaveBeenCalledWith(FARM_MSG.move, { x: 1, y: 2 })
  })
})

describe('PositionReporter', () => {
  it('drops moves while disconnected and sends the position once the socket reopens', () => {
    const send = vi.fn()
    const connection = { isOpen: false }
    const room = {
      connection,
      send,
      onReconnect: vi.fn(),
    } as unknown as Room

    const reporter = new PositionReporter(room)
    reporter.report({ x: 3, y: 4 }, 'down-right', true, MOVE_SEND_INTERVAL_MS)
    expect(send).not.toHaveBeenCalled()

    connection.isOpen = true
    reporter.report({ x: 3, y: 4 }, 'down-right', true, MOVE_SEND_INTERVAL_MS * 2)
    expect(send).toHaveBeenCalledWith(FARM_MSG.move, { x: 3, y: 4, facing: 'down-right', moving: true })
  })
})
