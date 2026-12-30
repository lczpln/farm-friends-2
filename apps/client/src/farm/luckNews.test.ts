import type { LuckNote, PlayerDoc } from '@ff2/shared'
import { expect, it, vi } from 'vitest'
import type { GameClock } from '../state/GameClock'
import { PlayerStore } from '../state/PlayerStore'
import { watchLuckIndoors } from './luckNews'

it('tells each friend once until the note is read, and never what was waiting before', () => {
  const luck = { whileAway: [{ name: 'Bia', qty: 1 }] as LuckNote[] }
  const store = new PlayerStore({ luck } as PlayerDoc, {} as GameClock)
  const tell = vi.fn()
  watchLuckIndoors(store, tell)
  const change = (lines: LuckNote[]) => {
    luck.whileAway = lines
    store.changed()
  }
  const bia = { name: 'Bia', qty: 1 }
  change([bia, { name: 'Ana', qty: 1 }])
  change([bia, { name: 'Ana', qty: 2 }])
  change([])
  expect(tell).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('Ana'))
  change([{ name: 'Ana', qty: 1 }])
  expect(tell).toHaveBeenCalledTimes(2)
})
