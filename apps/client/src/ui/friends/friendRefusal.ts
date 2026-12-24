import { FRIEND_REFUSAL } from '@ff2/shared'
import { AccountError } from '../../account/AccountGateway'
import { FRIENDS_TEXT } from '../../constants/friends'

/** The words for a refusal the server (or the network) gave to a friendship route. */
export function friendRefusalText(error: unknown): string {
  if (!(error instanceof AccountError)) return FRIENDS_TEXT.offline
  const { code, details } = error
  if (code === FRIEND_REFUSAL.theirListFull && typeof details.name === 'string')
    return FRIENDS_TEXT.theirListFull(details.name)
  return code in FRIENDS_TEXT.refusal
    ? FRIENDS_TEXT.refusal[code as keyof typeof FRIENDS_TEXT.refusal]
    : FRIENDS_TEXT.offline
}
