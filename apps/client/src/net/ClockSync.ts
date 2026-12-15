import { FARM_MSG, type TimeReply } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { CLOCK_SYNC } from '../constants/net'
import type { GameClock } from '../state/GameClock'
import { onRoomMessage } from './onRoomMessage'
import { sendIfOpen } from './sendIfOpen'

/**
 * Keeps the game clock on the server's: asks the time a few times and trusts the reply with the shortest round trip
 * (its network delay is the smallest), assuming the delay is the same both ways. Again every so often, and when the
 * page comes back (a phone that slept) or the connection does.
 */
export class ClockSync {
  private best: { rtt: number; offset: number } | null = null
  private readonly timer: number
  private readonly onVisible = () => {
    if (document.visibilityState === 'visible') this.burst()
  }

  constructor(
    private readonly room: Room,
    private readonly clock: GameClock,
  ) {
    onRoomMessage<TimeReply>(room, FARM_MSG.time, (reply) => this.onReply(reply))
    // Requests sent while the connection was down were lost.
    room.onReconnect(() => this.burst())
    this.burst()
    this.timer = window.setInterval(() => this.burst(), CLOCK_SYNC.everyMs)
    document.addEventListener('visibilitychange', this.onVisible)
  }

  /** Sets the clock from the server time a message carried, before any sync reply came. */
  seed(serverTime: number): void {
    if (!this.best) this.clock.syncTo(serverTime - Date.now())
  }

  stop(): void {
    window.clearInterval(this.timer)
    document.removeEventListener('visibilitychange', this.onVisible)
  }

  private burst(): void {
    this.best = null
    for (let i = 0; i < CLOCK_SYNC.samples; i++) {
      window.setTimeout(
        () => sendIfOpen(this.room, FARM_MSG.time, { clientTime: Date.now() }),
        i * CLOCK_SYNC.spacingMs,
      )
    }
  }

  private onReply(reply: TimeReply): void {
    const now = Date.now()
    const rtt = now - reply.clientTime
    if (rtt < 0 || (this.best && rtt >= this.best.rtt)) return
    this.best = { rtt, offset: reply.serverTime + rtt / 2 - now }
    this.clock.syncTo(this.best.offset)
  }
}
