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
  expect(port.save).toHaveBeenCalledWith(device)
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
