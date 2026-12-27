import { expect, it, vi } from 'vitest'
import {
  CAUSO_MEMORY,
  createPlayerDoc,
  defaultStarterLook,
  advanceCauso,
  CAUSOS,
  readCauso,
  type CausoId,
} from '@ff2/shared'
import { PlayerStore } from '../../state/PlayerStore'
import { watchEndings } from './CausoCelebration'

vi.mock('../kit/Toast', () => ({ TOAST_PRESENTED: 'toast-presented' }))

it('celebrates each live ending once, never a replay, a login or a legacy story', () => {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: 0,
  })
  const store = new PlayerStore(doc, { now: () => 0 } as PlayerStore['clock'])
  const notify = vi.fn()
  const stop = watchEndings(store, notify)
  const all = Object.keys(CAUSO_MEMORY) as CausoId[]
  for (const id of all) {
    doc.story.seen.push(...CAUSOS[id].steps)
    advanceCauso(doc, id, CAUSO_MEMORY[id])
    store.changed()
    store.changed()
    doc.story.seen.push('extra-' + id)
    store.changed()
  }
  expect(notify.mock.calls).toEqual(all.map((id) => [id]))
  stop()
  notify.mockClear()
  readCauso(doc, 'lobo')
  watchEndings(store, notify)
  store.changed()
  doc.story.seen.push('another')
  store.changed()
  expect(notify).not.toHaveBeenCalled()
})
