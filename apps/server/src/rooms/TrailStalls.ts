import {
  buyFromStall,
  collectSlot,
  collectStall,
  PIECE_REACH_TILES,
  PLACE_REFUSAL,
  POSITION_SLACK_TILES,
  putOnStall,
  stallGoodsOf,
  withdrawFromStall,
  type EpochMs,
  type PlaceRefusal,
  type PlayerDoc,
  type PlayerId,
  type StallAction,
  type StallRefusal,
  type Vec2,
} from '@ff2/shared'
import type { PlayerNotices } from '../social/PlayerNotices'
import type { GameStore } from '../store/GameStore'
import { isRecord } from './walking'

/** Tells every open trail that a farm's stall changed: a farm has its gate on each of them. */
export class StallNews {
  private readonly listeners = new Set<(ownerId: PlayerId) => void>()

  /** The returned function stops listening (the trail closed). */
  listen(listener: (ownerId: PlayerId) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  changed(ownerId: PlayerId): void {
    for (const listener of this.listeners) listener(ownerId)
  }
}

export interface TrailStallsDeps {
  store: GameStore
  notices: PlayerNotices
  now: () => EpochMs
  news: StallNews
  /** The farms with a gate on this trail. */
  farms: () => readonly { farm: string; ownerId: PlayerId }[]
  /** Where a farm's stall stands on this trail. */
  spotOf: (farm: string) => Vec2 | undefined
  /** The room state's stalls, by farm: `StallGoods[]` as JSON, only of stalls with something for sale. */
  shown: { set: (farm: string, goods: string) => unknown; delete: (farm: string) => unknown }
}

/** Who asks, and where the server has them standing. */
export interface StallVisitor {
  playerId: PlayerId
  name: string
  at: Vec2
}

export interface StallOutcome {
  action: StallAction
  doc: PlayerDoc
  collected?: number
  refusal?: StallRefusal | PlaceRefusal
}

/**
 * The stalls of one trail (#763): checks who stands by which stall, runs the shared rules on the docs in memory and
 * shows everyone what is for sale. Nothing here awaits, so a sale changes both docs in one step and two buyers can
 * never take the same unit.
 */
export class TrailStalls {
  private readonly stopNews: () => void

  constructor(private readonly deps: TrailStallsDeps) {
    for (const { ownerId } of deps.farms()) this.show(ownerId)
    this.stopNews = deps.news.listen((ownerId) => this.show(ownerId))
  }

  close(): void {
    this.stopNews()
  }

  /** Shows a farm's stall as it is now; an empty one is not listed (its sign says FECHADO). */
  show(ownerId: PlayerId): void {
    const farm = this.deps.farms().find((candidate) => candidate.ownerId === ownerId)?.farm
    const doc = this.deps.store.getPlayer(ownerId)
    if (farm === undefined || !doc) return
    const goods = stallGoodsOf(doc)
    if (goods.length > 0) this.deps.shown.set(farm, JSON.stringify(goods))
    else this.deps.shown.delete(farm)
  }

  /** Runs one request; null for a message that is not one (nothing to answer). */
  run(action: StallAction, visitor: StallVisitor, message: unknown): StallOutcome | null {
    const doc = this.deps.store.getPlayer(visitor.playerId)
    if (!doc || !isRecord(message)) return null
    if (action === 'buy') return this.buy(doc, visitor, message)
    const result = this.ownerAction(action, doc, visitor.at, message)
    if (result === undefined) return null
    if (typeof result === 'string') return { action, doc, refusal: result }
    this.deps.store.markPlayerDirty(doc.id)
    this.deps.news.changed(doc.id)
    return { action, doc, collected: result }
  }

  /** The réis collected, why not, or undefined for a malformed message. */
  private ownerAction(
    action: Exclude<StallAction, 'buy'>,
    doc: PlayerDoc,
    at: Vec2,
    message: Record<string, unknown>,
  ): number | StallRefusal | PlaceRefusal | undefined {
    const near = this.isBeside(doc.farm.name, at)
    const { slot, qty } = message
    switch (action) {
      case 'put': {
        const offer = readOffer(message)
        if (!offer) return undefined
        return near ? (putOnStall(doc, offer) ?? 0) : PLACE_REFUSAL.tooFar
      }
      case 'withdraw':
        if (!isWhole(slot) || !isWhole(qty)) return undefined
        return near ? withdrawFromStall(doc, slot, qty) : PLACE_REFUSAL.tooFar
      case 'collect':
        if (slot !== undefined && !isWhole(slot)) return undefined
        if (!near) return PLACE_REFUSAL.tooFar
        return slot === undefined ? collectStall(doc) : collectSlot(doc, slot)
    }
  }

  private buy(buyer: PlayerDoc, { name, at }: StallVisitor, message: Record<string, unknown>): StallOutcome | null {
    const { store, notices, news, now } = this.deps
    const { farm, slot } = message
    const offer = readOffer(message)
    if (typeof farm !== 'string' || !isWhole(slot) || !offer) return null
    const ownerId = this.deps.farms().find((candidate) => candidate.farm === farm)?.ownerId
    const seller = ownerId === undefined ? undefined : store.getPlayer(ownerId)
    if (!seller) return null
    const refusal = this.isBeside(farm, at)
      ? buyFromStall(seller, buyer, { ...offer, slot }, name, !notices.isConnected(seller.id), now())
      : PLACE_REFUSAL.tooFar
    if (refusal) return { action: 'buy', doc: buyer, refusal }
    // Both in the same flush, which writes them in one batch.
    store.markPlayerDirty(seller.id, buyer.id)
    notices.docChanged(seller.id)
    news.changed(seller.id)
    return { action: 'buy', doc: buyer }
  }

  private isBeside(farm: string, at: Vec2): boolean {
    const spot = this.deps.spotOf(farm)
    return !!spot && Math.hypot(spot.x - at.x, spot.y - at.y) <= PIECE_REACH_TILES + POSITION_SLACK_TILES
  }
}

const isWhole = (value: unknown): value is number => Number.isSafeInteger(value)

function readOffer({ itemId, quality, qty, price }: Record<string, unknown>) {
  if (typeof itemId !== 'string' || !isWhole(quality) || !isWhole(qty) || !isWhole(price)) return null
  return { itemId, quality, qty, price }
}
