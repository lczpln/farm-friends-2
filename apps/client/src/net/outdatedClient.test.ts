import { describe, expect, it } from 'vitest'
import { JoinRoomError } from './joinRoom'
import { isOutdatedClient } from './outdatedClient'

describe('isOutdatedClient', () => {
  it('is true only for the 426 of a seat request', () => {
    expect(isOutdatedClient(new JoinRoomError(426))).toBe(true)
    expect(isOutdatedClient(new JoinRoomError(401))).toBe(false)
    expect(isOutdatedClient(new Error('network'))).toBe(false)
  })
})
