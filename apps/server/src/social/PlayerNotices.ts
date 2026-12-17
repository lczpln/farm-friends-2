/** Sends one notice to one connection (a room client's `send`). */
export type NoticeSender = (type: string, message: unknown) => void

/**
 * Where each player is connected right now (a farm or village room seat), so the server can tell them something at
 * once wherever they are playing: a friend request, an answer. A player with no seat hears nothing; what matters is
 * kept elsewhere (the friend list shows waiting requests on their next visit).
 */
export class PlayerNotices {
  private readonly senders = new Map<string, Set<NoticeSender>>()

  /** Adds a connection; the returned function removes it (on leaving or dropping). */
  connect(playerId: string, send: NoticeSender): () => void {
    let set = this.senders.get(playerId)
    if (!set) {
      set = new Set()
      this.senders.set(playerId, set)
    }
    set.add(send)
    return () => {
      set.delete(send)
      if (set.size === 0 && this.senders.get(playerId) === set) this.senders.delete(playerId)
    }
  }

  /** Whether the player holds a seat in any room right now (farm, village, mine, a friend's farm). */
  isConnected(playerId: string): boolean {
    return this.senders.has(playerId)
  }

  /** Tells every connection of the player (a tab in the farm and one in the village both hear it). */
  notify(playerId: string, type: string, message: unknown): void {
    for (const send of this.senders.get(playerId) ?? []) send(type, message)
  }
}
