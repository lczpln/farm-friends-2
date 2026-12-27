import { expect, it } from 'vitest'
import { isPushDevice, isPushEndpoint } from './pushProtocol'

const endpoint = 'https://web.push.apple.com/QOy'
const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }

it('takes the browsers’ own push services and no other address the server could be sent to', () => {
  for (const good of [
    endpoint,
    'https://fcm.googleapis.com/fcm/send/abc:def',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://wns2-by3p.notify.windows.com/w/?token=abc',
  ])
    expect(isPushEndpoint(good), good).toBe(true)
  for (const bad of [
    'http://web.push.apple.com/a',
    'https://localhost/a',
    'https://evilpush.apple.com.example.com/a',
    'https://example.com/https://web.push.apple.com/a',
    'https://notpush.apple.com.br/a',
    'https://web.push.apple.com:22/a',
    'https://web.push.apple.com@10.0.0.1/a',
    `${endpoint}${'x'.repeat(1024)}`,
    null,
  ])
    expect(isPushEndpoint(bad), String(bad)).toBe(false)
})

it('needs both keys at the sizes the standard sets', () => {
  expect(isPushDevice({ endpoint, keys })).toBe(true)
  expect(isPushDevice({ endpoint, keys: { ...keys, auth: 'curta' } })).toBe(false)
  expect(isPushDevice({ endpoint })).toBe(false)
  expect(isPushDevice(null)).toBe(false)
})
