import type { FriendEntry, FriendList, FriendRequestReply, GiftReply, GiftRequest } from '@ff2/shared'
import type Phaser from 'phaser'
import type { AccountGateway } from '../account/AccountGateway'
import { accountGateway } from '../account/gateway'

const REGISTRY_KEY = 'friendBook'

type Listener = (list: FriendList, before: FriendList) => void

const EMPTY: FriendList = { friends: [], received: [], sent: [] }

/**
 * The player's friends for the whole game (farm and village show the same): what the server last said, never a guess.
 * Every change (a request sent or answered here, a notice from the room) asks the server for the list again; a late
 * answer never replaces a newer one.
 */
export class FriendBook {
  private current: FriendList = EMPTY
  private readonly listeners = new Set<Listener>()
  /** The last list request sent, and the last one shown: an older answer is dropped. */
  private asked = 0
  private shown = 0

  constructor(private readonly gateway: AccountGateway) {}

  /** The game's one book, made on first use. */
  static of(game: Phaser.Game): FriendBook {
    const found = game.registry.get(REGISTRY_KEY) as FriendBook | undefined
    if (found) return found
    const book = new FriendBook(accountGateway())
    game.registry.set(REGISTRY_KEY, book)
    return book
  }

  get list(): FriendList {
    return this.current
  }

  /** Requests waiting for the player's answer (the red count on the menu, the dot on the medal). */
  get waiting(): number {
    return this.current.received.length
  }

  /** Calls back on every new list until the returned function is called (a scene stops listening on shutdown). */
  watch(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Asks the server for the list again; a failure keeps the one shown (the next change asks again). */
  async refresh(): Promise<void> {
    const ask = ++this.asked
    let list: FriendList
    try {
      list = await this.gateway.getFriends()
    } catch {
      return
    }
    if (ask < this.shown) return
    this.shown = ask
    const before = this.current
    this.current = list
    for (const listener of this.listeners) listener(list, before)
  }

  /** Throws the server's refusal (AccountError) for the sheet to show. */
  async request(name: string): Promise<FriendRequestReply> {
    const reply = await this.gateway.requestFriend(name)
    await this.refresh()
    return reply
  }

  async accept(name: string): Promise<FriendEntry> {
    const friend = await this.gateway.acceptFriend(name)
    await this.refresh()
    return friend
  }

  /** Throws the server's refusal (AccountError); the Bolsa changes when the room sends the doc again. */
  gift(request: GiftRequest): Promise<GiftReply> {
    return this.gateway.giftFriend(request)
  }

  async refuse(name: string): Promise<FriendEntry> {
    const refused = await this.gateway.refuseFriend(name)
    await this.refresh()
    return refused
  }

  async unfriend(name: string): Promise<FriendEntry> {
    const gone = await this.gateway.unfriend(name)
    await this.refresh()
    return gone
  }
}
