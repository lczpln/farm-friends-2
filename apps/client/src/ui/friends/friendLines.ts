import type { FriendList } from '@ff2/shared'
import { FRIENDS_TEXT } from '../../constants/friends'

/** A heading over a section, or one person in it (or the hint of an empty list). */
export type FriendLine =
  | { key: string; kind: 'heading'; text: string }
  | { key: string; kind: 'received' | 'sent'; name: string }
  | { key: string; kind: 'friend'; name: string; level: number }
  | { key: string; kind: 'empty'; text: string }

/**
 * The friends sheet's lines, in order: the requests to answer first, then the friends, then the requests sent. A
 * person's key is their name alone, so a line keeps its key when it moves between sections (an accepted request rides
 * into the friends) and the sheet can move it instead of drawing a new one.
 */
export function friendLines(list: FriendList): FriendLine[] {
  const lines: FriendLine[] = []
  const heading = (text: string, count: number) => {
    if (count > 0) lines.push({ key: `titulo:${text}`, kind: 'heading', text })
  }
  heading(FRIENDS_TEXT.received, list.received.length)
  for (const { name } of list.received) lines.push({ key: personKey(name), kind: 'received', name })
  heading(FRIENDS_TEXT.friends, list.friends.length)
  for (const { name, level } of list.friends) lines.push({ key: personKey(name), kind: 'friend', name, level })
  heading(FRIENDS_TEXT.sent, list.sent.length)
  for (const { name } of list.sent) lines.push({ key: personKey(name), kind: 'sent', name })
  if (lines.length === 0) lines.push({ key: 'vazio', kind: 'empty', text: FRIENDS_TEXT.empty })
  return lines
}

export const personKey = (name: string) => `pessoa:${name}`

/** How far the list may scroll: none while it fits its window. */
export function maxScroll(contentHeight: number, windowHeight: number): number {
  return Math.max(0, contentHeight - windowHeight)
}
