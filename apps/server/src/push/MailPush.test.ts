import {
  DAY_MS,
  HOUR_MS,
  MINUTE_MS,
  parcelDay,
  PUSH_EVENT,
  queueLetter,
  type PlayerDoc,
  type WaitingGift,
} from '@ff2/shared'
import { beforeEach, expect, it, vi } from 'vitest'
import { samplePlayerDoc } from '../testing/fixtures'
import { MailPush } from './MailPush'
import type { PlayerPush } from './PushService'

/** Epoch ms for a Brasília hour on 2026-12-12 (UTC-3); hours past 24 run into the next days. */
const brazilAt = (hour: number) => Date.UTC(2026, 11, 12, hour + 3)
const EVENING = brazilAt(20)
const MIDNIGHT = brazilAt(24)
const OPENING = brazilAt(24 + 5)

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

it('tells the news at midnight and the orders at five, once each, only to who has some', async () => {
  const [celeste] = docs
  queueLetter(celeste!, 'cedinho', 'celeiro', EVENING)
  celeste!.fishing.orders.push({ itemId: 'isca-boa', qty: 5, day: parcelDay(EVENING) })
  const push = mail()
  const toldBy = async (until: number) => {
    tell.mockClear()
    for (; now <= until; now += MINUTE_MS) await push.check()
    return told()
  }
  expect(await toldBy(MIDNIGHT - 1)).toEqual([])
  expect(await toldBy(MIDNIGHT)).toEqual([['celeste', PUSH_EVENT.mail, 'Carta do Tio Cedinho']])
  expect(await toldBy(OPENING - 1)).toEqual([])
  expect(await toldBy(OPENING)).toEqual([['celeste', PUSH_EVENT.mail, 'Chegaram 2 cartas']])
  expect(await toldBy(OPENING + DAY_MS)).toEqual([])
})

it('does not tell a round again after a restart', async () => {
  queueLetter(docs[0]!, 'cedinho', 'celeiro', EVENING)
  now = MIDNIGHT + HOUR_MS
  const restarted = mail()
  now += MINUTE_MS
  await restarted.check()
  expect(tell).not.toHaveBeenCalled()
})

it('tells a gift at once, also by night', async () => {
  now = brazilAt(24 + 3)
  docs[0]!.gifts.waiting.push(gift(now))
  await mail().giftLeft('celeste')
  expect(told()).toEqual([['celeste', PUSH_EVENT.mail, 'Presente de Bia']])
})
