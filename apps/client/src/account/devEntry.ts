import { CharacterDraft } from '../character/CharacterDraft'
import { DEV_PLAYER_NAME } from '../constants/account'
import type { AccountGateway } from './AccountGateway'

/** Letters after DEV_PLAYER_NAME that tell scripted players apart (names are unique on the server). */
const DEV_NAME_SUFFIX_LENGTH = 6
const BASE36 = 36

const freshDevName = () =>
  `${DEV_PLAYER_NAME}${Math.random()
    .toString(BASE36)
    .slice(2, 2 + DEV_NAME_SUFFIX_LENGTH)}`

/**
 * Scripted checks (?debug, ?perf in a dev-login build) skip the entry screens but still play on the server: the page
 * keeps its signed-in dev player, or signs in a new one and gives it a character and a farm.
 */
export async function enterAsDevPlayer(gateway: AccountGateway): Promise<void> {
  const session = (await gateway.getSession()) ?? (await gateway.signInDev(freshDevName()))
  const profile = await gateway.getProfile()
  if (!profile.character || !profile.characterName)
    await gateway.saveCharacter(session.name, new CharacterDraft().look())
  if (!profile.farm) await gateway.createFarm(`Sitio ${session.name}`)
}
