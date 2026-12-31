import { houseTierOf, REPAIR_ID, tileToWorld, vec2 } from '@ff2/shared'
import { SOUND } from '../../constants/audio'
import { CAMERA_RECENTRE_MS } from '../../constants/camera'
import { EFFECT } from '../../constants/effects'
import { HOUSE_GROWN, ROOM_LAYER } from '../../constants/interiors'
import { FarmSleep } from '../FarmSleep'
import { HouseRoom } from '../rooms/HouseRoom'
import { repairDoneNote } from '../repairFinish'
import type { Stove } from '../Stove'
import { type InteriorParts, ROOM_DEPTH } from './InteriorParts'

/** The farmhouse while he is in there: its room, the bed and the stove in it, and the new part Tio Cedinho finishes meanwhile. */
export class HouseStay {
  room?: HouseRoom
  bed?: FarmSleep
  private showsNewPart = false

  constructor(
    private readonly parts: InteriorParts,
    private readonly stove: Stove,
  ) {}

  /** The view was sent to the house's new part and is not back yet: nobody is lost, so the farmer's pin stays away. */
  get guidesView(): boolean {
    return this.showsNewPart && this.parts.walker.viewFollows
  }

  open(): void {
    const { scene, player, session, bubbles, audio } = this.parts
    this.room = new HouseRoom(scene, houseTierOf(session.store.doc), ROOM_DEPTH)
    this.bed = new FarmSleep(scene, player, session, bubbles, audio, this.room.images)
    this.stove.show(this.room.stove)
  }

  close(): void {
    this.stove.show(undefined)
    this.bed?.destroy()
    this.room?.destroy()
    this.bed = this.room = undefined
  }

  rest(sleep: boolean): void {
    const { bed } = this
    if (!bed) return
    if (!sleep) return bed.change(false)
    const { x, y } = bed.side
    const { position } = this.parts.player
    if (Math.hypot(x - position.x, y - position.y) < 0.1) bed.change(true)
    else this.parts.walk(x, y, () => bed.change(true))
  }

  /** Tio Cedinho finished while the owner was in here, awake or asleep (#201), and nothing shows it yet. */
  get hasGrown(): boolean {
    return !!this.room && !this.bed?.animating && houseTierOf(this.parts.session.store.doc) > this.room.tier
  }

  /** The room stands with its new part, still in the dust of the work, and the view goes there. */
  revealNewPart(): void {
    const { audio, effects, walker } = this.parts
    audio.play(SOUND.buildDone)
    for (const { x, y } of HOUSE_GROWN.dust) {
      const at = tileToWorld(x, y, vec2())
      const depth = ROOM_DEPTH + ROOM_LAYER.people + at.y
      effects.burst(EFFECT.constructionDust, at, { depth, fromFrame: 0, flipX: false })
    }
    const { x, y } = tileToWorld(HOUSE_GROWN.middle.x, HOUSE_GROWN.middle.y, vec2())
    walker.cutTo(x, y)
    this.showsNewPart = true
  }

  /** The dark has lifted: it is said, looked at for a while, and the view goes back to the farmer. */
  sayNewPart(level: number): void {
    const { scene, walker, say } = this.parts
    const { room } = this
    say(repairDoneNote({ repair: REPAIR_ID.casa, level }))
    scene.time.delayedCall(HOUSE_GROWN.lookMs, () => {
      // A player who dragged the view keeps it where they put it.
      if (this.room === room && walker.viewFollows) walker.recentre()
      scene.time.delayedCall(CAMERA_RECENTRE_MS, () => (this.showsNewPart = false))
    })
  }
}
