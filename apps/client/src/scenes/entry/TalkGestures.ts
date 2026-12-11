import type { Facing } from '@ff2/shared'
import { CHARACTER_CYCLE, FARMER_HEAD_ABOVE_FOOT } from '../../constants/character'
import { TALK_FEEL } from '../../constants/entry'
import type { Paperdoll } from '../../entities/Paperdoll'
import type { DialogBox } from '../../ui/DialogBox'
import { SpeechDots } from '../../ui/SpeechDots'

/** A character in a talk: their doll and the way they face. */
export interface Talker {
  doll: Paperdoll
  facing: Facing
}

/**
 * Bodies that talk (Lucas 2026-12-10): when a line starts the speaker hops a little and paper speech dots bob over
 * their head; while it types out they gesture (the `falar` loop); when it is all shown they finish the gesture and
 * rest, the dots go, and a moment later the one listening nods (`concordar`).
 */
export class TalkGestures {
  private nodTimer: Phaser.Time.TimerEvent | undefined
  private readonly dots: SpeechDots
  /** Where the speaker stands, so a hop always lands back on it. */
  private readonly speakerFootY: number

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly speaker: Talker,
    private readonly listener: Talker,
    dotsDepth: number,
  ) {
    this.dots = new SpeechDots(scene, dotsDepth)
    this.speakerFootY = speaker.doll.sprite.y
  }

  /** Follows a speech box's lines. */
  follow(box: DialogBox): void {
    box.whileSpeaking((speaking) => (speaking ? this.speak() : this.pause()))
  }

  private speak(): void {
    this.nodTimer?.remove()
    const { doll, facing } = this.speaker
    doll.play(CHARACTER_CYCLE.talk, facing)
    const sprite = doll.sprite
    const foot = this.speakerFootY
    this.dots.showAt(sprite.x, foot - FARMER_HEAD_ABOVE_FOOT - TALK_FEEL.dotsAboveHead)
    this.scene.tweens.killTweensOf(sprite)
    sprite.setY(foot)
    this.scene.tweens.add({ targets: sprite, y: foot - TALK_FEEL.hopPx, duration: TALK_FEEL.hopMs, yoyo: true })
  }

  private pause(): void {
    const { speaker, listener } = this
    speaker.doll.playAfterLoop(CHARACTER_CYCLE.idle, speaker.facing)
    this.dots.hide()
    this.nodTimer = this.scene.time.delayedCall(TALK_FEEL.nodAfterMs, () =>
      listener.doll.playOnceThen(CHARACTER_CYCLE.nod, CHARACTER_CYCLE.idle, listener.facing),
    )
  }
}
