import { dishOf, type DishId } from '../constants/dishes'
import { joinNews } from '../mail/letterNews'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import type { PushWords } from './pushEvents'

type CookingSpot = 'oven' | 'stove'

/** A dish in the oven or on the stove, done or not. */
export interface AwayDish {
  /** The same as long as it is the same dish. */
  id: string
  product: DishId
  spot: CookingSpot
  readyAt: EpochMs
}

/** What one notification tells of. */
export interface CookingNews {
  /** Got ready since the last time. */
  ready: readonly AwayDish[]
  /** Will be in a moment: this notification is theirs too. */
  soon: readonly AwayDish[]
  /** Told before and still there: this notification takes the place of theirs on the phone. */
  waiting: readonly AwayDish[]
}

const ICON = 'comida-192.png'
const SPOT_WORDS: Readonly<Record<CookingSpot, { from: string; at: string }>> = {
  oven: { from: 'do forno', at: 'no forno' },
  stove: { from: 'do fogão', at: 'no fogão' },
}

const TEXT = {
  one: (dish: string) => `${dish} no ponto!`,
  many: 'Comida no ponto!',
  take: (from: string) => `Já pode tirar ${from}.`,
  takeAll: (what: string) => `Já pode tirar ${what}.`,
  soon: (what: string) => `Daqui a pouco tem ${what} também.`,
  waiting: (what: string) => `Ainda tem ${what}.`,
} as const

/** What is cooking on a farm. A dish needs nobody there, nor any tick: it is ready when its time comes. */
export function awayDishes({ oven, stove }: PlayerDoc): AwayDish[] {
  const dishAt = (spot: CookingSpot, dish: PlayerDoc['oven'] | PlayerDoc['stove']): AwayDish[] =>
    dish ? [{ id: `${spot} ${dish.startedAt}`, product: dish.product, spot, readyAt: dish.readyAt }] : []
  return [...dishAt('oven', oven), ...dishAt('stove', stove)]
}

/** What the phone says of finished dishes (Lucas 2026-12-30), in words that need no gender. */
export function cookingWords({ ready, soon, waiting }: CookingNews): PushWords {
  const [first] = ready
  const isOne = ready.length === 1
  const lines = [
    isOne ? TEXT.take(SPOT_WORDS[first!.spot].from) : TEXT.takeAll(listed(ready, 'from')),
    soon.length > 0 && TEXT.soon(listed(soon, 'at')),
    waiting.length > 0 && TEXT.waiting(listed(waiting, 'at')),
  ]
  return {
    title: isOne ? TEXT.one(dishOf(first!.product)!.name) : TEXT.many,
    body: lines.filter(Boolean).join(' '),
    icon: ICON,
  }
}

const listed = (dishes: readonly AwayDish[], place: 'from' | 'at') =>
  joinNews(dishes.map(({ product, spot }) => `${dishOf(product)!.name.toLowerCase()} ${SPOT_WORDS[spot][place]}`))
