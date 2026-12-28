import { PUSH_EVENT, PUSH_SHEETS, type PushWords } from './pushEvents'

/** Who knocks on the farmhouse door (Lucas 2026-12-28). */
export function knockWords(visitor: string): PushWords {
  const { title, icon } = PUSH_SHEETS[PUSH_EVENT.knock].message
  return { title, body: `${visitor} está batendo na sua porta.`, icon }
}
