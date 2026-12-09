import type { AccountGateway } from './AccountGateway'
import { HttpAccountGateway } from './HttpAccountGateway'

let gateway: AccountGateway | undefined

/** The game's one account gateway: the game server's routes (there is no play without the server). */
export function accountGateway(): AccountGateway {
  gateway ??= new HttpAccountGateway()
  return gateway
}
