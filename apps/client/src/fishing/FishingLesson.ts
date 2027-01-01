import { NPC, type CharacterBody } from '@ff2/shared'
import type Phaser from 'phaser'
import type { SpeechPlay } from '../audio/dialogVoice'
import { FISHING_INTRO, LESSON } from '../constants/fishing'
import { TOUR_FEEL } from '../constants/tour'
import type { DialogBox } from '../ui/DialogBox'
import { npcLine } from '../npcs/npcLine'
import { openNpcBox } from '../npcs/openNpcBox'
import { speechHead } from '../ui/speechPortrait'

/**
 * Ana's lesson: the player taps each line closed (#657). Once the line is cast the game brings the next cue, whether
 * the last one was closed or not.
 */
export class FishingLesson {
  private box?: DialogBox
  /** The cue last shown: closed by a tap, it does not come back. */
  private step?: keyof typeof LESSON

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly body: CharacterBody,
    private readonly bottom: () => number,
    private readonly play: SpeechPlay,
  ) {
    // Cut now, so it is there with her first word.
    void speechHead(scene, NPC.ana)
  }

  owns(object: Phaser.GameObjects.GameObject): boolean {
    return !!this.box?.owns(object)
  }

  /** Phaser adds a new paper to its hit list on the next PRE_UPDATE. A fast
   * tap in that gap still belongs to Ana, even when the lesson changes pages. */
  takesTap(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): boolean {
    if (over.some((object) => this.owns(object))) return true
    if (!this.box?.bounds().contains(pointer.x, pointer.y)) return false
    this.box.advance()
    return true
  }

  get visible(): boolean {
    return !!this.box
  }

  introduce(onDone: () => void): void {
    this.close()
    this.open(FISHING_INTRO, onDone)
  }

  advance(): void {
    this.box?.advance()
  }

  show(step: keyof typeof LESSON): void {
    if (this.step === step) return
    this.close()
    this.step = step
    this.open([LESSON[step]])
  }

  private open(lines: readonly string[], onDone?: () => void): void {
    const box = openNpcBox(this.scene, NPC.ana, this.play, this.bottom() - TOUR_FEEL.boxOverHud)
    this.box = box
    box.say(
      lines.map((line) => npcLine(line, this.body)),
      () => {
        if (this.box !== box) return
        this.closeLine()
        onDone?.()
      },
    )
  }

  close(): void {
    this.closeLine()
    this.step = undefined
  }

  private closeLine(): void {
    this.box?.container.destroy()
    this.box = undefined
  }
}
