import { ACCOUNT_BACKEND } from '../constants/account'
import type { AccountGateway } from './AccountGateway'
import { HttpAccountGateway } from './HttpAccountGateway'
import { LocalAccountGateway } from './LocalAccountGateway'

let gateway: AccountGateway | undefined

/** The game's one account gateway, picked by ACCOUNT_BACKEND. */
export function accountGateway(): AccountGateway {
  gateway ??= ACCOUNT_BACKEND === 'http' ? new HttpAccountGateway() : new LocalAccountGateway(window.localStorage)
  return gateway
}
