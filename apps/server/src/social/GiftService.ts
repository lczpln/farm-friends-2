import {
  checkGift,
  creditGift,
  GIFT_REFUSAL,
  giftsLeft,
  ownsRod,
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
  /** A gift was left for a player who is away. */
  onGiftLeft?: (playerId: string) => void
}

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
    const refusal = checkGift(sender, gift, at)
    if (refusal) return { ok: false, refusal }
    if (ownsRod(receiver, gift.itemId)) return { ok: false, refusal: GIFT_REFUSAL.friendHasRod }
    sendGift(sender, gift, at)
    creditGift(sender, friend.id, at)
    const live = notices.isConnected(friend.id)
    receiver.gifts.waiting.push({
      ...gift,
      id: crypto.randomUUID(),
      fromId: senderId,
      fromName: senderName,
      sentAt: at,
      toldAt: live ? at : null,
    })
    store.markPlayerDirty(senderId, friend.id)
    notices.docChanged(senderId)
    notices.docChanged(friend.id)
    if (live) notices.notify(friend.id, SOCIAL_MSG.giftReceived, { name: senderName } satisfies GiftNotice)
    else this.deps.onGiftLeft?.(friend.id)
    return { ok: true, value: { name: friend.name, giftsLeft: giftsLeft(sender, at) } }
  }
}
