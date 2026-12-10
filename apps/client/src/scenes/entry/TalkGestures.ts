import type { Facing } from '@ff2/shared'
import { CHARACTER_CYCLE } from '../../constants/character'
import { TALK_FEEL } from '../../constants/entry'
import type { Paperdoll } from '../../entities/Paperdoll'
import type { DialogBox } from '../../ui/DialogBox'

/** A character in a talk: their doll and the way they face. */
export interface Talker {
  doll: Paperdoll
  facing: Facing
}

/**
 * Bodies that talk (Lucas 2026-12-10): while a line types out the speaker gestures (the `falar` loop); when it is all
 * shown they finish the gesture and rest, and a moment later the one listening nods (`concordar`).
 */
export class TalkGestures {
  private nodTimer: Phaser.Time.TimerEvent | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly speaker: Talker,
    private readonly listener: Talker,
  ) {}

  /** Follows a speech box's lines. */
  follow(box: DialogBox): void {
    box.whileSpeaking((speaking) => (speaking ? this.speak() : this.pause()))
  }

  private speak(): void {
    this.nodTimer?.remove()
    this.speaker.doll.play(CHARACTER_CYCLE.talk, this.speaker.facing)
  }

  private pause(): void {
    const { speaker, listener } = this
    speaker.doll.playAfterLoop(CHARACTER_CYCLE.idle, speaker.facing)
    this.nodTimer = this.scene.time.delayedCall(TALK_FEEL.nodAfterMs, () =>
      listener.doll.playOnceThen(CHARACTER_CYCLE.nod, CHARACTER_CYCLE.idle, listener.facing),
    )
  }
}
