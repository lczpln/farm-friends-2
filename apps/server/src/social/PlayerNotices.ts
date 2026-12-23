import { SOCIAL_MSG, type PlayerDoc, type GiftsWaitingNotice } from '@ff2/shared'
import type { GameStore } from '../store/GameStore'

/** Sends one notice to one connection (a room client's `send`). */
export type NoticeSender = (type: string, message: unknown) => void

/** Sends the player's doc again on one connection, after the server changed it outside that room (a gift, #195). */
export type DocResender = () => void

interface Connection {
  send: NoticeSender
  resendDoc?: DocResender
}

/**
 * Where each player is connected right now (a farm or village room seat), so the server can tell them something at
 * once wherever they are playing: a friend request, an answer. A player with no seat hears nothing; what matters is
 * kept elsewhere (the friend list shows waiting requests on their next visit).
 */
export class PlayerNotices {
  private readonly senders = new Map<string, Set<Connection>>()
  /** The seats waiting for a player who dropped: how to end each one. */
  private readonly held = new Map<string, Set<() => void>>()

  /**
   * Adds a connection; the returned function removes it (on leaving or dropping). A room that shows the player their
   * doc gives `resendDoc`, so a change made elsewhere reaches that screen.
   */
  connect(playerId: string, send: NoticeSender, resendDoc?: DocResender): () => void {
    let set = this.senders.get(playerId)
    if (!set) {
      set = new Set()
      this.senders.set(playerId, set)
    }
    const connection: Connection = { send, resendDoc }
    set.add(connection)
    return () => {
      set.delete(connection)
      if (set.size === 0 && this.senders.get(playerId) === set) this.senders.delete(playerId)
    }
  }

  /** An offline delivery is announced by the first seat to connect, including a returning seat. */
  connectPlayer(doc: PlayerDoc, store: GameStore, now: number, send: NoticeSender, resend: DocResender): () => void {
    const stop = this.connect(doc.id, send, resend)
    const gifts = doc.gifts.waiting.filter((gift) => gift.toldAt === null)
    if (gifts.length) {
      send(SOCIAL_MSG.giftsWaiting, { count: gifts.length } satisfies GiftsWaitingNotice)
      for (const gift of gifts) gift.toldAt = now
      store.markPlayerDirty(doc.id)
    }
    return stop
  }

  /** Keeps a dropped player's seat known until the returned function is called (they came back, or it ran out). */
  holdSeat(playerId: string, end: () => void): () => void {
    const seats = this.held.get(playerId) ?? new Set()
    this.held.set(playerId, seats.add(end))
    return () => {
      seats.delete(end)
      if (seats.size === 0 && this.held.get(playerId) === seats) this.held.delete(playerId)
    }
  }

  /** The player took a new seat somewhere: the ones still waiting for them end now, so nobody stands in two places. */
  endHeldSeats(playerId: string): void {
    for (const end of [...(this.held.get(playerId) ?? [])]) end()
  }

  /** Whether the player holds a seat in any room right now (farm, village, mine, a friend's farm). */
  isConnected(playerId: string): boolean {
    return this.senders.has(playerId)
  }

  /** Tells every connection of the player (a tab in the farm and one in the village both hear it). */
  notify(playerId: string, type: string, message: unknown): void {
    for (const connection of this.senders.get(playerId) ?? []) connection.send(type, message)
  }

  /** The server changed the player's doc outside their rooms' commands: every room showing it sends it again. */
  docChanged(playerId: string): void {
    for (const connection of this.senders.get(playerId) ?? []) connection.resendDoc?.()
  }
}
