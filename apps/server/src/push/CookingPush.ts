import {
  awayDishes,
  cookingWords,
  HARVEST_ALERT,
  PUSH_EVENT,
  type AwayDish,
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
 * Tells players who are away that a dish is ready in the oven or on the stove, as it is, at any hour (Lucas 2026-12-30).
 * It keeps none of the harvests' pauses: each place holds one dish and only its owner starts another, so an absence has
 * two notifications at most. Every dish rings once.
 */
export class CookingPush implements AwayCheck {
  /** What got ready until here was told, or seen in the game. As the server starts, it may have been. */
  private lookedAt: EpochMs
  /** The dishes told a little before they were ready, by player, until they are. */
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
    const keyOf = ({ id }: AwayDish) => `${doc.id} ${id}`
    const dishes = awayDishes(doc)
    const isNews = (dish: AwayDish) => dish.readyAt > lastLook && !this.toldEarly.has(keyOf(dish))
    const done = dishes.filter(({ readyAt }) => readyAt <= now)
    const ready = done.filter(isNews)
    if (ready.length === 0) return
    const isSoon = ({ readyAt }: AwayDish) => readyAt > now && readyAt <= now + HARVEST_ALERT.togetherMs
    const soon = dishes.filter((dish) => isSoon(dish) && isNews(dish))
    for (const dish of soon) this.toldEarly.set(keyOf(dish), dish.readyAt)
    const waiting = done.filter((dish) => !isNews(dish))
    await this.deps.push.tell(doc.id, PUSH_EVENT.cooking, '', cookingWords({ ready, soon, waiting }))
  }
}
