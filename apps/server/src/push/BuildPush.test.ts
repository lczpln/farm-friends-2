import {
  BUILD_HOURS,
  BUILD_ID,
  helpBuild,
  HOUR_MS,
  MINUTE_MS,
  PUSH_EVENT,
  settleBuilds,
  startBuild,
  type PlayerDoc,
} from '@ff2/shared'
import { beforeEach, expect, it, vi } from 'vitest'
import { samplePlayerDoc } from '../testing/fixtures'
import { BuildPush } from './BuildPush'
import type { PlayerPush } from './PushService'

/** 05:00 Brasília on 2026-12-12: the job is done by 09:00, and a help makes it a little earlier. */
const START = Date.UTC(2026, 11, 12, 8)
const READY = START + BUILD_HOURS[BUILD_ID.silo] * HOUR_MS

let owner: PlayerDoc
let now: number
const tell = vi.fn(async (..._news: Parameters<PlayerPush['tell']>) => {})

beforeEach(() => {
  tell.mockClear()
  now = START
  owner = samplePlayerDoc('celeste')
  startBuild(owner, BUILD_ID.silo, null, START)
})

const builds = () =>
  new BuildPush({
    store: { allPlayers: () => [owner, samplePlayerDoc('matilde')].values() },
    push: { tell },
    now: () => now,
  })
const told = () => tell.mock.calls.map(([id, event, , words]) => [id, event, words?.title])
const SILO = ['celeste', PUSH_EVENT.build, 'O silo ficou pronto!']

it('tells a job once, as it is done, on a farm with nobody on it', async () => {
  const push = builds()
  for (; now < READY; now += 30 * MINUTE_MS) await push.check()
  expect(tell).not.toHaveBeenCalled()
  for (; now < READY + 2 * HOUR_MS; now += 30 * MINUTE_MS) await push.check()
  expect(told()).toEqual([SILO])
  // Applying it stays with the farm's own tick.
  expect(owner.builds).toHaveLength(1)
})

it('tells a job the farm settled since the last look, sped up by a friend', async () => {
  now = READY - 5 * MINUTE_MS
  const push = builds()
  helpBuild(owner, 'bia', now, 'Bia')
  now += MINUTE_MS
  settleBuilds(owner, now)
  await push.check()
  expect(told()).toEqual([SILO])
  expect(tell.mock.calls[0]![3]!.body).toMatch(/Bia ajudou!$/)
})

it('does not tell a finished job again after a restart', async () => {
  now = READY + HOUR_MS
  const restarted = builds()
  now += MINUTE_MS
  await restarted.check()
  expect(tell).not.toHaveBeenCalled()
})
