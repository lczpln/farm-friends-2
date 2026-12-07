/** Rules for the character's name, shown over the farmer's head to visitors. Unique on the server (see nameKey). */
import { checkName, type NameCheck } from './names'

export const CHARACTER_NAME_MIN_LENGTH = 2
/** Short enough to read over a 24 px farmer's head. */
export const CHARACTER_NAME_MAX_LENGTH = 16

export function validateCharacterName(raw: string): NameCheck {
  return checkName(raw, { min: CHARACTER_NAME_MIN_LENGTH, max: CHARACTER_NAME_MAX_LENGTH })
}
