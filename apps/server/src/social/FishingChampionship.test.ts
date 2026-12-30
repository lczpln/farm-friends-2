import { CHAMPIONSHIP_DOC_KEY, DAY_MS, HOUR_MS, SOCIAL_MSG, type ChampionshipDoc, type PlayerDoc } from '@ff2/shared'
import { beforeEach, expect, it, vi } from 'vitest'
import type { GameStore } from '../store/GameStore'
import { samplePlayerDoc } from '../testing/fixtures'
import { FishingChampionship } from './FishingChampionship'

/** Monday 4 January 2027, 0h in Brasília. */
const MONDAY = Date.UTC(2027, 0, 4, 3)
const WEEK = 7 * DAY_MS

let docs: PlayerDoc[]
let now: number
let world: Map<string, unknown>
const notify = vi.fn()
const docChanged = vi.fn()

beforeEach(() => {
  notify.mockClear()
  docChanged.mockClear()
  now = MONDAY - DAY_MS
  world = new Map()
  docs = ['celeste', 'matilde'].map((id) => samplePlayerDoc(id))
})

/** A service over the same store, as after a restart of the server. */
const championship = () =>
  new FishingChampionship({
    store: {
      allPlayers: () => docs.values(),
      getPlayer: (id: string) => docs.find((doc) => doc.id === id),
      getWorldDoc: (key: string) => world.get(key),
      setWorldDoc: (key: string, doc: unknown) => void world.set(key, doc),
      markWorldDirty: () => undefined,
      markPlayerDirty: () => undefined,
    } as unknown as GameStore,
    notices: { notify, docChanged },
    now: () => now,
    random: () => 0,
  })
const waiting = () => docs.map((doc) => doc.fishing.championshipMail?.length ?? 0)
const land = (service: FishingChampionship, playerId: string, fishId: string, sizeCm: number) =>
  service.record({ playerId, name: playerId }, { fishId, landed: true, sizeCm } as Parameters<typeof service.record>[1])

it('has no championship and writes nobody until a player has the bridge', async () => {
  const service = championship()
  await service.check()
  now = MONDAY
  expect(service.fishId).toBe('')
  expect(service.standingsFor('celeste')).toBeNull()
  expect(waiting()).toEqual([0, 0])

  docs[1]!.repairs.ponte = 1
  now = MONDAY + WEEK
  await service.check()
  expect(service.fishId).not.toBe('')
  expect(waiting()).toEqual([1, 1])
  await championship().check()
  expect(waiting()).toEqual([1, 1])
})

it('tells who takes the first place and who loses it, and counts nothing else', () => {
  docs[0]!.repairs.ponte = 1
  const service = championship()
  service.turn()
  now = MONDAY + HOUR_MS
  const { fishId } = service
  land(service, 'celeste', fishId === 'cascudo' ? 'tilapia' : 'cascudo', 90)
  service.record({ playerId: 'celeste', name: 'celeste' }, { fishId, landed: false } as never)
  expect(notify).not.toHaveBeenCalled()

  land(service, 'celeste', fishId, 14.7)
  expect(notify.mock.calls).toEqual([['celeste', SOCIAL_MSG.championshipLead, { change: 'took', fishId, cm: 14.7 }]])
  notify.mockClear()
  land(service, 'matilde', fishId, 15)
  expect(notify.mock.calls).toEqual([
    ['matilde', SOCIAL_MSG.championshipLead, { change: 'took', fishId, cm: 15 }],
    ['celeste', SOCIAL_MSG.championshipLead, { change: 'lost', fishId, cm: 15, by: 'matilde' }],
  ])
  expect(service.standingsFor('celeste')?.rows.map(({ name, place }) => [name, place])).toEqual([
    ['matilde', 1],
    ['celeste', 2],
  ])
})

it('puts a fish landed after Monday began in the new week, never in the one that is over', () => {
  docs[0]!.repairs.ponte = 1
  const service = championship()
  service.turn()
  now = MONDAY + HOUR_MS
  const { fishId } = service
  now = MONDAY + WEEK
  land(service, 'celeste', fishId, 20)
  const doc = world.get(CHAMPIONSHIP_DOC_KEY) as ChampionshipDoc
  expect(Object.keys(doc.current!.catches)).toEqual(['celeste'])
  expect(docs[0]!.fishing.championshipMail!.some(({ won }) => won)).toBe(false)
})
