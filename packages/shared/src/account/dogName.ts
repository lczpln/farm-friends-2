import { checkName, type NameCheck } from './names'

export const DOG_NAME_MAX_LENGTH = 8

// Every accepted character has a glyph in both the text field and the small capitals on the house.
const DOG_LETTERS = /^[a-zA-Z0-9' ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ-]+$/

export function validateDogName(raw: string): NameCheck {
  const checked = checkName(raw, { min: 1, max: DOG_NAME_MAX_LENGTH })
  if (checked.ok && !DOG_LETTERS.test(checked.name)) return { ok: false, problem: 'caracteres' }
  return checked
}
