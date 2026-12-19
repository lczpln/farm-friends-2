import type { Letter, PlayerDoc } from '@ff2/shared'
import { describe, expect, it, vi } from 'vitest'
import { PlayerStore } from '../state/PlayerStore'
import type { GameClock } from '../state/GameClock'
import type { FarmSession } from './FarmSession'
import { claimDelivery } from './claimDelivery'

function setup() {
  const letter: Letter = {
    kind: 'order',
    from: 'ana',
    id: 'order',
    readAt: null,
    receivedAt: 1,
    unlocks: [],
    attachments: [{ itemId: 'worm', qty: 2, day: 0 }],
  }
  const store = new PlayerStore({ mailbox: [letter] } as PlayerDoc, {} as GameClock)
  const done = vi.fn()
  const session = { store, run: vi.fn(), pendingCommands: 1 }
  const request = (itemId?: string) => claimDelivery(session as unknown as FarmSession, letter.id, itemId, done)
  return { letter, done, store, session, request }
}
describe('order confirmation', () => {
  it('does not animate rejected predictions or a server rollback', () => {
    const { store, session, request, done } = setup()
    session.run.mockReturnValueOnce({ refusal: 'bag-full' }).mockReturnValueOnce({ refusal: null })
    request()
    expect(done).toHaveBeenCalledWith()
    done.mockClear()
    request('worm')
    store.changed()
    expect(done).not.toHaveBeenCalled()
    session.pendingCommands = 0
    store.changed()
    expect(done).toHaveBeenCalledWith(undefined)
  })
  it('finishes once, even when a snapshot replaces the local prediction', () => {
    const { store, session, request, done, letter } = setup()
    const receipt = { ...letter, readAt: 3, claimedAt: 3 }
    session.run.mockReturnValue({ refusal: null, readMail: receipt })
    request()
    store.doc.mailbox = []
    store.changed()
    expect(done).not.toHaveBeenCalled()
    session.pendingCommands = 0
    store.changed()
    store.changed()
    expect(done).toHaveBeenCalledExactlyOnceWith(receipt)
  })
  it('unhooks the pending effect on scene shutdown', () => {
    const { session, request, store, done } = setup()
    session.run.mockReturnValue({ refusal: null })
    request()?.()
    session.pendingCommands = 0
    store.changed()
    expect(done).not.toHaveBeenCalled()
  })
})
