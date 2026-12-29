import Phaser from 'phaser'
import { ACUPUNCTURE, acupunctureLine, brazilDay, doctorAt, tileToWorld, vec2 } from '@ff2/shared'
import { SOUND } from '../../constants/audio'
import { CHARACTER_CYCLE } from '../../constants/character'
import { ACUPUNCTURE_SHOW as SHOW } from '../../constants/clinic'
import { HUD_ICON } from '../../constants/hud'
import { LIGHT_MAP_DEPTH } from '../../constants/lighting'
import { SLEEP_MARK } from '../../constants/sleep'
import { addIcon } from '../../ui/icons'
import { prefersReducedMotion } from '../../ui/kit/feel'
import { FloatingLabels } from '../../ui/kit/FloatingLabels'
import { FlyingIcons } from '../../ui/kit/FlyingIcons'
import { payFee } from '../../ui/kit/payCoins'
import { depthOfFoot } from '../depth'
import type { DoctorCareParts } from './DoctorCare'
import { DoctorRound } from './DoctorRound'
import { Needles } from './Needles'

const bedOnGround = tileToWorld(SHOW.bed.at.x, SHOW.bed.at.y, vec2())
/** Over the stretcher and whoever stands behind it. */
export const PATIENT_DEPTH = depthOfFoot(bedOnGround.y) + 1
const CLOSE_UP_AT = vec2(bedOnGround.x + SHOW.closeUp.fromFootPx.x, bedOnGround.y + SHOW.closeUp.fromFootPx.y)

/**
 * A session (Lucas 2026-12-28): the farmer climbs on the stretcher, Wilso jokes and sticks the needles in, everything
 * goes dark, and they wake up rested. The room settled it before this starts, so closing the game loses nothing.
 */
export class AcupunctureShow {
  isPlaying = false
  isLyingDown = false
  private readonly round: DoctorRound
  private readonly labels: FloatingLabels
  private readonly flying: FlyingIcons

  constructor(private readonly parts: DoctorCareParts) {
    this.round = new DoctorRound(parts.doctor)
    this.labels = new FloatingLabels(parts.scene)
    this.flying = new FlyingIcons(parts.scene)
  }

  update(): void {
    this.round.update()
  }

  async play(charge: number): Promise<void> {
    const { store, hud, player, doctor, walker, say } = this.parts
    this.isPlaying = true
    hud.holdEnergy(ACUPUNCTURE.energy)
    store.changed()
    payFee({ ...this.parts, flying: this.flying }, charge, this.parts.doctorOnScreen)
    const day = brazilDay(store.now())
    const bedside = { ...player.position }
    walker.closeUp(CLOSE_UP_AT, SHOW.closeUp.zoom, SHOW.closeUp.ms)
    await Promise.all([this.lieDown(), this.round.toPatient(), this.wait(SHOW.closeUp.ms)])
    await say(acupunctureLine('before', day))
    const needles = new Needles(this.parts.scene, player.sprite, PATIENT_DEPTH + 1)
    await this.stickAll(needles)
    await this.wait(SHOW.admireMs)
    await this.sleep(() => {
      needles.remove()
      this.round.home()
      walker.stepBack()
    })
    await this.getUp(bedside)
    player.face(doctorAt.x, doctorAt.y)
    doctor.face(bedside.x, bedside.y)
    await this.reward()
    await say(acupunctureLine('after', day))
    this.isPlaying = false
  }

  private wait(ms: number): Promise<void> {
    return new Promise((over) => this.parts.scene.time.delayedCall(ms, over))
  }

  private tween(ms: number, update: (t: number) => void, delay = 0): Promise<void> {
    const run = { t: 0 }
    return new Promise((over) =>
      this.parts.scene.tweens.add({
        targets: run,
        t: 1,
        delay,
        duration: ms,
        onUpdate: () => update(run.t),
        onComplete: () => over(),
      }),
    )
  }

  /** `t` of the way from the floor to the stretcher, with a hop over its edge. */
  private climb(from: Readonly<{ x: number; y: number }>, t: number): void {
    const { player } = this.parts
    const { at, risePx } = SHOW.bed
    const { Linear } = Phaser.Math
    const hop = prefersReducedMotion() ? 0 : Math.sin(t * Math.PI) * SHOW.climb.hopPx
    player.setLift(risePx * t + hop)
    player.placeAt(Linear(from.x, at.x, t), Linear(from.y, at.y, t))
  }

