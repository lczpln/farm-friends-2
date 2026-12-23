import {
  TRAIL_GATE_KIND,
  trailBiomeOf,
  trailReplyOf,
  type PlayerDoc,
  type PlayerId,
  type TrailFarm,
  type TrailGate,
  type TrailReply,
} from '@ff2/shared'
import { inArray } from 'drizzle-orm'
import type { Database } from '../db/database'
import { players } from '../db/schema'
import type { GameStore } from '../store/GameStore'
import type { FriendService } from './FriendService'

export interface TrailServiceDeps {
  db: Database
  store: GameStore
  friends: FriendService
  /** Whether a player is playing now (`PlayerNotices.isConnected`): a friend's gate shows it. */
  isOnline: (playerId: PlayerId) => boolean
}

/** A farm on the trail and whose it is; the owner's id never leaves the server. */
export interface OwnedTrailFarm extends TrailFarm {
  ownerId: PlayerId
}

export interface NewTrailGate {
  farm: OwnedTrailFarm
  gate: TrailGate
}

/**
 * The gates on the trail (#671): every farm the server holds, in trail order, and what each one is to the player
 * looking: their own, a friend's or another neighbour's. Nobody can block a player or close their farm to visits
 * yet, so every farm counts as open.
 */
export class TrailService {
  constructor(private readonly deps: TrailServiceDeps) {}

  /** Every farm there is now, in no order: what a trail opened now is built from. */
  farms(): OwnedTrailFarm[] {
    return Array.from(this.deps.store.allPlayers(), farmOf)
  }

  /** A farm just made, with the gate every walker sees raised: a neighbour's, its owner has no friends yet. */
  async newGateOf(doc: PlayerDoc): Promise<NewTrailGate> {
    const farm = farmOf(doc)
    const { ownerId, ...place } = farm
    const owner = (await this.characterNames([ownerId])).get(ownerId) ?? ''
    return { farm, gate: { ...place, kind: TRAIL_GATE_KIND.neighbour, owner, online: false } }
  }

  /** The gates of these farms (a trail opened earlier keeps its own) as this player sees them; null without a farm. */
  async trailOf(playerId: PlayerId, farms: readonly OwnedTrailFarm[] = this.farms()): Promise<TrailReply | null> {
    if (!this.deps.store.getPlayer(playerId)) return null
    const friendIds = await this.deps.friends.friendIdsOf(playerId)
    const names = await this.characterNames(farms.map(({ ownerId }) => ownerId))
    return trailReplyOf(
      farms.map(({ ownerId, ...farm }): TrailGate => {
        const gate = { ...farm, owner: names.get(ownerId) ?? '', online: false }
        if (ownerId === playerId) return { ...gate, kind: TRAIL_GATE_KIND.own }
        if (!friendIds.has(ownerId)) return { ...gate, kind: TRAIL_GATE_KIND.neighbour }
        const look = this.deps.store.getPlayer(ownerId)?.look
        return { ...gate, kind: TRAIL_GATE_KIND.friend, online: this.deps.isOnline(ownerId), look }
      }),
    )
  }

  private async characterNames(ids: readonly PlayerId[]): Promise<Map<PlayerId, string>> {
    const rows = await this.deps.db
      .select({ id: players.id, name: players.name })
      .from(players)
      .where(inArray(players.id, [...ids]))
    return new Map(rows.map((row) => [row.id, row.name]))
  }
}

/** A doc's farm on the trail: its biome always read from its point, the doc's own only for a point outside every block. */
function farmOf({ id, createdAt, farm: { name, world, biome } }: PlayerDoc): OwnedTrailFarm {
  return { ownerId: id, farm: name, biome: trailBiomeOf({ world }) ?? biome, createdAt }
}
