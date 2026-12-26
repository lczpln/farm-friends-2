import { hasUnreadMineLetter, isMineOpen, MINE_OPEN_LEVEL, type PlayerDoc } from '@ff2/shared'
import { MINE_PIN, MINE_TEXT } from '../constants/mine'
import type { ActionExtra } from '../interaction/ActionBubbles'

/**
 * The bubble that goes into the mine: the icon of the pin that points there (Lucas 2026-12-26), greyed with a padlock while the
 * mouth is boarded, and the Nível that opens it under it until the player reaches it. Past that Nível only Dona Cida's letter
 * is missing, so no Nível shows: it would say what the player already has.
 */
export function mineBubble(doc: PlayerDoc): ActionExtra {
  const iconId = MINE_PIN.icon
  if (isMineOpen(doc)) return { iconId }
  if (isBelowMineLevel(doc))
    return { iconId, empty: true, caption: { lock: true, text: MINE_TEXT.level(MINE_OPEN_LEVEL) } }
  return { iconId, locked: true }
}

/** Why the mouth is boarded for this player. */
export function boardedText(doc: PlayerDoc): string {
  if (isBelowMineLevel(doc)) return MINE_TEXT.locked(MINE_OPEN_LEVEL)
  return hasUnreadMineLetter(doc) ? MINE_TEXT.boardedLetterWaiting : MINE_TEXT.boarded
}

const isBelowMineLevel = (doc: PlayerDoc): boolean => doc.progress.level < MINE_OPEN_LEVEL
