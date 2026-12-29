import Phaser from 'phaser'
import { tileToWorld, vec2 } from '@ff2/shared'
import { ACUPUNCTURE_SHOW as SHOW } from '../../constants/clinic'
import type { RemoteFigure } from '../../net/RemoteFarmers'
import { CHARACTER_CYCLE } from '../../constants/character'
import { PATIENT_DEPTH } from './AcupunctureShow'
import type { DoctorCareParts } from './DoctorCare'
import { DoctorRound } from './DoctorRound'
import { Needles } from './Needles'

/** Somebody else on the stretcher, as the others in the room see it: the needles, and none of the dark. */
export class WatchedSession {
  private patient?: RemoteFigure
  private needles?: Needles
  private timers: Phaser.Time.TimerEvent[] = []
  /** Scene ms: when they got to the stretcher, and when they are off it. */
  private liesSince?: number
  private endsAt = 0
  private readonly round: DoctorRound
  private readonly place

  constructor(private readonly parts: DoctorCareParts) {
    this.round = new DoctorRound(parts.doctor)
    const { x, y } = tileToWorld(SHOW.bed.at.x, SHOW.bed.at.y, vec2())
    this.place = { x, y: y - SHOW.bed.risePx, depth: PATIENT_DEPTH }
  }

  start(sessionId: string): void {
    this.drop()
    const { scene, remote, doctor } = this.parts
    this.patient = remote.figureOf(sessionId)
    if (!this.patient) return
    this.liesSince = undefined
    this.endsAt = scene.time.now + SHOW.watched.ms
    const needles = (this.needles = new Needles(scene, this.place, PATIENT_DEPTH + 1))
    void this.round.toPatient()
    let at = SHOW.watched.needlesAfterMs
    this.after(at, () => doctor.loopWork(CHARACTER_CYCLE.harvest))
    for (const ms of SHOW.needleAfterMs) this.after((at += ms), () => needles.stick(() => undefined))
    this.after(at + SHOW.needleRestMs, () => doctor.endWork())
    const { wakesAfterMs, ms } = SHOW.watched
    this.after(wakesAfterMs, () => {
      needles.remove()
      this.patient?.swing(CHARACTER_CYCLE.wake, SHOW.bed.at, ms - wakesAfterMs)
    })
    this.after(ms, () => this.finish())
  }

  private after(ms: number, run: () => void): void {
    this.timers.push(this.parts.scene.time.delayedCall(ms, run))
  }

  /** Wilso leaves this patient, but stays where he is: somebody else is next. */
  drop(): void {
    this.patient = undefined
    for (const timer of this.timers) timer.remove()
    this.timers = []
    this.needles?.remove()
    this.parts.doctor.endWork()
  }

  /** Over, or left halfway: he goes back to his place. */
  private finish(): void {
    this.drop()
    this.round.home(true)
  }

  /** After the others are drawn where they stand. */
  update(): void {
    this.round.update()
    const { patient } = this
    if (!patient) return
    if (patient.gone) return this.finish()
    const { now } = this.parts.scene.time
    if (!patient.isSwinging) {
      // They may still be drawn on their way here, and a last step ends whatever a figure does.
      this.liesSince = undefined
      return patient.swing(CHARACTER_CYCLE.lieDown, SHOW.bed.at, this.endsAt - now)
    }
    this.liesSince ??= now
    const { ms: climbMs, hopPx } = SHOW.climb
    const share = Phaser.Math.Clamp(Math.min(now - this.liesSince, this.endsAt - now) / climbMs, 0, 1)
    const { x, y } = patient.foot
    patient.decorate(undefined, {
      x: Phaser.Math.Linear(x, this.place.x, share),
      y: Phaser.Math.Linear(y, this.place.y, share) - Math.sin(share * Math.PI) * hopPx,
      depth: this.place.depth,
    })
  }
}
