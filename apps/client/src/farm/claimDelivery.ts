import type { Letter } from '@ff2/shared'
import type { FarmSession } from './FarmSession'

/** Predict inventory normally, but wait for the authoritative mailbox before showing the delivery.
 * A reconnect may replace the prediction with a snapshot without emitting an 'answered' event. */
export function claimDelivery(
  session: FarmSession,
  id: string,
  itemId: string | undefined,
  done: (confirmed?: Letter) => void,
): (() => void) | undefined {
  const { refusal, readMail } = session.run({ type: 'claimOrder', id, itemId })
  if (refusal) {
    done()
    return
  }
  const stop = session.store.onChange(() => {
    if (session.pendingCommands) return
    stop()
    const mail = session.store.doc.mailbox.find((entry) => entry.id === id)
    if (mail) {
      const claimed = itemId && mail.attachments?.some((row) => row.itemId === itemId && row.claimedAt !== undefined)
      done(claimed ? mail : undefined)
    } else done(readMail && readMail.kind !== 'gift' ? readMail : undefined)
  })
  return stop
}
