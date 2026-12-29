import {
  ACUPUNCTURE,
  ACUPUNCTURE_REFUSAL,
  ACUPUNCTURE_REFUSAL_LINES,
  acupuncturePrice,
  acupunctureRefusal,
  bedside,
  BREJO_MSG,
  DEED,
  NPC_TALK_REACH_TILES,
  vec2,
  WILSO,
  type Treated,
  type Vec2,
  type WilsoSaid,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../../constants/audio'
import { ACUPUNCTURE_TEXT, DOCTOR_TARGET } from '../../constants/clinic'
import { ACTION, BUBBLE_ARC_RADIUS } from '../../constants/interaction'
import { TRAVEL_ANSWER_TIMEOUT_MS } from '../../constants/net'
import { NPC_TALK_STAND_TILES } from '../../constants/village'
import type { Player } from '../../entities/Player'
import type { ActionExtras } from '../../interaction/ActionBubbles'
import type { ChosenAction, Interactable } from '../../interaction/Interactable'
import { onRoomMessage } from '../../net/onRoomMessage'
import { sendIfOpen } from '../../net/sendIfOpen'
import type { ScreenPoint } from '../../ui/kit/FlyingIcons'
import { npcLine } from '../../village/npcLine'
import { AcupunctureShow } from './AcupunctureShow'
import type { ClinicHost } from './ClinicVisit'
import { DoctorRound } from './DoctorRound'
import { WatchedSession } from './WatchedSession'

export interface DoctorCareParts extends Omit<ClinicHost, 'bottom'> {
  scene: Phaser.Scene
  doctor: Player
  doctorOnScreen: () => ScreenPoint
  toScreen: (world: ScreenPoint) => ScreenPoint
  say: (line: string) => Promise<void>
}

/** What Wilso does for whoever comes in on their own feet (#880): a chat, and once a day his paid acupuncture. */
export class DoctorCare {
  /** Sent for, not answered yet. */
  private asked = false
  private readonly round: DoctorRound
  private readonly show: AcupunctureShow
  private readonly watched: WatchedSession

  constructor(private readonly parts: DoctorCareParts) {
    const { room, remote } = parts
    this.round = new DoctorRound(parts.doctor)
    this.show = new AcupunctureShow(parts, this.round)
    this.watched = new WatchedSession(parts, this.round)
    onRoomMessage<WilsoSaid>(room, BREJO_MSG.said, ({ line }) => this.says(line))
    onRoomMessage<Treated>(room, BREJO_MSG.treated, (reply) => void this.treated(reply))
    // The answer may have been lost with the connection. A second ask is never charged.
    room.onReconnect(() => {
      if (this.asked) sendIfOpen(room, BREJO_MSG.acupuncture, {})
    })
    remote.deeds.begins(DEED.acupuncture, ({ sessionId }) => {
      if (!this.isTreating) this.watched.start(sessionId)
    })
  }

  get isBusy(): boolean {
    return this.asked || this.isTreating
  }
  get isTreating(): boolean {
    return this.show.isPlaying
  }
  /** Going round the stretcher, or with whoever lies on it: he has no eyes for anybody else. */
  get isWithPatient(): boolean {
    return this.round.isWithPatient || this.parts.doctor.isWalkingPath
  }
  /** The farmer lies where nobody can walk: the server must not hear of it. */
  get isLyingDown(): boolean {
    return this.show.isLyingDown
  }

  update(): void {
    this.round.update()
    this.watched.update()
  }

  /** His bubbles, when he is among the tapped objects. */
  among(over: readonly Phaser.GameObjects.GameObject[]): Interactable | undefined {
    return over.includes(this.parts.doctor.sprite) ? this.target() : undefined
  }

  /** His bubbles, when the farmer stands by him. */
  near(at: Readonly<Vec2>): Interactable | undefined {
    const { x, y } = this.parts.doctor.position
    return Math.hypot(at.x - x, at.y - y) <= NPC_TALK_REACH_TILES ? this.target() : undefined
  }

  private target(): Interactable {
    const { sprite, position } = this.parts.doctor
    const top = sprite.getTopCenter()
    return {
      target: DOCTOR_TARGET,
      anchor: vec2(top.x, top.y + BUBBLE_ARC_RADIUS),
      tile: vec2(position.x, position.y),
      // In the middle, his is the highest bubble: the tag over it covers neither the others nor him.
      actions: [ACTION.walk, ACTION.acupuncture, ACTION.talk],
      outline: { images: [sprite] },
    }
  }

  extras({ target }: Interactable): ActionExtras | undefined {
    if (target !== DOCTOR_TARGET) return undefined
    const refusal = this.refusal
    const { store } = this.parts
    const price = acupuncturePrice(store.doc.progress.level).toLocaleString('pt-BR')
    return {
      [ACTION.acupuncture]: {
        empty: refusal !== null,
        caption:
          refusal === ACUPUNCTURE_REFUSAL.usedToday
            ? { above: true, text: ACUPUNCTURE_TEXT.tomorrow }
            : {
                above: true,
                lead: ACUPUNCTURE_TEXT.gain(ACUPUNCTURE.energy),
                text: price,
                coin: true,
                warn: refusal === ACUPUNCTURE_REFUSAL.noMoney,
              },
      },
    }
  }

  private get refusal() {
    const { store } = this.parts
    return acupunctureRefusal(store.doc, store.now())
  }

  /** Whether the bubble chosen was one of his. */
  choose({ target, action }: ChosenAction): boolean {
    if (target !== DOCTOR_TARGET) return false
    const { walker, doctor, room, reportPosition } = this.parts
    const beside = { position: doctor.position, reach: NPC_TALK_REACH_TILES, gap: NPC_TALK_STAND_TILES }
    if (action === ACTION.walk) walker.walkBeside(beside, () => undefined)
    else if (action === ACTION.talk)
      walker.walkBeside(beside, () => {
        reportPosition()
        sendIfOpen(room, BREJO_MSG.talk, {})
      })
    else if (action === ACTION.acupuncture) this.goToBed()
    return true
  }

  /** The greyed-out bubble: he says why. */
  refuse({ target }: ChosenAction): void {
    const { refusal } = this
    if (target !== DOCTOR_TARGET || refusal === null) return
    this.parts.audio.play(SOUND.denied)
    void this.parts.say(ACUPUNCTURE_REFUSAL_LINES[refusal])
  }

  private goToBed(): void {
    const { walker, reportPosition, player } = this.parts
    const ask = () => {
      reportPosition()
      this.ask()
    }
    if (Math.hypot(player.position.x - bedside.x, player.position.y - bedside.y) < 0.05) ask()
    else walker.walkTo(bedside.x, bedside.y, ask)
  }

  private ask(): void {
    const { scene, room, audio } = this.parts
    if (!sendIfOpen(room, BREJO_MSG.acupuncture, {})) return audio.play(SOUND.denied)
    this.asked = true
    scene.time.delayedCall(TRAVEL_ANSWER_TIMEOUT_MS, () => {
      this.asked = false
    })
  }

  private says(line: number): void {
    const text = WILSO.lines[line]
    if (text && !this.isBusy) void this.parts.say(npcLine(text, this.parts.body))
  }

  private async treated({ charge, refusal, doc }: Treated): Promise<void> {
    if (this.isTreating) return
    const { store, say, audio } = this.parts
    // Asked for only while he may be had: used today, he was taken by the ask whose answer never came.
    const isDone = charge > 0 || (this.asked && refusal === ACUPUNCTURE_REFUSAL.usedToday)
    this.asked = false
    Object.assign(store.doc, doc)
    if (isDone) {
      this.watched.drop()
      return this.show.play(charge || acupuncturePrice(doc.progress.level))
    }
    store.changed()
    audio.play(SOUND.denied)
    if (refusal) await say(ACUPUNCTURE_REFUSAL_LINES[refusal])
  }
}
