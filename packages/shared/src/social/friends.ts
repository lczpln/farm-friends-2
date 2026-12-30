import type { TheftOutlook } from './theft'
import type { CharacterLook } from '../account/characterLook'
import { PLAYER_GROUP_MAX } from '../constants/social'

/**
 * Friends (F3, Lucas 2026-12-09): a player asks another by the character's exact name (case and accents do not
 * count, like `nameKey`); the friendship exists only once the other accepts. The server decides everything; these are
 * the routes, answers and room notices both sides read.
 */
/** HTTP routes of friendship, all behind the session cookie. */
export const FRIEND_ROUTES = {
  /** GET: the player's friends, the requests they received and the ones they sent (`FriendList`). */
  list: '/api/friends',
  /** POST `{ name }`: ask that player to be friends (`FriendRequestReply`). */
  request: '/api/friends/requests',
  /** POST `{ name }`: accept the request that player sent. */
  accept: '/api/friends/accept',
  /** POST `{ name }`: refuse the request that player sent (they may ask again later). */
  refuse: '/api/friends/refuse',
  /** POST `{ name }`: end the friendship with that player (either may ask again later). */
  unfriend: '/api/friends/unfriend',
  /** POST `GiftRequest`: send a friend units of one Bolsa stack (#195; `GiftReply`, or `error` a `GiftRefusal`). */
  gift: '/api/friends/gift',
} as const

/** A player as the friends list shows them: only the character's name (other players' ids never leave the server). */
export interface FriendEntry {
  name: string
}

/**
 * A friend as the list shows them (#166): their Nível (the player row's mirror, refreshed by the flush every few
 * seconds), their farm's name (what a visit asks for), whether they are playing right now (a seat in any room), and
 * their look (the list cuts their head from it).
 */
export interface Friend extends FriendEntry {
  level: number
  farm: string
  online: boolean
  look: CharacterLook
  /** What the asker could still take from this farm today (#651), when the server knows both. */
  steal?: TheftOutlook
}

export interface FriendList {
  /** By name. */
  friends: Friend[]
  /** Requests waiting for this player's answer, oldest first. */
  received: FriendEntry[]
  /** Requests this player sent that the other has not answered yet. */
  sent: FriendEntry[]
}

/** Whether a player with this many accepted friends has room for no more. */
export function friendsAreFull(friendCount: number): boolean {
  return friendCount >= PLAYER_GROUP_MAX
}

/**
 * What a request did: `enviado` waits for the other's answer (also when it was already sent: a request is never
 * stored twice); `aceito` made them friends at once (the other had already asked); `amigos` they already were.
 */
export type FriendRequestOutcome = 'enviado' | 'aceito' | 'amigos'

export interface FriendRequestReply {
  outcome: FriendRequestOutcome
  /** The other player's name as they wrote it (the player may have typed it in another case or without accents). */
  name: string
}

/** Why a friendship route said no (the `error` of the answer). */
export const FRIEND_REFUSAL = {
  /** No player has that name. */
  unknownName: 'ninguem-com-esse-nome',
  /** The name is the player's own. */
  self: 'voce-mesmo',
  /** Accept or refuse: that player has no request waiting for this one. */
  noRequest: 'sem-pedido',
  /** The player has no character yet (cannot have friends before having a name). */
  noCharacter: 'sem-personagem',
  /** Asking or accepting with `PLAYER_GROUP_MAX` friends already. */
  listFull: 'lista-de-amigos-cheia',
  /** The other player has that many: nothing is sent or accepted (`FriendRefusalReply.name` says who). */
  theirListFull: 'lista-do-outro-cheia',
  /** Unfriend: that player is not a friend. */
  notFriends: 'nao-sao-amigos',
} as const
export type FriendRefusal = (typeof FRIEND_REFUSAL)[keyof typeof FRIEND_REFUSAL]

/** The body of a refused friendship route. */
export interface FriendRefusalReply {
  error: FriendRefusal
  /** The other player's name as they wrote it, when the refusal is about them. */
  name?: string
}

/**
 * Notices the server pushes to a player wherever they are playing (farm or village room), so a request or an answer
 * shows at once.
 */
export const SOCIAL_MSG = {
  /** server -> player: someone asked to be your friend (`FriendNotice`). */
  friendRequest: 'friendRequest',
  /** server -> player: someone accepted your request (`FriendNotice`). */
  friendAccepted: 'friendAccepted',
  /** server -> player: a friend sent you a gift, waiting in your mailbox (`GiftNotice`, #195). */
  giftReceived: 'giftReceived',
  giftsWaiting: 'giftsWaiting',
  /** server -> player: a visitor knocks on your farmhouse door while you play on another map (`FriendNotice`). */
  doorKnock: 'doorKnock',
  /** A friend threw good luck powder while the owner is out on their farm (#359). */
  luckThrown: 'luckThrown',
  /** The first place of Ana's fishing championship changed (`ChampionshipLeadNotice`, #930). */
  championshipLead: 'championshipLead',
} as const

export interface FriendNotice {
  name: string
}

/** The gift route's body (#195): to whom, and which units of which Bolsa stack. */
export interface GiftRequest {
  name: string
  itemId: string
  quality: number
  qty: number
}

/** The gift route's answer: the friend's name as written, and the item units the sender may still give today. */
export interface GiftReply {
  name: string
  giftsLeft: number
}

export type GiftNotice = FriendNotice
export interface GiftsWaitingNotice {
  count: number
}
