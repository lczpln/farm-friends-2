import { gateDecorationsOf, type PlayerId } from '@ff2/shared'
import type { GameStore } from '../store/GameStore'
import type { FarmWorlds } from './farmWorld'
import type { GateNews } from './GateNews'

export interface TrailGateDecorationsDeps {
  store: Pick<GameStore, 'getPlayer'>
  worlds: FarmWorlds
  news: GateNews
  /** The farms with a gate on this trail. */
  farms: () => readonly { farm: string; ownerId: PlayerId }[]
  /** The room state's gates, by farm: `GateDecorations` as JSON, only of gates that wear something. */
  shown: { set: (farm: string, worn: string) => unknown; delete: (farm: string) => unknown }
}

/** What each farm's gate wears on one trail (Lucas 2026-12-29): the same as on the farm, for everyone who walks by. */
export class TrailGateDecorations {
  /** Call as the trail closes. */
  readonly close: () => void

  constructor(private readonly deps: TrailGateDecorationsDeps) {
    for (const { ownerId } of deps.farms()) this.show(ownerId)
    this.close = deps.news.listen((ownerId) => this.show(ownerId))
  }

  private show(ownerId: PlayerId): void {
    const farm = this.deps.farms().find((candidate) => candidate.ownerId === ownerId)?.farm
    const doc = this.deps.store.getPlayer(ownerId)
    if (farm === undefined || !doc) return
    const worn = gateDecorationsOf(doc.layout, this.deps.worlds.of(doc.farm.biome).map)
    if (worn.some((frame) => frame !== null)) this.deps.shown.set(farm, JSON.stringify(worn))
    else this.deps.shown.delete(farm)
  }
}
