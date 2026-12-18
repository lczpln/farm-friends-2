import { AccountError } from '../../account/AccountGateway'
import { FRIENDS_TEXT } from '../../constants/friends'

/** The words for a refusal the server (or the network) gave to a friendship route. */
export function friendRefusalText(error: unknown): string {
  if (!(error instanceof AccountError)) return FRIENDS_TEXT.offline
  const code = error.code
  return code in FRIENDS_TEXT.refusal
    ? FRIENDS_TEXT.refusal[code as keyof typeof FRIENDS_TEXT.refusal]
    : FRIENDS_TEXT.offline
}
