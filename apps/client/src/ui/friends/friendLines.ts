import { PLAYER_GROUP_MAX, type Friend, type FriendList } from '@ff2/shared'
import { FRIENDS_TEXT } from '../../constants/friends'

/** A heading over a section, or one person in it (or the hint of an empty list). */
export type FriendLine =
  | { key: string; kind: 'heading'; text: string }
  | { key: string; kind: 'received' | 'sent'; name: string }
  | ({ key: string; kind: 'friend' } & Friend)
  | { key: string; kind: 'empty'; text: string }

/**
 * The friends sheet's lines, in order: the requests to answer first, then the friends, then the requests sent. A
 * person's key is their name alone, so a line keeps its key when it moves between sections (an accepted request rides
 * into the friends) and the sheet can move it instead of drawing a new one.
 */
export function friendLines(list: FriendList): FriendLine[] {
  const lines: FriendLine[] = []
  // Keyed by section: the friends' heading keeps its line as its count changes.
  const heading = (section: keyof FriendList, text: string) => {
    if (list[section].length > 0) lines.push({ key: `titulo:${section}`, kind: 'heading', text })
  }
  heading('received', FRIENDS_TEXT.received)
  for (const { name } of list.received) lines.push({ key: personKey(name), kind: 'received', name })
  heading('friends', FRIENDS_TEXT.friends(list.friends.length, PLAYER_GROUP_MAX))
  for (const friend of list.friends) lines.push({ key: personKey(friend.name), kind: 'friend', ...friend })
  heading('sent', FRIENDS_TEXT.sent)
  for (const { name } of list.sent) lines.push({ key: personKey(name), kind: 'sent', name })
  if (lines.length === 0) lines.push({ key: 'vazio', kind: 'empty', text: FRIENDS_TEXT.empty })
  return lines
}

export const personKey = (name: string) => `pessoa:${name}`

const CUT_MARK = '...'

/**
 * The text as it fits `maxWidth` (a long name or farm on a narrow line): whole when it fits, else cut and ended with
 * dots. `widthOf` measures a text in the font it is drawn in.
 */
export function fitText(text: string, maxWidth: number, widthOf: (text: string) => number): string {
  if (widthOf(text) <= maxWidth) return text
  for (let end = text.length - 1; end > 0; end--) {
    const cut = `${text.slice(0, end).trimEnd()}${CUT_MARK}`
    if (widthOf(cut) <= maxWidth) return cut
  }
  return CUT_MARK
}

/** Snap at whole people like Danilo's receipt. Leave room for the current section title at every stop. */
export function friendStops(lines: { heading: boolean; height: number }[], windowHeight: number): number[] {
  const total = lines.reduce((sum, line) => sum + line.height, 0)
  const stops = [0]
  let y = 0
  let title = 0
  for (const line of lines) {
    if (line.heading) title = line.height
    else {
      const offset = y - title
      if (offset > 0) stops.push(offset)
      if (offset + windowHeight >= total) break
    }
    y += line.height
  }
  return stops
}
