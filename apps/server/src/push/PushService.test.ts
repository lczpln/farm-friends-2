import { MINUTE_MS, PUSH_EVENT, PUSH_SHEETS, type PushDevice } from '@ff2/shared'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { insertPlayerRows, samplePlayerDoc } from '../testing/fixtures'
import { createTestDatabase } from '../testing/testDatabase'
import { MAX_DEVICES, PushDevices } from './PushDevices'
import { PushService, type PushSender } from './PushService'

const OWNER = 'celeste'
const OTHER = 'matilde'
const sheet = PUSH_SHEETS[PUSH_EVENT.dogBark]
const device = (name: string): PushDevice => ({
  endpoint: `https://web.push.apple.com/${name}`,
  keys: { p256dh: `chave-${name}`, auth: `segredo-${name}` },
})

let testDb: Awaited<ReturnType<typeof createTestDatabase>>
let devices: PushDevices
let playing: boolean
let now: number
const send = vi.fn<PushSender>()
const onError = vi.fn()

beforeAll(async () => {
  testDb = await createTestDatabase()
}, 30_000)
afterAll(() => testDb.close())
beforeEach(async () => {
  await testDb.reset()
  for (const id of [OWNER, OTHER]) await insertPlayerRows(testDb.db, samplePlayerDoc(id))
  devices = new PushDevices(testDb.db)
  playing = false
  now = 0
  send.mockReset().mockResolvedValue(true)
  onError.mockReset()
})

const service = () => new PushService({ devices, send, isPlaying: () => playing, now: () => now, onError })
const told = () => send.mock.calls.map(([to]) => to.endpoint).sort()

it('tells every device of a player who is away, and nobody who is playing', async () => {
  for (const name of ['celular', 'tablet']) await devices.add(OWNER, device(name))
  await devices.add(OTHER, device('vizinha'))
  const push = service()
  playing = true
  await push.tell(OWNER, PUSH_EVENT.dogBark)
  expect(send).not.toHaveBeenCalled()
  playing = false
  await push.tell(OWNER, PUSH_EVENT.dogBark)
  expect(told()).toEqual([device('celular').endpoint, device('tablet').endpoint])
  expect(send).toHaveBeenCalledWith(device('celular'), sheet)
})

it('leaves out a device that does not want this news, and tells who does want it', async () => {
  await devices.add(OWNER, { ...device('celular'), muted: [PUSH_EVENT.harvest] })
  await devices.add(OTHER, device('vizinha'))
  expect(await devices.playersWanting(PUSH_EVENT.harvest)).toEqual(new Set([OTHER]))
  const push = service()
  await push.tell(OWNER, PUSH_EVENT.harvest)
  expect(send).not.toHaveBeenCalled()
  await push.tell(OWNER, PUSH_EVENT.dogBark)
  expect(told()).toEqual([device('celular').endpoint])
  // Turned on again there.
  await devices.add(OWNER, device('celular'))
  expect(await devices.playersWanting(PUSH_EVENT.harvest)).toEqual(new Set([OWNER, OTHER]))
})

it('says the same news once in a while, but news about somebody else at once', async () => {
  await devices.add(OWNER, device('celular'))
  const push = service()
  await push.tell(OWNER, PUSH_EVENT.dogBark, 'ladrao')
  now = sheet.quietMs - MINUTE_MS
  await push.tell(OWNER, PUSH_EVENT.dogBark, 'ladrao')
  expect(send).toHaveBeenCalledTimes(1)
  await push.tell(OWNER, PUSH_EVENT.dogBark, 'outro')
  expect(send).toHaveBeenCalledTimes(2)
  now = sheet.quietMs
  await push.tell(OWNER, PUSH_EVENT.dogBark, 'ladrao')
  expect(send).toHaveBeenCalledTimes(3)
})

it('drops a device that is gone, keeps one that only failed, and never throws', async () => {
  for (const name of ['vivo', 'morto', 'falho']) await devices.add(OWNER, device(name))
  const failure = new Error('push service down')
  send.mockImplementation(async ({ endpoint }) => {
    if (endpoint.endsWith('falho')) throw failure
    return !endpoint.endsWith('morto')
  })
  await service().tell(OWNER, PUSH_EVENT.dogBark)
  expect(onError.mock.calls).toEqual([[failure]])
  const kept = (await devices.of(OWNER, PUSH_EVENT.dogBark)).map(({ endpoint }) => endpoint).sort()
  expect(kept).toEqual([device('falho').endpoint, device('vivo').endpoint])
})

it('gives a device to whoever signed in there last, and keeps a player’s latest few', async () => {
  await devices.add(OWNER, device('celular'))
  await devices.add(OTHER, device('celular'))
  expect(await devices.of(OWNER, PUSH_EVENT.dogBark)).toEqual([])
  await devices.remove(OWNER, device('celular').endpoint)
  expect(await devices.of(OTHER, PUSH_EVENT.dogBark)).toEqual([device('celular')])
  vi.useFakeTimers({ toFake: ['Date'] })
  for (let i = 0; i <= MAX_DEVICES; i++) {
    vi.setSystemTime(i * MINUTE_MS)
    await devices.add(OWNER, device(`n${i}`))
  }
  vi.useRealTimers()
  const kept = await devices.of(OWNER, PUSH_EVENT.dogBark)
  expect(kept).toHaveLength(MAX_DEVICES)
  expect(kept).not.toContainEqual(device('n0'))
})

it('says a case in its own words, under the sheet of its event', async () => {
  await devices.add(OWNER, device('celular'))
  const words = { title: 'Carta da Ana', body: 'Sua encomenda chegou.', icon: 'ana-192.png' }
  await service().tell(OWNER, PUSH_EVENT.mail, '', words)
  const mail = PUSH_SHEETS[PUSH_EVENT.mail]
  expect(send).toHaveBeenCalledWith(device('celular'), { ...mail, message: { ...words, tag: PUSH_EVENT.mail } })
})
