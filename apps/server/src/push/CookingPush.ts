import {
  awayDishes,
  cookingWords,
  HARVEST_ALERT,
  PUSH_EVENT,
  type AwayDishes,
  type EpochMs,
  type PlayerDoc,
  type PlayerId,
} from '@ff2/shared'
import type { GameStore } from '../store/GameStore'
import type { AwayCheck } from './awayChecks'
import type { PlayerPush } from './PushService'

export interface CookingPushDeps {
  store: Pick<GameStore, 'allPlayers'>
  push: PlayerPush
  isPlaying: (playerId: PlayerId) => boolean
  now: () => EpochMs
}

/**
 * Tells players who are away that the dishes in the oven or on the stove are ready, at any hour, as the last one of the
 * place's queue is (Lucas 2026-12-30). It keeps none of the harvests' pauses: only the owner puts more in, so an
 * absence has two notifications at most.
 */
export class CookingPush implements AwayCheck {
  /** What got ready until here was told, or seen in the game. As the server starts, it may have been. */
  private lookedAt: EpochMs
  /** The places told a little before their last dish was ready, by player, until it is. */
  private readonly toldEarly = new Map<string, EpochMs>()

  constructor(private readonly deps: CookingPushDeps) {
    this.lookedAt = deps.now()
  }

  async check(): Promise<void> {
    const { store, isPlaying, now } = this.deps
    const lastLook = this.lookedAt
    const at = now()
    this.lookedAt = at
    const away = [...store.allPlayers()].filter(({ id }) => !isPlaying(id))
    await Promise.all(away.map((doc) => this.look(doc, lastLook, at)))
    for (const [key, readyAt] of this.toldEarly) if (readyAt <= at) this.toldEarly.delete(key)
  }

  private async look(doc: PlayerDoc, lastLook: EpochMs, now: EpochMs): Promise<void> {
    const keyOf = ({ id }: AwayDishes) => `${doc.id} ${id}`
    const places = awayDishes(doc)
    const isNews = (dishes: AwayDishes) => dishes.readyAt > lastLook && !this.toldEarly.has(keyOf(dishes))
    const done = places.filter(({ readyAt }) => readyAt <= now)
    const ready = done.filter(isNews)
    if (ready.length === 0) return
    const isSoon = ({ readyAt }: AwayDishes) => readyAt > now && readyAt <= now + HARVEST_ALERT.togetherMs
    const soon = places.filter((place) => isSoon(place) && isNews(place))
    for (const place of soon) this.toldEarly.set(keyOf(place), place.readyAt)
    const waiting = done.filter((place) => !isNews(place))
    await this.deps.push.tell(doc.id, PUSH_EVENT.cooking, '', cookingWords({ ready, soon, waiting }))
  }
}
