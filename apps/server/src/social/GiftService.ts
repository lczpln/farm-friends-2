import {
  checkGiftRoom,
  GIFT_REFUSAL,
  giftsLeft,
  receiveGift,
  sendGift,
  SOCIAL_MSG,
  type EpochMs,
  type Gift,
  type GiftNotice,
  type GiftRefusal,
  type GiftReply,
} from '@ff2/shared'
import type { GameStore } from '../store/GameStore'
import type { FriendService } from './FriendService'
import type { PlayerNotices } from './PlayerNotices'

export type GiftResult = { ok: true; value: GiftReply } | { ok: false; refusal: GiftRefusal }

export interface GiftDeps {
  friends: FriendService
  store: GameStore
  notices: PlayerNotices
  now: () => EpochMs
}

/**
 * Gifts between friends (#195). The server checks the friendship, the sender's Bolsa and the room in the friend's, moves the units from one doc to
 * the other in the GameStore (both kept in memory, online or not), and every room showing either player sends that
 * player's doc again; the friend also hears who sent what.
 */
export class GiftService {
  constructor(private readonly deps: GiftDeps) {}

  async give(senderId: string, rawName: unknown, gift: Gift): Promise<GiftResult> {
    const { friends, store, notices, now } = this.deps
    const friend = await friends.friendNamed(senderId, rawName)
    const senderName = await friends.nameOf(senderId)
    if (!friend || !senderName) return { ok: false, refusal: GIFT_REFUSAL.notFriend }
    const sender = store.getPlayer(senderId)
    const receiver = store.getPlayer(friend.id)
    if (!sender || !receiver) return { ok: false, refusal: GIFT_REFUSAL.notFriend }

    // Nothing awaits between the check and the move: the docs cannot change in between.
    const at = now()
    const refusal = checkGiftRoom(receiver, gift) ?? sendGift(sender, gift, at)
    if (refusal) return { ok: false, refusal }
    receiveGift(receiver, gift)
    store.markPlayerDirty(senderId, friend.id)
    notices.docChanged(senderId)
    notices.docChanged(friend.id)
    notices.notify(friend.id, SOCIAL_MSG.giftReceived, { name: senderName, ...gift } satisfies GiftNotice)
    return { ok: true, value: { name: friend.name, giftsLeft: giftsLeft(sender, at) } }
  }
}
