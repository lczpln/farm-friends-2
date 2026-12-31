import { KNOCK_COOLDOWN_MS, type Knocked, TRAVEL_MSG } from '@ff2/shared'
import { SOUND } from '../../constants/audio'
import { CHARACTER_CYCLE } from '../../constants/character'
import {
  KNOCK_END_MS,
  KNOCK_FIRST_MS,
  KNOCK_INSIDE_DB,
  KNOCK_SECOND_MS,
  KNOCK_STEP_LEFT,
  KNOCK_STEP_MS,
  KNOCK_STEP_UP,
} from '../../constants/interiors'
import { sendIfOpen } from '../../net/sendIfOpen'
import type { BuildingDoors } from './BuildingDoors'
import type { InteriorParts } from './InteriorParts'

/** A visitor's knock on the farmhouse door: asked of the room, then seen and heard by everyone on the farm. */
export class DoorKnock {
  private nextAt = 0
  /** The visitor's own farmer stands on the doorstep, 0 to 1 of the way up to it. */
  private step?: { progress: number }

  constructor(
    private readonly parts: InteriorParts,
    private readonly doors: BuildingDoors,
    /** The player is in a room. */
    private readonly isInside: () => boolean,
    /** The player is going through a door, which must not shake meanwhile. */
    private readonly isPassing: () => boolean,
  ) {}

  /** The player's own farmer is at it. */
  get isPlaying(): boolean {
    return !!this.step
  }

  /** The last knock was only just now. */
  get isTooSoon(): boolean {
    return Date.now() < this.nextAt
  }

  ask(door: string): void {
    if (this.isTooSoon) return
    const { player, session, room } = this.parts
    player.face(player.position.x, player.position.y - 1)
    session.reportPosition(player.position, player.facing, false)
    if (sendIfOpen(room, TRAVEL_MSG.knock, { door })) this.nextAt = Date.now() + KNOCK_COOLDOWN_MS
  }

  knocked(event: Knocked): void {
    const { scene, room, session, audio, say } = this.parts
    const isOwn = event.sessionId === room.sessionId
    if (isOwn) this.stepUp()
    scene.time.delayedCall(KNOCK_FIRST_MS, () => {
      audio.play(SOUND.knock, undefined, this.isInside() ? 10 ** (KNOCK_INSIDE_DB / 20) : 1)
      this.shake()
    })
    scene.time.delayedCall(KNOCK_SECOND_MS, () => this.shake())
    scene.time.delayedCall(KNOCK_END_MS, () => {
      if (isOwn) {
        this.stepDown()
        say('A casa de ' + event.owner + ' é só dele(a)')
      } else if (session.canWork) say(event.visitor + ' bateu na sua porta')
    })
  }

  private stepUp(): void {
    const { scene, player } = this.parts
    this.step = { progress: 0 }
    player.loopWork(CHARACTER_CYCLE.walk)
    scene.tweens.add({ targets: this.step, progress: 1, duration: KNOCK_STEP_MS })
    scene.time.delayedCall(KNOCK_STEP_MS, () => player.startWork(CHARACTER_CYCLE.knock))
  }

  private stepDown(): void {
    const { scene, player } = this.parts
    player.face(player.position.x, player.position.y + 1)
    player.loopWork(CHARACTER_CYCLE.walk)
    scene.tweens.add({
      targets: this.step,
      progress: 0,
      duration: KNOCK_STEP_MS,
      onComplete: () => {
        this.step = undefined
        player.endWork()
      },
    })
  }

  private shake(): void {
    if (!this.isInside() && !this.isPassing()) this.doors.shake()
  }

  /** Each frame while he is on the doorstep. */
  update(): void {
    if (!this.step) return
    const foot = this.doors.house.getBottomCenter()
    this.parts.player.stepOnto(foot.x - KNOCK_STEP_LEFT, foot.y - KNOCK_STEP_UP, this.step.progress)
  }
}
