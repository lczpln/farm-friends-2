import type { GameStore } from '../store/GameStore'
import type { OwnedTrailFarm } from '../social/TrailService'
import type { TrailRoomDeps } from './TrailRoom'

/** Friendship is checked at the crossing, not frozen at map creation. */
export class TrailGateAccess {
  private readonly owners = new Map<string, string>()

  constructor(
    private readonly store: Pick<GameStore, 'getPlayer'>,
    private readonly friends: TrailRoomDeps['friends'],
    farms: readonly OwnedTrailFarm[],
  ) {
    for (const farm of farms) this.add(farm)
  }

  add({ farm, ownerId }: OwnedTrailFarm): void {
    this.owners.set(farm, ownerId)
  }

  async canVisit(walker: string, farm: string): Promise<boolean> {
    const owner = this.owners.get(farm)
    if (!owner || walker === owner || this.store.getPlayer(owner)?.farm.name !== farm) return false
    return this.friends.areFriends(walker, owner).catch(() => false)
  }
}
