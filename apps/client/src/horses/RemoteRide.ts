import { isHorseId, STEP_DOWN_TILES, type Facing, type Vec2 } from '@ff2/shared'
import { POSITION_EPSILON_TILES, REMOTE_DELAY_MS } from '../constants/net'
import type { Paperdoll } from '../entities/Paperdoll'
import type { HorseKeeper } from './HorseKeeper'
import { Saddle, type Stand } from './Saddle'

/** What the room says of a rider. */
interface RiderView extends Vec2 {
  /** Their horse; '' on foot. */
  riding: string
}

export interface RemoteRideParts {
  rider: string
  keeper: HorseKeeper
  /** Where a ground point (tiles) is drawn on this map. */
  standOn: (at: Vec2) => Stand
}

/**
 * Somebody else's riding (#888), told by the room at once and shown a little late like all they do: they get to the
 * horse, or stop on it, before they are seen leaping.
 */
export class RemoteRide {
  readonly saddle: Saddle
  /** What was shown last: a horse's id, or '' on foot. */
  private shown: string
  private changesAt: number | undefined

  constructor(
    doll: Paperdoll,
    private readonly parts: RemoteRideParts,
    { riding }: RiderView,
  ) {
    this.saddle = new Saddle(doll)
    this.shown = riding
    if (isHorseId(riding)) this.saddle.sit(parts.keeper.take(parts.rider, riding).figure)
  }

  /** Between the ground and the saddle, or about to be: what the room says of where they are waits. */
  get isChanging(): boolean {
    return this.changesAt !== undefined || this.saddle.isLeaping
  }

  /** Notices a change; returns the ground point (tiles) they rode to before getting off, when that is one. */
  take(view: RiderView, now: number): Vec2 | undefined {
    if (this.isChanging || view.riding === this.shown) return undefined
    this.changesAt = now + REMOTE_DELAY_MS
    if (view.riding) return undefined
    // The horse waits where they stopped it, unless it had to walk off: then they stand there still.
    const horse = this.parts.keeper.placeOf(this.parts.rider)
    const isBeside = horse && Math.hypot(horse.x - view.x, horse.y - view.y) <= STEP_DOWN_TILES + POSITION_EPSILON_TILES
    return isBeside ? horse : view
  }

  /** Once they are drawn where the change happens, at `from` (tiles): they leap. Returns the way they turn, if any. */
  change(view: RiderView, from: Vec2, now: number): Facing | undefined {
    if (this.changesAt === undefined || now < this.changesAt) return undefined
    this.changesAt = undefined
    const { rider, keeper, standOn } = this.parts
    if (view.riding === this.shown) return undefined
    this.shown = view.riding
    if (!isHorseId(view.riding)) {
      const at = { ...from }
      this.saddle.getOff(view, { at, stand: standOn(at) }, (left) => left && keeper.leave(rider, left, at))
      return undefined
    }
    const { figure, at } = keeper.take(rider, view.riding)
    if (at) this.saddle.getOn(figure, from, { at, stand: standOn(at) }, () => {})
    else this.saddle.sit(figure)
    return at && figure.facingNow
  }

  destroy(at: Vec2): void {
    const { rider, keeper } = this.parts
    const isLeaving = this.saddle.isLeaping && !this.saddle.riding
    const horse = this.saddle.stepOff()
    if (horse && isLeaving) keeper.leave(rider, horse, at)
    else {
      horse?.destroy()
      keeper.forget(rider)
    }
  }
}
