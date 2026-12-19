import type { CharacterBody } from '@ff2/shared'
import { NEPHEW_WORD } from '../constants/entry'

const COUSIN_WORD: Record<CharacterBody, string> = { homem: 'primo', mulher: 'prima' }

/** How Tio Cedinho and Ana address their family. */
export function npcLine(line: string, body: CharacterBody): string {
  return line.replaceAll('{sobrinho}', NEPHEW_WORD[body]).replaceAll('{primo}', COUSIN_WORD[body])
}
