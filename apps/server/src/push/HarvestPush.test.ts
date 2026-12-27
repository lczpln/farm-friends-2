import {
  cropById,
  DAY_MS,
  HARVEST_ALERT,
  MINUTE_MS,
  PUSH_EVENT,
  weatherHourOf,
  type FarmTile,
  type PlayerDoc,
} from '@ff2/shared'
import { beforeEach, expect, it, vi } from 'vitest'
import type { FarmWorld } from '../rooms/farmWorld'
import { samplePlayerDoc } from '../testing/fixtures'
import { HarvestPush } from './HarvestPush'
import type { PlayerPush } from './PushService'

/** 23:00 Brasília: the night is no reason to be quiet. */
const LEFT = Date.UTC(2026, 11, 13, 2)
const CORN_MS = cropById('milho')!.growMs

let owner: PlayerDoc
let now: number
let playing: boolean
let push: HarvestPush
const tell = vi.fn(async (..._news: Parameters<PlayerPush['tell']>) => {})

/** A greenhouse crop (it grows by the clock alone) ripe this long after the player left. */
const ripeAfter = (ms: number, cropId = 'milho'): FarmTile => {
  const plantedAt = LEFT + ms - cropById(cropId)!.growMs
  return { tilled: true, wetUntil: LEFT + DAY_MS, crop: { cropId, plantedAt, grownMs: 0, checkedAt: plantedAt } }
}

beforeEach(() => {
  tell.mockClear()
  now = LEFT
  playing = true
  owner = samplePlayerDoc('celeste')
  push = new HarvestPush({
    store: { getPlayer: (id) => (id === owner.id ? owner : undefined) },
    push: { tell },
    devices: { playersWanting: async () => new Set([owner.id, 'ninguem']) },
    isPlaying: () => playing,
    worlds: { of: () => ({}) as FarmWorld },
    weather: {
      get hour() {
        return weatherHourOf(now)
      },
      hours: async () => [],
      recentHours: () => [],
    },
    now: () => now,
  })
})

/** Looks every minute until this long after the player left; the minutes at which something was told, and its title. */
async function lookUntil(ms: number) {
  const told: [number, string][] = []
  tell.mockImplementation(async (_id, _event, _about, words) => {
    told.push([(now - LEFT) / MINUTE_MS, words!.title])
  })
  for (; now <= LEFT + ms; now += MINUTE_MS) {
    await push.check()
    playing = false
  }
  return told
}

it('tells a harvest the moment it is ready, but nothing in the first minutes away', async () => {
  owner.estufa = {
    a: ripeAfter(-MINUTE_MS, 'couve'),
    b: ripeAfter(2 * MINUTE_MS),
    c: ripeAfter(90 * MINUTE_MS, 'tomate'),
  }
  expect(await lookUntil(CORN_MS)).toEqual([
    [HARVEST_ALERT.afterLeavingMs / MINUTE_MS, 'Hora de colher milho!'],
    [90, 'Hora de colher tomate!'],
  ])
  expect(tell.mock.calls[0]!.slice(0, 2)).toEqual([owner.id, PUSH_EVENT.harvest])
  // They saw the kale ready as they left: it is said, but never rings.
  expect(tell.mock.calls[0]![3]!.body).toContain('Ainda tem couve esperando.')
})

it('tells together what comes together, and leaves time between two', async () => {
  owner.estufa = {
    a: ripeAfter(20 * MINUTE_MS),
    b: ripeAfter(28 * MINUTE_MS, 'couve'),
    c: ripeAfter(35 * MINUTE_MS, 'tomate'),
  }
  expect(await lookUntil(2 * CORN_MS)).toEqual([
    [20, 'Hora de colher milho!'],
    [50, 'Hora de colher tomate!'],
  ])
  expect(tell.mock.calls[0]![3]!.body).toContain('Daqui a pouco tem couve também.')
})

it('stops once enough went unanswered, until the player comes back', async () => {
  const crops = ['milho', 'couve', 'tomate', 'cenoura', 'cebola']
  owner.estufa = Object.fromEntries(crops.map((id, i) => [id, ripeAfter((10 + 40 * i) * MINUTE_MS, id)]))
  expect((await lookUntil(140 * MINUTE_MS)).map(([at]) => at)).toEqual([10, 50, 90])
  // They came by between two looks.
  owner.progress.seenAt = now
  expect(await lookUntil(200 * MINUTE_MS)).toEqual([[170, 'Hora de colher cebola!']])
})

it('forgets what a thief took', async () => {
  owner.estufa = { a: ripeAfter(10 * MINUTE_MS), b: ripeAfter(60 * MINUTE_MS, 'couve') }
  await lookUntil(20 * MINUTE_MS)
  owner.estufa.a!.crop = null
  owner.steal.lostToday.count += 1
  await lookUntil(60 * MINUTE_MS)
  expect(tell.mock.lastCall![3]!.body).toBe('Colha antes que alguém pegue!')
})
