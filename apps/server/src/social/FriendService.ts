import {
  FRIEND_REFUSAL,
  friendsAreFull,
  nameKey,
  SOCIAL_MSG,
  theftOutlook,
  type EpochMs,
  type PlayerDoc,
  type CharacterLook,
  type Friend,
  type FriendEntry,
  type FriendList,
  type FriendNotice,
  type FriendRefusal,
  type FriendRequestReply,
} from '@ff2/shared'
import { and, asc, count, eq, inArray, or } from 'drizzle-orm'
import type { Database } from '../db/database'
import { farms, friendships, players } from '../db/schema'
import { friendRequestStep, orderedPair, type FriendLink } from './friendRules'
import type { PlayerNotices } from './PlayerNotices'

type FriendRefused = {
  ok: false
  refusal: FriendRefusal
  /** The other player's name, when the refusal is about them. */
  name?: string
}
export type FriendResult<T> = { ok: true; value: T } | FriendRefused

export interface Named {
  id: string
  name: string
}

/** What the list shows of another player (a friend's farm and look; a request shows only the name). */
interface Shown {
  name: string
  level: number
  look: CharacterLook
  farm: string
}

/** The rows of the player's friendships (accepted requests only). */
const friendshipsOf = (playerId: string) =>
  and(eq(friendships.status, 'accepted'), or(eq(friendships.playerA, playerId), eq(friendships.playerB, playerId)))

async function friendCount(db: Database, playerId: string): Promise<number> {
  const [row] = await db.select({ friends: count() }).from(friendships).where(friendshipsOf(playerId))
  return row?.friends ?? 0
}

/**
 * Friendship by character name (issue #165). The server alone decides: it finds the player by name, keeps one row per
 * pair, and tells the other player at once when they are playing (`PlayerNotices`).
 */
export class FriendService {
  constructor(
    private readonly db: Database,
    private readonly notices: PlayerNotices,
    /** The players' docs and the game's clock, for what each friend's farm still allows (#651). */
    private readonly game?: { docOf(id: string): PlayerDoc | undefined; now(): EpochMs },
  ) {}

  async list(playerId: string): Promise<FriendList> {
    const rows = await this.db
      .select({
        playerA: friendships.playerA,
        playerB: friendships.playerB,
        requesterId: friendships.requesterId,
        status: friendships.status,
      })
      .from(friendships)
      .where(or(eq(friendships.playerA, playerId), eq(friendships.playerB, playerId)))
      .orderBy(asc(friendships.createdAt))
    const others = rows.map((row) => (row.playerA === playerId ? row.playerB : row.playerA))
    const shown = await this.shownOf(others)
    const list: FriendList = { friends: [], received: [], sent: [] }
    rows.forEach((row, i) => {
      const id = others[i]!
      const other = shown.get(id)
      if (!other) return
      const entry: FriendEntry = { name: other.name }
      if (row.status === 'accepted') list.friends.push(this.friendOf(id, other, playerId))
      else if (row.requesterId === playerId) list.sent.push(entry)
      else list.received.push(entry)
    })
    list.friends.sort((one, other) => one.name.localeCompare(other.name, 'pt-BR'))
    return list
  }

  async request(playerId: string, rawName: unknown): Promise<FriendResult<FriendRequestReply>> {
    const me = await this.player(playerId)
    if (!me) return { ok: false, refusal: FRIEND_REFUSAL.noCharacter }
    const other = await this.playerNamed(rawName)
    if (!other) return { ok: false, refusal: FRIEND_REFUSAL.unknownName }
    if (other.id === playerId) return { ok: false, refusal: FRIEND_REFUSAL.self }

    const pair = orderedPair(playerId, other.id)
    const step = friendRequestStep(await this.link(pair), playerId)
    if (step.write === 'pending') {
      const full = await this.fullList(this.db, playerId, other)
      if (full) return full
      // A request from the other side at the same moment hits the key: it is theirs to accept, nothing is lost.
      await this.db
        .insert(friendships)
        .values({ ...pair, requesterId: playerId, status: 'pending' })
        .onConflictDoNothing()
      this.tell(other.id, SOCIAL_MSG.friendRequest, me.name)
    } else if (step.write === 'accept') {
      const full = await this.acceptWithRoom(playerId, other)
      if (full) return full
      this.tell(other.id, SOCIAL_MSG.friendAccepted, me.name)
    }
    return { ok: true, value: { outcome: step.outcome, name: other.name } }
  }

  /** Accepts the request the named player sent this one. */
  async accept(playerId: string, rawName: unknown): Promise<FriendResult<FriendEntry>> {
    const found = await this.requestFrom(playerId, rawName)
    if (!found.ok) return found
    const full = await this.acceptWithRoom(playerId, found.value)
    if (full) return full
    const me = await this.player(playerId)
    if (me) this.tell(found.value.id, SOCIAL_MSG.friendAccepted, me.name)
    return { ok: true, value: { name: found.value.name } }
  }

  /** Refuses the request the named player sent this one: it is deleted, quietly (they are not told). */
  async refuse(playerId: string, rawName: unknown): Promise<FriendResult<FriendEntry>> {
    const found = await this.requestFrom(playerId, rawName)
    if (!found.ok) return found
    const pair = orderedPair(playerId, found.value.id)
    await this.db
      .delete(friendships)
      .where(
        and(
          eq(friendships.playerA, pair.playerA),
          eq(friendships.playerB, pair.playerB),
          eq(friendships.status, 'pending'),
        ),
      )
    return { ok: true, value: { name: found.value.name } }
  }

