import { DAY_MS, HOUR_MS, MINUTE_MS, PUSH_EVENT, queueLetter, type PlayerDoc, type WaitingGift } from '@ff2/shared'
import { beforeEach, expect, it, vi } from 'vitest'
import { samplePlayerDoc } from '../testing/fixtures'
import { MailPush } from './MailPush'
import type { PlayerPush } from './PushService'

/** Epoch ms for a Brasília hour on 2026-12-12 (UTC-3); hours past 24 run into the next days. */
const brazilAt = (hour: number) => Date.UTC(2026, 11, 12, hour + 3)
const EVENING = brazilAt(20)
const MORNING = brazilAt(24 + 8)

let docs: PlayerDoc[]
let now: number
const tell = vi.fn(async (..._news: Parameters<PlayerPush['tell']>) => {})

beforeEach(() => {
  tell.mockClear()
  now = EVENING
  docs = ['celeste', 'matilde'].map((id) => samplePlayerDoc(id))
  for (const doc of docs) doc.progress.seenAt = EVENING
})

const mail = () =>
  new MailPush({
    store: { getPlayer: (id) => docs.find((doc) => doc.id === id), allPlayers: () => docs.values() },
    push: { tell },
    now: () => now,
  })
const gift = (sentAt: number): WaitingGift => {
  const from = { id: 'g', fromId: 'bia', fromName: 'Bia' }
  return { ...from, itemId: 'cenoura', quality: 0, qty: 1, sentAt, toldAt: null }
}
const told = () => tell.mock.calls.map(([id, event, , words]) => [id, event, words?.title])

it('tells the night’s mail once, in the morning, only to who has some', async () => {
  queueLetter(docs[0]!, 'cedinho', 'celeiro', EVENING)
  const push = mail()
  for (now = EVENING; now < MORNING; now += 30 * MINUTE_MS) await push.check()
  expect(tell).not.toHaveBeenCalled()
  for (now = MORNING + MINUTE_MS / 2; now < MORNING + 2 * DAY_MS; now += HOUR_MS) await push.check()
  expect(told()).toEqual([['celeste', PUSH_EVENT.mail, 'Carta do Tio Cedinho']])
})

it('does not tell the morning again after a restart', async () => {
  queueLetter(docs[0]!, 'cedinho', 'celeiro', EVENING)
  now = MORNING + HOUR_MS
  const restarted = mail()
  now += MINUTE_MS
  await restarted.check()
  expect(tell).not.toHaveBeenCalled()
})

it('tells a gift at once by day, and one left at night in the morning', async () => {
  const push = mail()
  docs[0]!.gifts.waiting.push(gift(now))
  await push.giftLeft('celeste')
  expect(told()).toEqual([['celeste', PUSH_EVENT.mail, 'Presente de Bia']])
  now = brazilAt(23)
  docs[1]!.gifts.waiting.push(gift(now))
  await push.giftLeft('matilde')
  expect(tell).toHaveBeenCalledTimes(1)
  now = MORNING
  await push.check()
  expect(told().slice(1)).toEqual([['matilde', PUSH_EVENT.mail, 'Presente de Bia']])
})
