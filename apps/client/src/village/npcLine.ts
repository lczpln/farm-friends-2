import type { CharacterBody } from '@ff2/shared'
import { NEPHEW_WORD } from '../constants/entry'

const COUSIN_WORD: Record<CharacterBody, string> = { homem: 'primo', mulher: 'prima' }
const CHILD_WORD: Record<CharacterBody, string> = { homem: 'menino', mulher: 'menina' }

/** How Tio Cedinho and Ana address their family, and Wilso his patients. */
export function npcLine(line: string, body: CharacterBody): string {
  return line
    .replaceAll('{sobrinho}', NEPHEW_WORD[body])
    .replaceAll('{primo}', COUSIN_WORD[body])
    .replaceAll('{menino}', CHILD_WORD[body])
}
