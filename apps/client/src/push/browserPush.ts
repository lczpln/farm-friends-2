import { isPushEvent, PUSH_ROUTES, type PushDevice, type PushKeyReply } from '@ff2/shared'
import { PUSH_CHOICE_STORAGE_KEY, PUSH_KEY_TIMEOUT_MS, PUSH_MUTED_STORAGE_KEY } from '../constants/push'
import { gameWorker } from '../scenes/gameDownload'
import type { PushChoice, PushPort } from './PushAlerts'

const JSON_HEADERS = { 'Content-Type': 'application/json' }

/** iPadOS calls itself a Mac, but no Mac has a touch screen. */
const isAppleMobile =
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
const isInstalled = window.matchMedia('(display-mode: standalone)').matches

/** The real browser and game server behind `PushAlerts`. */
export const browserPush: PushPort = {
  needsInstall: isAppleMobile && !isInstalled,
  supported: 'PushManager' in window && 'Notification' in window,

  permission: () => Notification.permission,
  askPermission: () => Notification.requestPermission(),

  async serverKey() {
    if (!(await gameWorker())) return null
    const response = await fetch(PUSH_ROUTES.key, { signal: AbortSignal.timeout(PUSH_KEY_TIMEOUT_MS) })
    return response.ok ? ((await response.json()) as PushKeyReply).key : null
  },

  async subscribe(key) {
    const { pushManager } = await worker()
    const found = await pushManager.getSubscription()
    if (found && keyOf(found) === key) return deviceOf(found)
    // Made for another key, the server can no longer write to it.
    await found?.unsubscribe()
    return deviceOf(await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }))
  },

  async unsubscribe() {
    const found = await (await worker()).pushManager.getSubscription()
    await found?.unsubscribe()
    return found?.endpoint
  },

  save: (device) => call('PUT', device),
  forget: (endpoint) => call('DELETE', { endpoint }),

  get choice() {
    return (storage()?.getItem(PUSH_CHOICE_STORAGE_KEY) ?? null) as PushChoice
  },
  set choice(choice) {
    if (choice) storage()?.setItem(PUSH_CHOICE_STORAGE_KEY, choice)
  },

  get muted() {
    return (storage()?.getItem(PUSH_MUTED_STORAGE_KEY) ?? '').split(' ').filter(isPushEvent)
  },
  set muted(muted) {
    storage()?.setItem(PUSH_MUTED_STORAGE_KEY, muted.join(' '))
  },
}

/** The worker once it runs: a browser only subscribes an active one. */
async function worker(): Promise<ServiceWorkerRegistration> {
  if (!(await gameWorker())) throw new Error('Service worker unavailable')
  return navigator.serviceWorker.ready
}

async function call(method: string, body: object): Promise<void> {
  const response = await fetch(PUSH_ROUTES.devices, { method, headers: JSON_HEADERS, body: JSON.stringify(body) })
  if (!response.ok) throw new Error(`${method} ${PUSH_ROUTES.devices}: ${response.status}`)
}

function deviceOf(subscription: PushSubscription): PushDevice {
  return subscription.toJSON() as PushDevice
}

/** The key a subscription was made for, written as the server writes it (base64url). */
function keyOf({ options }: PushSubscription): string | undefined {
  if (!options.applicationServerKey) return undefined
  const bytes = String.fromCharCode(...new Uint8Array(options.applicationServerKey))
  return btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** The browser's storage, or none where it is blocked (private modes may throw on access). */
function storage(): Storage | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}
