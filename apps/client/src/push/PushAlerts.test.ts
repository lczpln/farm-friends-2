import { PUSH_EVENT, type PushEvent, type PushSignUp } from '@ff2/shared'
import { beforeEach, expect, it, vi } from 'vitest'
import { PushAlerts, type PushPort } from './PushAlerts'

const device = { endpoint: 'https://web.push.apple.com/a', keys: { p256dh: 'p', auth: 'a' } }

function browser(over: Partial<PushPort> = {}) {
  let permission: NotificationPermission = 'default'
  return {
    needsInstall: false,
    supported: true,
    permission: () => permission,
    askPermission: vi.fn(async (): Promise<NotificationPermission> => (permission = 'granted')),
    serverKey: vi.fn(async (): Promise<string | null> => 'chave'),
    subscribe: vi.fn(async () => device),
    unsubscribe: vi.fn(async (): Promise<string | undefined> => device.endpoint),
    save: vi.fn(async () => {}),
    forget: vi.fn(async () => {}),
    choice: null,
    muted: [] as readonly PushEvent[],
    ...over,
  } satisfies PushPort
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

it('asks once, turns on from the tap and off again', async () => {
  const port = browser()
  const alerts = new PushAlerts(port)
  await alerts.start()
  expect([alerts.state, alerts.mayAsk]).toEqual(['off', true])
  const turning = alerts.turnOn()
  // Asked within the tap itself, with nothing waited for before it.
  expect(port.askPermission).toHaveBeenCalledOnce()
  expect(await turning).toBe('on')
  expect(port.save).toHaveBeenCalledWith({ ...device, muted: [] })
  expect([port.choice, alerts.mayAsk]).toEqual(['on', false])
  await alerts.turnOff()
  expect(port.forget).toHaveBeenCalledWith(device.endpoint)
  expect([alerts.state, port.choice, alerts.mayAsk]).toEqual(['off', 'off', false])
})

it('tells the server again at each launch, also for the next account on the device', async () => {
  const port = browser({ choice: 'on', permission: () => 'granted' })
  const alerts = new PushAlerts(port)
  await alerts.start()
  expect(alerts.state).toBe('on')
  expect(port.askPermission).not.toHaveBeenCalled()
  await alerts.leave()
  expect(port.forget).toHaveBeenCalledWith(device.endpoint)
  expect(port.choice).toBe('on')
})

it('turns one kind of news off by itself, and leaves the switch where it is when the server cannot be told', async () => {
  const save = vi.fn(async (_device: PushSignUp) => {})
  const alerts = new PushAlerts(browser({ choice: 'on', permission: () => 'granted', save }))
  await alerts.start()
  await alerts.toggle(PUSH_EVENT.harvest)
  expect(save).toHaveBeenLastCalledWith({ ...device, muted: [PUSH_EVENT.harvest] })
  expect([alerts.wants(PUSH_EVENT.harvest), alerts.wants(PUSH_EVENT.dogBark), alerts.state]).toEqual([
    false,
    true,
    'on',
  ])
  save.mockRejectedValueOnce(new Error('rede'))
  await alerts.toggle(PUSH_EVENT.harvest)
  expect(alerts.wants(PUSH_EVENT.harvest)).toBe(false)
  await alerts.toggle(PUSH_EVENT.harvest)
  expect(save).toHaveBeenLastCalledWith({ ...device, muted: [] })
  expect(alerts.wants(PUSH_EVENT.harvest)).toBe(true)
})

it('stays off when the server cannot be told, and says when the browser blocks it', async () => {
  const failing = new PushAlerts(browser({ save: () => Promise.reject(new Error('rede')) }))
  await failing.start()
  expect(await failing.turnOn()).toBe('off')

  const blocked = new PushAlerts(browser({ permission: () => 'denied' }))
  await blocked.start()
  expect([blocked.state, blocked.mayAsk]).toEqual(['blocked', false])
})

it('shows an iPhone in the browser the way to the Home Screen, and nothing where nothing can be sent', async () => {
  const iphone = new PushAlerts(browser({ needsInstall: true, supported: false }))
  await iphone.start()
  expect([iphone.state, iphone.mayAsk]).toEqual(['install', true])

  const keyless = new PushAlerts(browser({ serverKey: async () => null }))
  await keyless.start()
  expect([keyless.state, keyless.mayAsk]).toEqual(['none', false])
})
