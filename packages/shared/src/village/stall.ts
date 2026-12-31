import { barnSizeValid, newBarnAnimal } from '../barn/barn'
import { COW_NIVEL, COW_PRICE, GOAT_NIVEL, GOAT_PRICE, type BarnAnimalKind } from '../constants/barn'
import { BUILD_ID } from '../constants/builds'
import { REPUTATION_PERKS } from '../constants/reputation'
import { seedPriceFor } from '../farming/seedCrate'
import { malandroShare, shopPriceFor } from '../social/reputation'
import { COOP_BUILDS, HEN_PRICE, RACAO_PRICE } from '../constants/coop'
import { newHen } from '../coop/coop'
import { fitsInBag } from '../inventory/bag'
import { COOP_ITEM_ID } from '../items/coop'
import { ITEM_KIND, type ItemKind } from '../items/types'
import { MATERIAL_ID } from '../items/materials'
import { buySeed, checkSell, FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { itemInfo } from '../items/catalogue'
import type { EpochMs, ItemStack, PlayerDoc } from '../player/PlayerDoc'
import { priceAtQuality } from '../quality/quality'
import { brazilMinuteOfDay, isVillageOpen } from './npcRoutine'
import type { VillageNpcId } from './villageNpcs'

/** Who buys on the spot in the village pays 50% of Danilo's shipping price (decided 2026-12-11), Ana too (Lucas 2026-12-31). */
export const STALL_PRICE_RATIO = 0.5

/** Tia Lurdinha buys only what is planted or picked (Lucas 2026-12-27); all the rest sells to Danilo and at the gate. */
const LURDINHA_KINDS: readonly ItemKind[] = [ITEM_KIND.crop, ITEM_KIND.fruit, ITEM_KIND.treeSeed, ITEM_KIND.flour]
/** What the ground gives without planting: wood, stone and clay are of the same kind and are not for her. */
const LURDINHA_PICKED: readonly string[] = [
  MATERIAL_ID.capim,
  MATERIAL_ID.pequi,
  MATERIAL_ID.pinhao,
  MATERIAL_ID.cogumelo,
]

/** Whether Tia Lurdinha buys this item, of those that sell. */
function lurdinhaBuys(itemId: string): boolean {
  const kind = itemInfo(itemId)?.kind
  return (kind !== undefined && LURDINHA_KINDS.includes(kind)) || LURDINHA_PICKED.includes(itemId)
}

/**
 * Who buys on the spot in the village, and what of all that sells. One rule for them all: the price, the Malandro's
 * bonus, the hours and the post are the same (Lucas 2026-12-31); only what each takes differs.
 */
const SPOT_BUYERS = {
  lurdinha: lurdinhaBuys,
  ana: (itemId) => itemInfo(itemId)?.kind === ITEM_KIND.fish,
} as const satisfies Partial<Record<VillageNpcId, (itemId: string) => boolean>>
export type SpotBuyer = keyof typeof SPOT_BUYERS

export function isSpotBuyer(npc: unknown): npc is SpotBuyer {
  return typeof npc === 'string' && Object.hasOwn(SPOT_BUYERS, npc)
}

/** Whether this buyer takes the item, of those that sell. */
export function buysOnTheSpot(buyer: SpotBuyer, itemId: string): boolean {
  return SPOT_BUYERS[buyer](itemId)
}

/** Who in the village buys this item on the spot, if anybody does. */
export function spotBuyerOf(itemId: string): SpotBuyer | undefined {
  return (Object.keys(SPOT_BUYERS) as SpotBuyer[]).find((buyer) => buysOnTheSpot(buyer, itemId))
}

/** Whether the village stalls are open by the Brasília clock (05:00 to 19:00). */
export function isStallOpenAt(now: EpochMs): boolean {
  return isVillageOpen(brazilMinuteOfDay(now))
}

/** The share of Danilo's price paid on the spot to this player: more the more Malandro they are (#646). */
export function stallRatioOf(doc: PlayerDoc, now: EpochMs): number {
  return STALL_PRICE_RATIO + REPUTATION_PERKS.stallRatio * malandroShare(doc, now)
}

/**
 * What anyone gets on the spot for one unit of a stack: 50% of Danilo's price at its quality, rounded half up per unit
 * (#350). A Malandro's bonus is never in it: it goes on the whole sale (`stallQuote`).
 */
export function stallUnitPrice(stack: Pick<ItemStack, 'itemId' | 'quality'>): number {
  return Math.floor(priceAtQuality(itemInfo(stack.itemId)?.sellPrice ?? 0, stack.quality) * STALL_PRICE_RATIO + 0.5)
}

/**
 * What is paid on the spot for a list of stacks at this player's ratio (`stallRatioOf`): unit prices times quantities, and
 * the Malandro's bonus rounded once, on the whole sale, as the Gente Boa's discount is (Lucas 2026-12-27), or cheap
 * goods lose it.
 */
export function stallQuote(items: readonly ItemStack[], ratio = STALL_PRICE_RATIO): number {
  let total = 0
  for (const stack of items) if (stack.qty > 0) total += stallUnitPrice(stack) * stack.qty
  return total + Math.round(total * (ratio / STALL_PRICE_RATIO - 1))
}

export interface StallSaleOutcome {
  reis: number
  refusal: FarmRefusal | null
}

/**
 * Sells `items` on the spot to `buyer`. Refuses `stall-closed` outside 05:00-19:00 Brasília or when
 * the buyer is not at their post. Pays `stallQuote` at the player's `stallRatioOf`.
 */
export function sellAtStall(
  doc: PlayerDoc,
  buyer: SpotBuyer,
  items: readonly ItemStack[],
  now: EpochMs,
  atPost = true,
): StallSaleOutcome {
  if (!atPost || !isStallOpenAt(now)) return { reis: 0, refusal: FARM_REFUSAL.stallClosed }
  if (items.length === 0) return { reis: 0, refusal: FARM_REFUSAL.notEnoughItems }

  const totals = new Map<string, { itemId: string; quality: number; qty: number }>()
  for (const stack of items) {
    const refusal = checkSell(doc, stack.itemId, stack.qty, stack.quality)
    if (refusal) return { reis: 0, refusal }
    if (!buysOnTheSpot(buyer, stack.itemId)) return { reis: 0, refusal: FARM_REFUSAL.notSellable }
    const key = `${stack.itemId}:${stack.quality}`
    const prev = totals.get(key)
    const nextQty = (prev?.qty ?? 0) + stack.qty
    if (countOf(doc.inventory, stack.itemId, stack.quality) < nextQty) {
      return { reis: 0, refusal: FARM_REFUSAL.notEnoughItems }
    }
    totals.set(key, { itemId: stack.itemId, quality: stack.quality, qty: nextQty })
  }

  const reis = stallQuote(items, stallRatioOf(doc, now))
  for (const stack of totals.values()) removeItem(doc.inventory, stack.itemId, stack.qty, stack.quality)
  doc.wallet.reis += reis
  return { reis, refusal: null }
}

/** Buys `qty` of seeds at Tia Lurdinha's stall at village price; refused `stall-closed` at night or away from post. */
export function buySeedAtStall(
  doc: PlayerDoc,
  seedId: string,
  qty: number,
  now: EpochMs,
  atPost = true,
): FarmRefusal | null {
  if (!atPost || !isStallOpenAt(now)) return FARM_REFUSAL.stallClosed
  return buySeed(doc, seedId, qty, seedPriceFor(doc, seedId, now, qty))
}

/** Patricia sells feed straight to the bag, even without a coop or a free animal slot. */
export function buyFeedAtStall(doc: PlayerDoc, qty: number, now: EpochMs, atPost: boolean): FarmRefusal | null {
  if (!atPost || !isStallOpenAt(now)) return FARM_REFUSAL.stallClosed
  if (!Number.isSafeInteger(qty) || qty < 1) return FARM_REFUSAL.noFeed
  const price = shopPriceFor(doc, RACAO_PRICE, now, qty)
  if (doc.wallet.reis < price) return FARM_REFUSAL.notEnoughMoney
  if (!fitsInBag(doc, [{ itemId: COOP_ITEM_ID.racao, qty }])) return FARM_REFUSAL.bagFull
  doc.wallet.reis -= price
  addItem(doc.inventory, COOP_ITEM_ID.racao, qty)
  return null
}

/** The level of Tio's first coop (#229). */
export const HEN_UNLOCK_LEVEL = COOP_BUILDS[BUILD_ID.coop4].nivel

export type HenRefusal =
  | typeof FARM_REFUSAL.locked
  | 'no-coop'
  | 'coop-full'
  | typeof FARM_REFUSAL.notEnoughMoney
  | typeof FARM_REFUSAL.stallClosed

/** Both the shop's button and the server use the same requirements. */
export function checkHenPurchase(doc: PlayerDoc, now: EpochMs): HenRefusal | null {
  if (doc.progress.level < HEN_UNLOCK_LEVEL) return FARM_REFUSAL.locked
  const { size, hens } = doc.coop
  if (!size) return 'no-coop'
  if (hens.length >= size) return 'coop-full'
  if (doc.wallet.reis < shopPriceFor(doc, HEN_PRICE, now)) return FARM_REFUSAL.notEnoughMoney
  return null
}

/** Hens arrive directly in the coop, even when the bag is full. */
export function buyHen(doc: PlayerDoc, now: EpochMs, atPost: boolean): HenRefusal | null {
  if (!atPost || !isStallOpenAt(now)) return FARM_REFUSAL.stallClosed
  const refusal = checkHenPurchase(doc, now)
  if (refusal) return refusal
  const { hens } = doc.coop
  doc.wallet.reis -= shopPriceFor(doc, HEN_PRICE, now)
  hens.push(newHen(1 + Math.max(-1, ...hens.map((h) => h.id))))
  return null
}

export type AnimalKind = 'galinha' | BarnAnimalKind
export const ANIMAL_OFFERS = {
  galinha: { price: HEN_PRICE, level: HEN_UNLOCK_LEVEL },
  vaca: { price: COW_PRICE, level: COW_NIVEL },
  cabra: { price: GOAT_PRICE, level: GOAT_NIVEL },
} as const satisfies Record<AnimalKind, { price: number; level: number }>

export function isAnimalKind(kind: unknown): kind is AnimalKind {
  return typeof kind === 'string' && Object.hasOwn(ANIMAL_OFFERS, kind)
}
export type AnimalRefusal = HenRefusal | 'no-stall'

/** Stall identity is independent of array order. A vacancy left in the middle is filled first. */
function freeStall({ barn }: PlayerDoc): number | undefined {
  if (!barnSizeValid(barn.size)) return undefined
  for (let stall = 0; stall < barn.size; stall++) {
    if (!barn.animals.some((animal) => animal.stall === stall)) return stall
  }
  return undefined
}

function availableStall(doc: PlayerDoc, kind: BarnAnimalKind, now: EpochMs): number | AnimalRefusal {
  const { level, price } = ANIMAL_OFFERS[kind]
  if (doc.progress.level < level) return FARM_REFUSAL.locked
  const stall = freeStall(doc)
  if (stall === undefined) return 'no-stall'
  if (doc.wallet.reis < shopPriceFor(doc, price, now)) return FARM_REFUSAL.notEnoughMoney
  return stall
}

export function checkAnimalPurchase(doc: PlayerDoc, kind: AnimalKind, now: EpochMs): AnimalRefusal | null {
  if (kind === 'galinha') return checkHenPurchase(doc, now)
  const stall = availableStall(doc, kind, now)
  return typeof stall === 'number' ? null : stall
}

/** One live animal goes directly to its home. The client chooses only its kind. */
export function buyAnimal(doc: PlayerDoc, kind: AnimalKind, now: EpochMs, atPost: boolean): AnimalRefusal | null {
  if (kind === 'galinha') return buyHen(doc, now, atPost)
  if (!atPost || !isStallOpenAt(now)) return FARM_REFUSAL.stallClosed
  const stall = availableStall(doc, kind, now)
  if (typeof stall !== 'number') return stall
  const { animals } = doc.barn
  const id = 1 + Math.max(-1, ...animals.map((animal) => animal.id))
  const animal = newBarnAnimal(id, kind, stall)
  animal.arrivalCall = true
  animals.push(animal)
  doc.wallet.reis -= shopPriceFor(doc, ANIMAL_OFFERS[kind].price, now)
  return null
}
