import Phaser from 'phaser'
import { FEEL, FLOAT_LABEL, LABEL_FLIGHT } from '../../constants/ui'
import type { ScreenPoint } from './FlyingIcons'

/** What the flight moves: one label of the pool. */
export interface FlyingLabel {
  /** Its whole width on the screen, tag included. */
  readonly width: number
  /** Draws it with its middle at (x, y), its text knocked `recoil` px aside and its tag at `tagScale` (0 = not there). */
  place(x: number, y: number, look: { tagScale: number; recoil: number }): void
  release(): void
}

export interface FlightTiming {
  /** It rests this long once it is up and its tag is there. */
  holdMs: number
  flyMs: number
  /** The tag pops in this long after the label shows; without it the tag is there from the start. */
  tagPopsMs?: number
}

/**
 * One label on its way into the HUD: it rises, its tag pops in, it rests and flies in an arc to its place. A newer one
 * on the same spot pushes it up a row and sends it off as soon as it could be read, so the numbers of harvests in a
 * row never cover each other.
 */
export class LabelFlight {
  private readonly motion = { rise: 0, pushed: 0, fly: 0, pop: 1 }
  /** Where it rests: the top of its rise, and higher once pushed. */
  private readonly rest: ScreenPoint
  private readonly bornAt: number
  /** Up and with its tag, this long after it showed. */
  private readonly readyMs: number
  private leaving: Phaser.Time.TimerEvent
  private hurried = false
  private landed = false
  private at: ScreenPoint

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly label: FlyingLabel,
    from: ScreenPoint,
    private readonly to: () => ScreenPoint,
    private readonly timing: FlightTiming,
    private readonly on: { tag?: () => void; land: () => void },
  ) {
    const riseMs = FLOAT_LABEL.riseMs / 2
    this.rest = { x: from.x, y: from.y - FLOAT_LABEL.rise }
    this.at = from
    this.bornAt = scene.time.now
    this.readyMs = Math.max(riseMs, timing.tagPopsMs ?? 0)
    if (timing.tagPopsMs !== undefined) {
      this.motion.pop = -1
      scene.time.delayedCall(timing.tagPopsMs, () => this.popTag())
    }
    scene.tweens.add({
      targets: this.motion,
      rise: 1,
      duration: riseMs,
      ease: 'Quad.easeOut',
      onUpdate: () => this.draw(),
    })
    this.leaving = scene.time.delayedCall(this.readyMs + timing.holdMs, () => this.leave())
    this.draw()
  }

  /** Where it is now on the screen (its middle). */
  get x(): number {
    return this.at.x
  }

  get y(): number {
    return this.at.y
  }

  get width(): number {
    return this.label.width
  }

  /** The label's top right corner, where what came with it sits; undefined once it has landed. */
  get corner(): ScreenPoint | undefined {
    return this.landed ? undefined : { x: this.at.x + this.label.width / 2, y: this.at.y }
  }

  /** A newer label takes its place: it goes up `by` px and leaves as soon as it has been whole for a moment. */
  makeRoom(by: number): void {
    if (by > 0) {
      this.rest.y -= by
      this.motion.pushed += by
      this.scene.tweens.add({
        targets: this.motion,
        pushed: 0,
        duration: LABEL_FLIGHT.pushMs,
        ease: 'Quad.easeOut',
        onUpdate: () => this.draw(),
      })
    }
    if (this.hurried) return
    this.hurried = true
    if (this.leaving.getRemaining() <= 0) return
    this.leaving.remove()
    const soonest = this.bornAt + this.readyMs + LABEL_FLIGHT.leastHoldMs
    this.leaving = this.scene.time.delayedCall(Math.max(0, soonest - this.scene.time.now), () => this.leave())
  }

  private popTag(): void {
    this.on.tag?.()
    this.motion.pop = 0
    this.scene.tweens.add({
      targets: this.motion,
      pop: 1,
      duration: LABEL_FLIGHT.popMs,
      ease: 'Quad.easeOut',
      onUpdate: () => this.draw(),
    })
    this.draw()
  }

  private leave(): void {
    this.scene.tweens.add({
      targets: this.motion,
      fly: 1,
      duration: this.timing.flyMs,
      ease: 'Sine.easeIn',
      onUpdate: () => this.draw(),
      onComplete: () => {
        this.landed = true
        this.label.release()
        this.on.land()
      },
    })
  }

  private draw(): void {
    const { rise, pushed, fly, pop } = this.motion
    const restY = this.rest.y + FLOAT_LABEL.rise * (1 - rise) + pushed
    const end = fly > 0 ? this.to() : this.rest
    const lift = Math.sin(fly * Math.PI) * FEEL.flyArc
    this.at = { x: Phaser.Math.Linear(this.rest.x, end.x, fly), y: Phaser.Math.Linear(restY, end.y, fly) - lift }
    this.label.place(this.at.x, this.at.y, {
      tagScale: pop < 0 ? 0 : Phaser.Math.Linear(LABEL_FLIGHT.popScale, 1, pop),
      recoil: pop < 0 ? 0 : Math.round(LABEL_FLIGHT.recoil * (1 - pop)),
    })
  }
}
