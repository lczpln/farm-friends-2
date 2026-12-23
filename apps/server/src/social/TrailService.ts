import {
  settleDaySuggestions,
  TRAIL_GATE_KIND,
  trailBiomeOf,
  trailReplyOf,
  type EpochMs,
  type PlayerDoc,
  type PlayerId,
  type TrailFarm,
  type TrailGate,
  type TrailGateKind,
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
  now: () => EpochMs
  /** Whether a player is playing now (`PlayerNotices.isConnected`): a friend's gate shows it. */
  isOnline: (playerId: PlayerId) => boolean
}

/**
 * The gates on a player's trail (#337, part 2): their own farm, their friends' and the day's suggested neighbours, north
 * to south. The server alone picks the suggestions (from every farm it holds) and keeps them in the player's doc for
 * the day. Nobody can block a player or close their farm to visits yet, so every farm counts as open.
 */
export class TrailService {
  constructor(private readonly deps: TrailServiceDeps) {}

  /** The player's trail; null when they have no farm yet. */
  async trailOf(playerId: PlayerId): Promise<TrailReply | null> {
    const { store, friends, now } = this.deps
    const own = store.getPlayer(playerId)
    if (!own) return null
    const friendIds = await friends.friendIdsOf(playerId)
    const before = own.trail.ids.join()
    const beforeDay = own.trail.day
    const suggested = settleDaySuggestions(
      own.trail,
      { id: own.id, world: own.farm.world },
      friendIds,
      this.candidates(),
      now(),
    )
    if (own.trail.ids.join() !== before || own.trail.day !== beforeDay) store.markPlayerDirty(playerId)

    const shown: { doc: PlayerDoc; kind: TrailGateKind }[] = [{ doc: own, kind: TRAIL_GATE_KIND.own }]
    for (const id of friendIds) this.add(shown, id, TRAIL_GATE_KIND.friend)
    for (const id of suggested) this.add(shown, id, TRAIL_GATE_KIND.suggested)
    const names = await this.characterNames(shown.map(({ doc }) => doc.id))
    return trailReplyOf(
      shown.map(({ doc, kind }) =>
        gateOf(doc, kind, names.get(doc.id) ?? '', kind === TRAIL_GATE_KIND.friend && this.deps.isOnline(doc.id)),
      ),
    )
  }

  private add(shown: { doc: PlayerDoc; kind: TrailGateKind }[], id: PlayerId, kind: TrailGateKind): void {
    const doc = this.deps.store.getPlayer(id)
    if (doc) shown.push({ doc, kind })
  }

  /** Every farm the server holds, as the suggestion rules read it. */
  private candidates(): TrailFarm[] {
    const farms: TrailFarm[] = []
    for (const doc of this.deps.store.allPlayers()) {
      farms.push({
        id: doc.id,
        world: doc.farm.world,
        lastPlayedAt: doc.progress.seenAt ?? doc.createdAt,
        acceptsVisits: true,
        blocked: false,
      })
    }
    return farms
  }

  private async characterNames(ids: readonly PlayerId[]): Promise<Map<PlayerId, string>> {
    const rows = await this.deps.db
      .select({ id: players.id, name: players.name })
      .from(players)
      .where(inArray(players.id, [...ids]))
    return new Map(rows.map((row) => [row.id, row.name]))
  }
}

/** A farm's gate: its biome always read from its point, the doc's own only for a point outside every block. */
function gateOf(doc: PlayerDoc, kind: TrailGateKind, owner: string, online: boolean): TrailGate {
  const { name, world, biome } = doc.farm
  const gate = { kind, owner, farm: name, biome: trailBiomeOf({ world }) ?? biome, world: { ...world }, online }
  return kind === TRAIL_GATE_KIND.friend ? { ...gate, look: doc.look } : gate
}
