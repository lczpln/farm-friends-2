import { MINUTE_MS, PUSH_EVENT, type PlayerDoc } from '@ff2/shared'
import { beforeEach, expect, it, vi } from 'vitest'
import { FIXED_NOW, samplePlayerDoc } from '../testing/fixtures'
import { CookingPush } from './CookingPush'
import type { PlayerPush } from './PushService'

let owner: PlayerDoc
let now: number
let playing: boolean
const tell = vi.fn(async (..._news: Parameters<PlayerPush['tell']>) => {})

beforeEach(() => {
  tell.mockClear()
  now = FIXED_NOW
  playing = false
  owner = samplePlayerDoc('celeste')
})

const cookingPush = () =>
  new CookingPush({
    store: { allPlayers: () => [owner, samplePlayerDoc('matilde')].values() },
    push: { tell },
    isPlaying: () => playing,
    now: () => now,
  })
const takes = (minutes: number) => ({ startedAt: now, readyAt: now + minutes * MINUTE_MS })
const bake = (minutes: number) => {
  owner.cooking.oven.dishes.push({ product: 'broa-de-milho', quality: 0, ...takes(minutes) })
}
const fry = (minutes: number) => {
  owner.cooking.stove.dishes.push({ product: 'moqueca', quality: 0, ...takes(minutes) })
}
const wait = async (push: CookingPush, minutes: number) => {
  for (let i = 0; i < minutes; i++) {
    now += MINUTE_MS
    await push.check()
  }
}
const titles = () => tell.mock.calls.map(([, , , words]) => words!.title)

it('tells a dish once, the minute it is ready, however soon after they left', async () => {
  const push = cookingPush()
  fry(2)
  await wait(push, 1)
  expect(tell).not.toHaveBeenCalled()
  await wait(push, 1)
  expect(tell.mock.calls.map(([id, event]) => [id, event])).toEqual([['celeste', PUSH_EVENT.cooking]])
  await wait(push, 60)
  expect(titles()).toEqual(['Moqueca no ponto!'])
})

it('tells the oven and the stove together when they are close, and never again', async () => {
  const push = cookingPush()
  fry(5)
  bake(12)
  await wait(push, 60)
  expect(titles()).toEqual(['Moqueca no ponto!'])
  expect(tell.mock.calls[0]![3]!.body).toMatch(/Daqui a pouco tem broa de milho no forno/)
})

it('tells each when they are far apart, the second with what still waits', async () => {
  const push = cookingPush()
  fry(5)
  bake(30)
  await wait(push, 60)
  expect(titles()).toEqual(['Moqueca no ponto!', 'Broa de milho no ponto!'])
  expect(tell.mock.calls[1]![3]!.body).toMatch(/Ainda tem moqueca no fogão/)
})

it('leaves to the game what gets ready with the player in it, and tells the rest after they leave', async () => {
  const push = cookingPush()
  fry(5)
  bake(12)
  playing = true
  await wait(push, 6)
  playing = false
  await wait(push, 30)
  expect(titles()).toEqual(['Broa de milho no ponto!'])
})

it('does not tell a finished dish again after a restart', async () => {
  fry(5)
  now += 10 * MINUTE_MS
  await wait(cookingPush(), 5)
  expect(tell).not.toHaveBeenCalled()
})

it('waits for the last dish of a queue, then tells them all at once', async () => {
  const push = cookingPush()
  fry(5)
  fry(30)
  await wait(push, 29)
  expect(tell).not.toHaveBeenCalled()
  await wait(push, 30)
  expect(tell).toHaveBeenCalledTimes(1)
  expect(tell.mock.calls[0]![3]!.body).toBe('Já pode tirar 2 pratos do fogão.')
})
