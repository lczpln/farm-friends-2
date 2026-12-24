import {
  friendsAreFull,
  TRAIL_GATE_KIND,
  TRAIL_ROUTE,
  type FriendList,
  type TrailGate,
  type TrailReply,
} from '@ff2/shared'
import { TRAVEL_ANSWER_TIMEOUT_MS } from '../constants/net'
import { GATE_CHECK_GAP_MS } from '../constants/trail'

/** What a neighbour's gate says at a glance: the badge on its plaque, and so what a tap on the gate offers. */
export const GATE_BADGE = {
  closed: 'closed',
  friend: 'friend',
  /** Anyone else, who may be asked to be friends. */
  befriend: 'befriend',
  /** Anyone else while the player's list of friends is full: nobody is suggested (Lucas 2026-12-23). */
  neighbour: 'neighbour',
} as const
export type GateBadge = (typeof GATE_BADGE)[keyof typeof GATE_BADGE]

/** Only revisit the gates of this seat's map. A newer list may have farms this trail was opened before. */
export class TrailGateWatch {
  private readonly closed = new Set<string>()
  private revision = 0
  private checkedAt = -Infinity
  private pending?: Promise<boolean>
  private friendsFull: boolean

  constructor(
    private readonly gates: readonly TrailGate[],
    private readonly changed: (gate: TrailGate, actionChanged: boolean) => void,
  ) {
    // The list itself comes a moment later: until then the friends' gates tell.
    this.friendsFull = friendsAreFull(gates.filter((gate) => gate.kind === TRAIL_GATE_KIND.friend).length)
  }

  isClosed(gate: TrailGate): boolean {
    return this.closed.has(gate.farm)
  }

  badgeOf(gate: TrailGate): GateBadge {
    if (this.isClosed(gate)) return GATE_BADGE.closed
    if (gate.kind !== TRAIL_GATE_KIND.neighbour) return GATE_BADGE.friend
    return this.friendsFull ? GATE_BADGE.neighbour : GATE_BADGE.befriend
  }

  /** Both accepting an invitation and hearing the other player's answer refresh the friend book. */
  friendsChanged = ({ friends }: FriendList): void => {
    const byFarm = new Map(friends.map((friend) => [friend.farm, friend]))
    for (const gate of this.gates) {
      if (gate.kind === TRAIL_GATE_KIND.own) continue
      const friend = byFarm.get(gate.farm)
      if (friend && friend.name === gate.owner) {
        this.apply(gate, { ...gate, kind: TRAIL_GATE_KIND.friend, online: friend.online, look: friend.look })
      }
    }
    this.setFriendsFull(friendsAreFull(friends.length))
  }

  approach = (): void => {
    if (Date.now() - this.checkedAt >= GATE_CHECK_GAP_MS) void this.refresh()
  }

  /** No timer. Check on approach or at the end of a request walk. A network failure never closes a gate. */
  refresh(): Promise<boolean> {
    if (this.pending) return this.pending
    this.checkedAt = Date.now()
    const revision = this.revision
    this.pending = fetch(TRAIL_ROUTE, { credentials: 'include', signal: AbortSignal.timeout(TRAVEL_ANSWER_TIMEOUT_MS) })
      .then(async (response) => {
        if (!response.ok) return false
        const reply: TrailReply = await response.json()
        if (revision !== this.revision) return false
        const byFarm = new Map(reply.gates.map((entry) => [entry.farm, entry]))
        for (const gate of this.gates) {
          if (gate.kind === TRAIL_GATE_KIND.own) continue
          const latest = byFarm.get(gate.farm)
          this.apply(gate, latest?.owner === gate.owner ? latest : undefined)
        }
        return true
      })
      .catch(() => false)
      .finally(() => {
        this.pending = undefined
      })
    return this.pending
  }

  destroy(): void {
    this.revision++
  }

  private setFriendsFull(full: boolean): void {
    if (full === this.friendsFull) return
    this.friendsFull = full
    for (const gate of this.gates) {
      if (gate.kind === TRAIL_GATE_KIND.neighbour && !this.isClosed(gate)) this.changed(gate, true)
    }
  }

  private apply(gate: TrailGate, latest: TrailGate | undefined): void {
    const actionChanged = latest ? this.isClosed(gate) || latest.kind !== gate.kind : !this.isClosed(gate)
    if (!actionChanged && (!latest || latest.online === gate.online)) return
    if (latest) {
      gate.kind = latest.kind
      gate.online = latest.online
      gate.look = latest.look
      this.closed.delete(gate.farm)
    } else {
      this.closed.add(gate.farm)
    }
    this.revision++
    this.changed(gate, actionChanged)
  }
}
