import { VILLAGE_NPCS, type CharacterBody } from '@ff2/shared'
import type Phaser from 'phaser'
import { VILLAGE_NPC_VOICE } from '../constants/audio'
import { FISHING_INTRO, LESSON } from '../constants/fishing'
import { TOUR_FEEL } from '../constants/tour'
import type { DialogBox } from '../ui/DialogBox'
import { openSpeechBox } from '../ui/speechBox'
import { addSpeechPortrait, speechHead } from '../ui/speechPortrait'
import { npcLine } from '../village/npcLine'

/** The player advances the introduction. The game advances the cues once the line is cast. */
export class FishingLesson {
  private box?: DialogBox
  private disc?: Phaser.GameObjects.Image
  private step?: keyof typeof LESSON
  private readonly portrait: Promise<string | undefined>

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly body: CharacterBody,
    private readonly bottom: () => number,
    private readonly play: (id: string, semitones?: number) => void,
  ) {
    this.portrait = speechHead(scene, 'ana')
  }

  owns(object: Phaser.GameObjects.GameObject): boolean {
    return object === this.disc || !!this.box?.owns(object)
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
    const { scene } = this
    const box = openSpeechBox(
      scene,
      VILLAGE_NPCS.ana.name,
      VILLAGE_NPC_VOICE.ana,
      this.play,
      this.bottom() - TOUR_FEEL.boxOverHud,
      true,
    )
    this.box = box
    if (!onDone) box.holdLastPage()
    box.say(
      lines.map((line) => npcLine(line, this.body)),
      () => {
        if (!onDone || this.box !== box) return
        this.close()
        onDone()
      },
    )
    void this.portrait.then((key) => {
      if (!key || !box.container.active || this.box !== box) return
      const portrait = addSpeechPortrait(scene, key, () => box.advance())
      portrait.place(box.bounds().width, box.height)
      this.disc = portrait.disc
      box.container.add([portrait.disc, portrait.head])
    })
  }

  close(): void {
    this.box?.container.destroy()
    this.box = undefined
    this.disc = undefined
    this.step = undefined
  }
}
