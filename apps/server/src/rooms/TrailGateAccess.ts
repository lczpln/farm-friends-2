import { TRAIL_GATE_KIND, type TrailGate } from '@ff2/shared'
import type { GameStore } from '../store/GameStore'
import type { TrailRoomDeps } from './TrailRoom'

/** The map keeps its original doors. Friendship is checked at the crossing, not frozen at map creation. */
export class TrailGateAccess {
  private readonly owners = new Map<string, string>()

  constructor(
    private readonly store: Pick<GameStore, 'allPlayers' | 'getPlayer'>,
    private readonly friends: TrailRoomDeps['friends'],
    gates: readonly TrailGate[],
  ) {
    const farms = new Set(gates.filter((gate) => gate.kind !== TRAIL_GATE_KIND.own).map((gate) => gate.farm))
    for (const doc of store.allPlayers()) {
      if (farms.size === 0) break
      if (farms.delete(doc.farm.name)) this.owners.set(doc.farm.name, doc.id)
    }
  }

  async canVisit(walker: string, farm: string): Promise<boolean> {
    const owner = this.owners.get(farm)
    if (!owner || walker === owner || this.store.getPlayer(owner)?.farm.name !== farm) return false
    return this.friends.areFriends(walker, owner).catch(() => false)
  }
}
