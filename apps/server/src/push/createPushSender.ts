import { SECOND_MS } from '@ff2/shared'
import { sendNotification, WebPushError } from 'web-push'
import type { VapidIdentity } from '../config/env'
import type { PushSender } from './PushService'

/** What a push service answers for a device that will never hear from us again. */
const GONE_STATUS: readonly number[] = [404, 410]
const SEND_TIMEOUT_MS = 10 * SECOND_MS

/** Sends notifications to the browsers' push services, signed as this server. */
export function createPushSender(vapidDetails: VapidIdentity): PushSender {
  return async (device, sheet) => {
    try {
      await sendNotification(device, JSON.stringify(sheet.message), {
        vapidDetails,
        TTL: sheet.keepMs / SECOND_MS,
        urgency: sheet.urgent ? 'high' : 'normal',
        // While the phone is off, the newest news of a kind takes the place of the one before.
        topic: sheet.message.tag,
        timeout: SEND_TIMEOUT_MS,
      })
      return true
    } catch (error) {
      if (error instanceof WebPushError && GONE_STATUS.includes(error.statusCode)) return false
      throw error
    }
  }
}
