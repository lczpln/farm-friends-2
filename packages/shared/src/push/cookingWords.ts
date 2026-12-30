import { COOKING_SPOTS, type CookingSpot } from '../constants/cookingQueue'
import { dishOf, type DishId } from '../constants/dishes'
import { joinNews } from '../mail/letterNews'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import type { PushWords } from './pushEvents'

/** All the dishes in the oven or on the stove: one piece of news, told when the last is done. */
export interface AwayDishes {
  /** The same as long as its last dish is the same. */
  id: string
  products: readonly DishId[]
  spot: CookingSpot
  /** When its last dish is done. */
  readyAt: EpochMs
}

/** What one notification tells of. */
export interface CookingNews {
  /** Got ready since the last time. */
  ready: readonly AwayDishes[]
  /** Will be in a moment: this notification is theirs too. */
  soon: readonly AwayDishes[]
  /** Told before and still there: this notification takes the place of theirs on the phone. */
  waiting: readonly AwayDishes[]
}

const ICON = 'comida-192.png'
const SPOT_WORDS: Readonly<Record<CookingSpot, { from: string; at: string }>> = {
  oven: { from: 'do forno', at: 'no forno' },
  stove: { from: 'do fogão', at: 'no fogão' },
}

const TEXT = {
  one: (dish: string) => `${dish} no ponto!`,
  many: 'Comida no ponto!',
  dishes: (count: number) => `${count} pratos`,
  take: (from: string) => `Já pode tirar ${from}.`,
  takeAll: (what: string) => `Já pode tirar ${what}.`,
  soon: (what: string) => `Daqui a pouco tem ${what} também.`,
  waiting: (what: string) => `Ainda tem ${what}.`,
} as const

/** What is cooking on a farm. A dish needs nobody there, nor any tick: it is ready when its time comes. */
export function awayDishes({ cooking }: PlayerDoc): AwayDishes[] {
  return COOKING_SPOTS.flatMap((spot) => {
    const { dishes } = cooking[spot]
    const last = dishes.at(-1)
    if (!last) return []
    const products = dishes.map(({ product }) => product)
    return [{ id: `${spot} ${last.startedAt}`, products, spot, readyAt: last.readyAt }]
  })
}

/** What the phone says of finished dishes (Lucas 2026-12-30), in words that need no gender. */
export function cookingWords({ ready, soon, waiting }: CookingNews): PushWords {
  const [first] = ready
  const single = ready.length === 1 && first!.products.length === 1 ? first : undefined
  const lines = [
    single ? TEXT.take(SPOT_WORDS[single.spot].from) : TEXT.takeAll(listed(ready, 'from')),
    soon.length > 0 && TEXT.soon(listed(soon, 'at')),
    waiting.length > 0 && TEXT.waiting(listed(waiting, 'at')),
  ]
  return {
    title: single ? TEXT.one(dishOf(single.products[0]!)!.name) : TEXT.many,
    body: lines.filter(Boolean).join(' '),
    icon: ICON,
  }
}

const listed = (places: readonly AwayDishes[], at: 'from' | 'at') =>
  joinNews(places.map(({ products, spot }) => `${named(products)} ${SPOT_WORDS[spot][at]}`))

const named = (products: readonly DishId[]) =>
  products.length === 1 ? dishOf(products[0]!)!.name.toLowerCase() : TEXT.dishes(products.length)
