import { PUSH_EVENT, PUSH_SHEETS, type PushWords } from './pushEvents'

/** Which friend threw good luck powder on the player's plants (#359, Lucas 2026-12-30). */
export function luckWords(friend: string): PushWords {
  const { title, icon } = PUSH_SHEETS[PUSH_EVENT.luck].message
  return { title, body: `${friend} jogou pozinho de boa sorte na sua horta!`, icon }
}
