import {
  canHorseWait,
  getOff,
  HORSE_MSG,
  isHorseId,
  isOnlyForFeet,
  tileDirectionOf,
  vec2,
  type FarmerView,
  type HorseDismount,
  type HorseGround,
  type HorseReply,
  type UsePlace,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { FEET_ONLY_AHEAD_TILES, HORSE_SIDE, RIDE_ANSWER } from '../constants/horses'
import type { Player } from '../entities/Player'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { WorldWalker } from '../world/WorldWalker'
import type { HorseFigure } from './HorseFigure'
import { stopOnTheWay } from './rideUp'
import type { WaitingHorses } from './WaitingHorses'

export interface FarmerRideParts {
  room: Room
  /** The player's id. */
  rider: string
  store: PlayerStore
  player: Player
  walker: WorldWalker
  horses: WaitingHorses
  /** The ground a horse may tread and wait on, as the room knows it (`MapRoom.horseGround`). */
  ground: () => HorseGround
  /** Tells the room where the farmer stands now, before it is asked for anything. */
  report: () => void
  denied: () => void
}

/**
 * The player's own riding (#888). Getting on and off show at once and the room says the same a moment later; when it says
 * otherwise, it is right. What is done on foot gets them off by itself, so nobody is ever told to get off first.
 */
export class FarmerRide {
  /** Until when what is on show is trusted over the room's state. */
  private settlesAt = 0
  /** What waits for the end of a leap. */
  private next: (() => void) | undefined

  constructor(private readonly parts: FarmerRideParts) {
    const { room, player, horses, rider } = parts
    const riding = this.seat?.riding
    if (isHorseId(riding)) player.rideIn(horses.take(rider, riding).figure)
    onRoomMessage<HorseReply>(room, HORSE_MSG.result, (reply) => this.answered(reply))
  }

  private get seat(): FarmerView | undefined {
    const { room } = this.parts
    return (room.state as { farmers?: Map<string, FarmerView> }).farmers?.get(room.sessionId)
  }

  /** They get on or off now: where they are is the leap's, and told to the room only once it is over. */
  get movesFarmer(): boolean {
    return this.parts.player.isMounting
  }

  /** Goes up to the horse that waits here and gets on. */
  goToMount(): void {
    const { player, horses, rider, walker, denied } = this.parts
    const horse = horses.all.get(rider)
    if (!horse || player.horse) return
    if (!walker.walkBeside({ position: horse.at, ...HORSE_SIDE }, () => this.getOn())) denied()
  }

  private getOn(): void {
    const { player, horses, rider, room, report } = this.parts
    const waiting = horses.all.get(rider)
    if (!waiting || player.horse) return
    report()
    if (!sendIfOpen(room, HORSE_MSG.mount)) return
    this.trustsScreen()
    const { figure, at } = horses.take(rider, waiting.figure.horse)
    if (at) player.getOn(figure, at)
    else player.rideIn(figure)
  }

  /** Gets off where they are, on the side of what they do it for, then `then`. */
  getOff(then?: () => void, towards?: Vec2): void {
    const { player, room, report } = this.parts
    if (!player.riding || player.isMounting) return
    player.stopPath()
    player.turnTo(player.facing)
    report()
    if (!sendIfOpen(room, HORSE_MSG.dismount, { towards } satisfies HorseDismount)) return
    this.trustsScreen()
    this.next = then
    const from = { ...player.position }
    const { farmer } = getOff(this.ground, from, player.facing, towards)
    player.getOff(farmer, (figure) => this.leaveHorse(figure, from))
  }

  private leaveHorse(figure: HorseFigure, at: Vec2): void {
    const { horses, rider } = this.parts
    horses.leave(rider, figure, at)
  }

  /** The room's ground with everybody else's horses on it. */
  private get ground(): HorseGround {
    const { ground, horses, rider } = this.parts
    const others = [...horses.places].filter(([owner]) => owner !== rider).map(([, place]) => place)
    return { ...ground(), others }
  }

  /**
   * Runs what is done on foot at a place (tiles): at once for who walks; a rider goes on up to it, gets off beside it and
   * then does it, their horse left out of the way. `viewFollows` false leaves the view where it is.
   */
  onFoot(place: Vec2 | UsePlace, run: () => void, viewFollows = true): void {
    const { player, walker } = this.parts
    if (player.isMounting) {
      this.next = () => this.onFoot(place, run, viewFollows)
      return
    }
    if (!player.riding) return run()
    const { ground } = this
    const target = 'position' in place ? place.position : place
    const stop = stopOnTheWay(player.position, walker.wayTo(place), target, (at) => canHorseWait(ground, at))
    const getOff = () => this.getOff(run, target)
    if (!stop || !walker.walkTo(stop.x, stop.y, getOff, viewFollows)) getOff()
  }

  /** What was to be done once on foot is off (another order came). */
  forgetNext(): void {
    this.next = undefined
  }

  /** Once a frame, after the farmer moved. */
  update(): void {
    const { player } = this.parts
    if (player.isMounting) return
    const { next } = this
    this.next = undefined
    next?.()
    this.stopBeforeFeetOnlyGround()
    this.agreeWithRoom()
  }

  /** Where the horse goes no further but feet do, they get off and go on with their walk. */
  private stopBeforeFeetOnlyGround(): void {
    const { player, walker, ground } = this.parts
    if (!player.riding || !player.isMoving) return
    const way = tileDirectionOf(player.facing, vec2())
    const { x, y } = player.position
    const ahead = vec2(x + way.x * FEET_ONLY_AHEAD_TILES, y + way.y * FEET_ONLY_AHEAD_TILES)
    if (isOnlyForFeet(ground(), walker.ground, ahead)) this.getOff(walker.breakOff(), ahead)
  }

  private answered({ action, horses, refusal, x, y }: HorseReply): void {
    const { store, denied } = this.parts
    store.doc.horses = horses
    store.changed()
    if (action === 'whistle') {
      if (refusal) denied()
      return
    }
    this.settlesAt = refusal ? 0 : performance.now() + RIDE_ANSWER.settlesMs
    if (refusal) {
      this.next = undefined
      this.parts.walker.putBack({ x, y })
    }
  }

  private trustsScreen(): void {
    this.settlesAt = performance.now() + RIDE_ANSWER.waitsMs
  }

  /** The room says otherwise than the screen, and not because its answer is on the way. */
  private agreeWithRoom(): void {
    const { player, horses, rider, walker } = this.parts
    const { seat } = this
    if (!seat || performance.now() < this.settlesAt || seat.riding === (player.riding ?? '')) return
    const at = { ...player.position }
    const left = player.horse && player.stepOff()
    if (left) this.leaveHorse(left, at)
    if (isHorseId(seat.riding)) player.rideIn(horses.take(rider, seat.riding).figure)
    walker.putBack(seat)
  }
}
