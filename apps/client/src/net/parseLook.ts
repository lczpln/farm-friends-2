import { isCharacterLook, type CharacterLook } from '@ff2/shared'
import { DEFAULT_LOOK } from '../constants/character'

/** A look sent by the room as JSON; the default look when it cannot be read. */
export function parseLook(json: string): CharacterLook {
  try {
    const look: unknown = JSON.parse(json)
    return isCharacterLook(look) ? look : DEFAULT_LOOK
  } catch {
    return DEFAULT_LOOK
  }
}
