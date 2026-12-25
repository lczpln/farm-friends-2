import { HOUR_MS } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { PlayerNotices } from '../social/PlayerNotices'
import type { GameStore } from '../store/GameStore'
import { FIXED_NOW, samplePlayerDoc } from '../testing/fixtures'
import { seatClosed, seatHeld, seatOpened, type PresenceDeps } from './presence'

describe('who is here, for the time away', () => {
  it('leaves the hours of a farmer in bed for when they get up, whatever becomes of their seats', () => {
    const doc = samplePlayerDoc('p')
    doc.energy.sleep = { bedTier: 0, since: FIXED_NOW }
    doc.progress.seenAt = FIXED_NOW
    let hour = 0
    const deps: PresenceDeps = {
      store: { getPlayer: () => doc, markPlayerDirty: () => undefined } as unknown as GameStore,
      notices: new PlayerNotices(),
      now: () => FIXED_NOW + ++hour * HOUR_MS,
    }
    for (const seat of [seatHeld, seatClosed, seatOpened]) seat(deps, doc.id)
    expect(doc.progress).toMatchObject({ seenAt: FIXED_NOW, jar: { hours: 0 }, restedXp: 0 })
  })
})
