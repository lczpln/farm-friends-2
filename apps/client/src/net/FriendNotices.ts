import { SOCIAL_MSG, type FriendNotice, type GiftNotice } from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { FRIENDS_ICON, FRIENDS_TEXT } from '../constants/friends'
import { GIFT_TEXT } from '../constants/gifts'
import { FriendBook } from '../state/FriendBook'
import { onRoomMessage, type ListenableRoom } from './onRoomMessage'

/**
 * What the server tells the player about friends wherever they play (#165): a request ("Rosa quer ser seu amigo") or
 * an answer, each a notice with its sound (a friend's gift too, #195); the book asks for the list again, so the medal's red dot and the menu's
 * count follow. Entering a map asks for the list too (requests that came while the player was away).
 */
export function listenForFriends(
  scene: Phaser.Scene,
  room: ListenableRoom | undefined,
  /** Shows a notice where the player looks (over the friends sheet while it is open). */
  notify: (text: string, iconId: string) => void,
  play: (id: string) => void,
  /** A friend's gift landed in the Bolsa (#195): its button hops and wears its green pip. */
  onGift: () => void,
): void {
  const book = FriendBook.of(scene.game)
  void book.refresh()
  if (!room) return
  const tell = (text: string) => {
    notify(text, FRIENDS_ICON.friends)
    play(SOUND.notification)
    void book.refresh()
  }
  onRoomMessage<FriendNotice>(room, SOCIAL_MSG.friendRequest, ({ name }) => tell(FRIENDS_TEXT.wantsFriend(name)))
  onRoomMessage<FriendNotice>(room, SOCIAL_MSG.friendAccepted, ({ name }) => tell(FRIENDS_TEXT.acceptedYou(name)))
  // The gift is already in the Bolsa (the room sends the doc again); the notice shows what came, its icon after it.
  onRoomMessage<GiftNotice>(room, SOCIAL_MSG.giftReceived, ({ name, itemId, qty }) => {
    notify(GIFT_TEXT.received(name, qty), itemId)
    play(SOUND.notification)
    onGift()
  })
}
