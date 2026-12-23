import { VILLAGE_NPCS, type CharacterBody } from '@ff2/shared'
import type Phaser from 'phaser'
import { VILLAGE_NPC_VOICE } from '../constants/audio'
import { FISHING_INTRO, LESSON, LESSON_PORTRAIT_RADIUS } from '../constants/fishing'
import { FRIEND_PORTRAIT } from '../constants/friends'
import { TOUR_FEEL } from '../constants/tour'
import type { DialogBox } from '../ui/DialogBox'
import { FriendPortraits } from '../ui/friends/FriendPortraits'
import { ensureRingedDisc } from '../ui/headPortrait'
import { openSpeechBox } from '../ui/speechBox'
import { npcLine } from '../village/npcLine'

/**
 * Ana's lesson: the player taps each line closed (#657). Once the line is cast the game brings the next cue, whether
 * the last one was closed or not.
 */
export class FishingLesson {
  private box?: DialogBox
  private disc?: Phaser.GameObjects.Image
  /** The cue last shown: closed by a tap, it does not come back. */
  private step?: keyof typeof LESSON
  private readonly portrait: Promise<string | undefined>

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly body: CharacterBody,
    private readonly bottom: () => number,
    private readonly play: (id: string, semitones?: number) => void,
  ) {
    this.portrait = new FriendPortraits(scene, LESSON_PORTRAIT_RADIUS).portraitOf(VILLAGE_NPCS.ana.look)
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
    box.say(
      lines.map((line) => npcLine(line, this.body)),
      () => {
        if (this.box !== box) return
        this.closeLine()
        onDone?.()
      },
    )
    void this.portrait.then((key) => {
      if (!key || !box.container.active || this.box !== box) return
      const { ring, colours } = FRIEND_PORTRAIT
      const radius = LESSON_PORTRAIT_RADIUS
      const backdropKey = 'ana-aula-retrato-fundo'
      ensureRingedDisc(scene, backdropKey, radius + ring, ring, { ring: colours.ring, fill: colours.backdrop })
      const x = Math.round(box.bounds().width / 2 - radius - ring)
      const y = -Math.round(box.height / 2)
      this.disc = scene.add.image(x, y, backdropKey).setScrollFactor(0)
      this.disc.setInteractive({ useHandCursor: true }).on('pointerup', () => box.advance())
      const head = scene.add.image(x, y, key).setScrollFactor(0)
      box.container.add([this.disc, head])
    })
  }

  close(): void {
    this.closeLine()
    this.step = undefined
  }

  private closeLine(): void {
    this.box?.container.destroy()
    this.box = undefined
    this.disc = undefined
  }
}
