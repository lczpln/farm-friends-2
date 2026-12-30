import {
  luckWords,
  SOCIAL_MSG,
  type ChampionshipLeadNotice,
  type FriendNotice,
  type GiftNotice,
  type GiftsWaitingNotice,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { CHAMPIONSHIP_ICON, leadWords } from '../constants/championship'
import { HUD_ARRIVED } from '../constants/hud'
import { FRIENDS_ICON, FRIENDS_TEXT } from '../constants/friends'
import { LUCK_ICON } from '../constants/luck'
import { GIFT_ICON, GIFT_TEXT } from '../constants/gifts'
import { FriendBook } from '../state/FriendBook'
import { onRoomMessage, type ListenableRoom } from './onRoomMessage'

/**
 * What the server tells the player about friends wherever they play (#165): a request ("Rosa quer ser seu amigo") or
 * an answer, each a notice with its sound (a friend's gift too, #195); the book asks for the list again, so the medal's red dot and the menu's
 * count follow. A visitor's knock on their farmhouse door and a friend's good luck powder are told the same way, and so is the first place of Ana's championship (#930). Entering a map asks for the list too (requests that came while the player was away).
 */
export function listenForFriends(
  scene: Phaser.Scene,
  room: ListenableRoom | undefined,
  /** Shows a notice where the player looks (over the friends sheet while it is open). */
  notify: (text: string, iconId: string) => void,
  play: (id: string) => void,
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
  onRoomMessage<FriendNotice>(room, SOCIAL_MSG.doorKnock, ({ name }) => {
    notify(FRIENDS_TEXT.knocks(name), FRIENDS_ICON.door)
    play(SOUND.notification)
  })
  onRoomMessage<FriendNotice>(room, SOCIAL_MSG.luckThrown, ({ name }) => {
    notify(luckWords(name).body, LUCK_ICON)
    play(SOUND.notification)
  })
  onRoomMessage<ChampionshipLeadNotice>(room, SOCIAL_MSG.championshipLead, (notice) => {
    notify(leadWords(notice), CHAMPIONSHIP_ICON)
    play(notice.change === 'lost' ? SOUND.notification : SOUND.confirm)
  })
  const gifts = giftNotices.get(room)
  if (!gifts) return
  // Building the HUD can precede the farmer's textures by seconds. Keep the queue
  // active until the map is visible so neither the toast nor its sound runs under the loader.
  const arrive = () => {
    gifts.show = (text) => {
      notify(text, GIFT_ICON.gift)
      play(SOUND.notification)
    }
    for (const text of gifts.queue) gifts.show(text)
    gifts.queue.length = 0
  }
  scene.events.once(HUD_ARRIVED, arrive)
  scene.events.once('shutdown', () => {
    scene.events.off(HUD_ARRIVED, arrive)
    giftNotices.delete(room)
  })
}

// The server can send the notice before the first doc, while the map and its HUD are still loading.
interface GiftNotices {
  queue: string[]
  show?: (text: string) => void
}
const giftNotices = new WeakMap<ListenableRoom, GiftNotices>()

export function bufferGifts(room: ListenableRoom): void {
  const gifts: GiftNotices = { queue: [] }
  giftNotices.set(room, gifts)
  const tell = (text: string) => (gifts.show ? gifts.show(text) : gifts.queue.push(text))
  onRoomMessage<GiftNotice>(room, SOCIAL_MSG.giftReceived, ({ name }) => tell(GIFT_TEXT.received(name)))
  onRoomMessage<GiftsWaitingNotice>(room, SOCIAL_MSG.giftsWaiting, ({ count }) => tell(GIFT_TEXT.waiting(count)))
}
