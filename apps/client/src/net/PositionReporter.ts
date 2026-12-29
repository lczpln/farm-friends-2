import { FARM_MSG, MOVE_SEND_INTERVAL_MS, type Facing, type MoveMessage, type Vec2 } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { POSITION_EPSILON_TILES } from '../constants/net'
import { sendIfOpen } from './sendIfOpen'

/**
 * Sends the farmer's position to the room a few times a second while it changes (the client walks at once; the
 * server checks the steps). `flush` sends at once, before an action, so the server judges reach on where the farmer
 * really stands.
 */
export class PositionReporter {
  private readonly last: MoveMessage = { x: Number.NaN, y: Number.NaN, facing: '', moving: false }
  private readonly current: MoveMessage = { x: 0, y: 0, facing: '', moving: false }
  private sentAt = 0

  constructor(private readonly room: Room) {
    // Reports sent while the connection was down were lost: send the next one even if the farmer stood still.
    room.onReconnect(() => this.forget())
  }

  report(position: Vec2, facing: Facing, moving: boolean, now = performance.now()): void {
    this.current.x = position.x
    this.current.y = position.y
    this.current.facing = facing
    this.current.moving = moving
    if (now - this.sentAt >= MOVE_SEND_INTERVAL_MS || moving !== this.last.moving) this.send(now)
  }

  flush(): void {
    this.send(performance.now())
  }

  /** Where the farmer stands now, sent at once: what is asked for next is judged from there. */
  tell(position: Vec2, facing: Facing): void {
    this.report(position, facing, false)
    this.flush()
  }

  private send(now: number): void {
    const c = this.current
    const same =
      Math.abs(c.x - this.last.x) < POSITION_EPSILON_TILES &&
      Math.abs(c.y - this.last.y) < POSITION_EPSILON_TILES &&
      c.facing === this.last.facing &&
      c.moving === this.last.moving
    if (same) return
    if (!sendIfOpen(this.room, FARM_MSG.move, c)) return
    Object.assign(this.last, c)
    this.sentAt = now
  }

  /** Forgets what was sent, so the next report goes out whatever it says. */
  forget(): void {
    this.last.x = Number.NaN
    this.last.y = Number.NaN
  }

  /** The server put the farmer back: the next report starts from there. */
  corrected(position: Vec2): void {
    this.last.x = position.x
    this.last.y = position.y
  }
}