  private async lieDown(): Promise<void> {
    const { player, audio, reportPosition } = this.parts
    const from = { ...player.position }
    // The last the others hear of where they are: standing still, or they would be seen walking on the spot.
    reportPosition()
    this.isLyingDown = true
    player.setRaised(PATIENT_DEPTH)
    player.face(from.x, from.y - 1)
    player.startWork(CHARACTER_CYCLE.lieDown)
    audio.play(SOUND.lieDown)
    await this.tween(SHOW.climb.ms, (t) => this.climb(from, t))
    this.climb(from, 1)
    await this.wait(SHOW.climb.settleMs)
  }

  private async getUp(to: Readonly<{ x: number; y: number }>): Promise<void> {
    const { player, audio } = this.parts
    player.startWork(CHARACTER_CYCLE.wake)
    await this.wait(SHOW.wake.yawnMs)
    audio.play(SOUND.yawn)
    await this.wait(SHOW.wake.sitMs)
    await this.tween(SHOW.climb.ms, (t) => this.climb(to, 1 - t))
    player.endWork()
    player.setLift(0)
    player.setRaised(undefined)
    player.placeAt(to.x, to.y)
    this.isLyingDown = false
  }

  private async stickAll(needles: Needles): Promise<void> {
    const { player, doctor, audio } = this.parts
    doctor.loopWork(CHARACTER_CYCLE.harvest)
    for (const [i, ms] of SHOW.needleAfterMs.entries()) {
      await this.wait(ms)
      needles.stick(() => {
        audio.play(SOUND.crystalTall, SHOW.needleNotes[i % SHOW.needleNotes.length], SHOW.needleGain)
        if (prefersReducedMotion() || i > SHOW.jolt.last) return
        const { px, ms } = SHOW.jolt
        player.setLift(SHOW.bed.risePx + px)
        needles.moveUp(px)
        this.parts.scene.time.delayedCall(ms, () => {
          player.setLift(SHOW.bed.risePx)
          needles.moveUp(-px)
        })
      })
    }
    await this.wait(SHOW.needleRestMs)
    doctor.endWork()
  }

  /** The dark comes down, time goes by, and what happens in it happens unseen. */
  private async sleep(unseen: () => void): Promise<void> {
    const { scene, audio, player } = this.parts
    const { colour, fadeMs, holdMs } = SHOW.dark
    const { width, height } = scene.scale
    const shade = scene.add
      .rectangle(width / 2, height / 2, width * 2, height * 2, colour)
      .setScrollFactor(0)
      .setDepth(LIGHT_MAP_DEPTH + 1)
      .setAlpha(0)
    await this.tween(fadeMs, (t) => shade.setAlpha(t))
    shade.setAlpha(1)
    audio.play(SOUND.windChime)
    unseen()
    this.driftMarks(player.sprite)
    await this.wait(holdMs)
    await this.tween(fadeMs, (t) => shade.setAlpha(1 - t))
    shade.destroy()
  }

  private driftMarks(patient: Readonly<{ x: number; y: number }>): void {
    const { count, everyMs, ms, risePx, driftPx, fromPx } = SHOW.marks
    const [x, y] = [patient.x + fromPx.x, patient.y + fromPx.y]
    for (let i = 0; i < count; i++) {
      const mark = addIcon(this.parts.scene, x, y, SLEEP_MARK.icon)
        .setDepth(LIGHT_MAP_DEPTH + 2)
        .setAlpha(0)
      void this.tween(
        ms,
        (t) =>
          mark
            .setPosition(Math.round(x + driftPx * t), Math.round(y - risePx * t))
            .setAlpha(Math.min(1, t / SLEEP_MARK.fadeIn, (1 - t) / SLEEP_MARK.fadeOut)),
        i * everyMs,
      ).then(() => mark.destroy())
    }
  }

  /** The energy goes up over the farmer's head and fills the bar as it lands there. */
  private async reward(): Promise<void> {
    const { hud, audio, player, toScreen } = this.parts
    const { afterMs, aboveHeadPx, holdMs, flyMs } = SHOW.reward
    await this.wait(afterMs)
    const { x, y } = player.sprite
    const at = toScreen({ x, y: y - player.headAboveFoot - aboveHeadPx })
    await new Promise<void>((land) =>
      this.labels.riseThenFly(
        `+${ACUPUNCTURE.energy}`,
        at,
        () => hud.energyCentre(),
        { icon: HUD_ICON.energy, holdMs, flyMs },
        { land },
      ),
    )
    hud.holdEnergy(0)
    hud.pulseEnergy()
    audio.play(SOUND.xpIn, SHOW.reward.semitones)
    await this.wait(SHOW.reward.restMs)
  }
}
