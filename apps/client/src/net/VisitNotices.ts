import { FARM_MSG, VISITOR_EVENT, type VisitorNotice } from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { FRIENDS_ICON, FRIENDS_TEXT } from '../constants/friends'
import { onRoomMessage, type ListenableRoom } from './onRoomMessage'

/** What the owner sees and hears for a visitor's coming or going; undefined for a message it cannot read. */
export interface VisitShown {
  text: string
  iconId: string
  /** Only an arrival rings: a friend leaving is quiet (#169). */
  soundId?: string
}

export function visitShown(notice: unknown): VisitShown | undefined {
  if (typeof notice !== 'object' || notice === null) return undefined
  const { event, name } = notice as Partial<VisitorNotice>
  if (typeof name !== 'string' || name === '') return undefined
  if (event === VISITOR_EVENT.waiting) {
    return { text: FRIENDS_TEXT.visitorWaiting(name), iconId: FRIENDS_ICON.friends, soundId: SOUND.visitArrives }
  }
  if (event === VISITOR_EVENT.arrived) {
    return { text: FRIENDS_TEXT.visitorArrived(name), iconId: FRIENDS_ICON.friends, soundId: SOUND.visitArrives }
  }
  if (event === VISITOR_EVENT.left) return { text: FRIENDS_TEXT.visitorLeft(name), iconId: FRIENDS_ICON.friends }
  return undefined
}

/**
 * The owner is told when a friend comes onto the farm or leaves it (#169). The server decides who came and only tells
 * an owner who is there, so a visitor's own room never hears this.
 */
export function listenForVisits(
  room: ListenableRoom | undefined,
  notify: (text: string, iconId: string) => void,
  play: (id: string) => void,
): void {
  if (!room) return
  onRoomMessage<unknown>(room, FARM_MSG.visitor, (notice) => {
    const shown = visitShown(notice)
    if (!shown) return
    notify(shown.text, shown.iconId)
    if (shown.soundId) play(shown.soundId)
  })
}