  /** Ends the friendship with the named player, quietly (they are not told); either may ask again later. */
  async unfriend(playerId: string, rawName: unknown): Promise<FriendResult<FriendEntry>> {
    const friend = await this.friendNamed(playerId, rawName)
    if (!friend) return { ok: false, refusal: FRIEND_REFUSAL.notFriends }
    const pair = orderedPair(playerId, friend.id)
    await this.db
      .delete(friendships)
      .where(
        and(
          eq(friendships.playerA, pair.playerA),
          eq(friendships.playerB, pair.playerB),
          eq(friendships.status, 'accepted'),
        ),
      )
    return { ok: true, value: { name: friend.name } }
  }

  /** Whether the two players are friends: a request the other accepted (a pending one does not count). */
  async areFriends(one: string, other: string): Promise<boolean> {
    if (one === other) return false
    return (await this.link(orderedPair(one, other)))?.status === 'accepted'
  }

  /** The ids of the player's friends (accepted requests only). */
  async friendIdsOf(playerId: string): Promise<Set<string>> {
    const rows = await this.db
      .select({ playerA: friendships.playerA, playerB: friendships.playerB })
      .from(friendships)
      .where(friendshipsOf(playerId))
    return new Set(rows.map((row) => (row.playerA === playerId ? row.playerB : row.playerA)))
  }

  /** The named player, when they are this player's friend (#195: gifts go only to friends). */
  async friendNamed(playerId: string, rawName: unknown): Promise<Named | null> {
    const other = await this.playerNamed(rawName)
    if (!other || !(await this.areFriends(playerId, other.id))) return null
    return other
  }

  /** The player's character name, when they have one. */
  async nameOf(playerId: string): Promise<string | null> {
    return (await this.player(playerId))?.name ?? null
  }

  /** The named player, when they have a request waiting for this one's answer. */
  private async requestFrom(playerId: string, rawName: unknown): Promise<FriendResult<Named>> {
    const other = await this.playerNamed(rawName)
    if (!other) return { ok: false, refusal: FRIEND_REFUSAL.unknownName }
    const link = await this.link(orderedPair(playerId, other.id))
    if (link?.status !== 'pending' || link.requesterId !== other.id)
      return { ok: false, refusal: FRIEND_REFUSAL.noRequest }
    return { ok: true, value: other }
  }

  /**
   * Accepts the pair's request when both have room, else says whose list is full and leaves the request waiting. Both
   * player rows are locked, in the pair's order, so two requests accepted at once never take the same last place.
   */
  private async acceptWithRoom(playerId: string, other: Named): Promise<FriendRefused | null> {
    const pair = orderedPair(playerId, other.id)
    return this.db.transaction(async (tx) => {
      for (const id of [pair.playerA, pair.playerB])
        await tx.select({ id: players.id }).from(players).where(eq(players.id, id)).for('update')
      const full = await this.fullList(tx, playerId, other)
      if (full) return full
      await tx
        .update(friendships)
        .set({ status: 'accepted', acceptedAt: new Date() })
        .where(and(eq(friendships.playerA, pair.playerA), eq(friendships.playerB, pair.playerB)))
      return null
    })
  }

  /** The refusal when either player has no room for one more friend, the asker's own list first. */
  private async fullList(db: Database, playerId: string, other: Named): Promise<FriendRefused | null> {
    if (friendsAreFull(await friendCount(db, playerId))) return { ok: false, refusal: FRIEND_REFUSAL.listFull }
    if (friendsAreFull(await friendCount(db, other.id)))
      return { ok: false, refusal: FRIEND_REFUSAL.theirListFull, name: other.name }
    return null
  }

  private async link(pair: { playerA: string; playerB: string }): Promise<FriendLink | null> {
    const [row] = await this.db
      .select({ status: friendships.status, requesterId: friendships.requesterId })
      .from(friendships)
      .where(and(eq(friendships.playerA, pair.playerA), eq(friendships.playerB, pair.playerB)))
    return row ?? null
  }

  private async player(id: string): Promise<Named | null> {
    const [row] = await this.db.select({ id: players.id, name: players.name }).from(players).where(eq(players.id, id))
    return row ?? null
  }

  /** The player with that character name; case, accents and extra spaces do not count (names are unique by key). */
  private async playerNamed(rawName: unknown): Promise<Named | null> {
    if (typeof rawName !== 'string') return null
    const key = nameKey(rawName)
    if (!key) return null
    const [row] = await this.db
      .select({ id: players.id, name: players.name })
      .from(players)
      .where(eq(players.nameKey, key))
    return row ?? null
  }

  /** A friend's line: online while they hold a seat in any room (farm, village, mine, a friend's farm). */
  private friendOf(id: string, other: Shown, askerId: string): Friend {
    const online = this.notices.isConnected(id)
    const friend: Friend = { name: other.name, level: other.level, farm: other.farm, online, look: other.look }
    const owner = this.game?.docOf(id)
    const asker = this.game?.docOf(askerId)
    if (owner && asker) friend.steal = theftOutlook(owner, asker, this.game!.now())
    return friend
  }

  private async shownOf(ids: readonly string[]): Promise<Map<string, Shown>> {
    if (ids.length === 0) return new Map()
    const rows = await this.db
      .select({ id: players.id, name: players.name, level: players.level, look: players.look, farm: farms.name })
      .from(players)
      .leftJoin(farms, eq(farms.ownerId, players.id))
      .where(inArray(players.id, [...ids]))
    return new Map(
      rows.map((row) => [row.id, { name: row.name, level: row.level, look: row.look, farm: row.farm ?? '' }]),
    )
  }

  private tell(playerId: string, type: string, name: string): void {
    this.notices.notify(playerId, type, { name } satisfies FriendNotice)
  }
}
