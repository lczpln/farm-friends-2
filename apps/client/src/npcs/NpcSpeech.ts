import type { CharacterBody, NpcId } from '@ff2/shared'
import Phaser from 'phaser'
import type { SpeechPlay } from '../audio/dialogVoice'
import type { DialogBox } from '../ui/DialogBox'
import { npcLine } from './npcLine'
import { openNpcBox } from './openNpcBox'

export interface NpcSpeechParts {
  scene: Phaser.Scene
  play: SpeechPlay
  /** The player's body: how their family and Wilso address them. */
  body: () => CharacterBody
  /** The box's bottom edge on the screen: over the buttons, so it never hides them (critic, #194). */
  bottom: () => number
}

export interface NpcWords {
  npc: NpcId
  /** `{sobrinho}`, `{primo}` and `{menino}` fit the player. */
  words: string | readonly string[]
  /** The last line is all on show, or was tapped away before. */
  onTyped?: () => void
  /** The player tapped the last line away. */
  onDone?: () => void
}

/**
 * What the NPCs of a map say (Lucas 2026-12-31: one base for every NPC): one speech box at a time, at the bottom of the
 * screen, which stays until the player taps it closed (#657).
 */
export class NpcSpeech {
  private box: DialogBox | undefined
  private now: { npc: NpcId; line: string } | undefined
  /** The last box shown, kept after it closes: the tap that closed it still reaches the map after the box. */
  private lastBox: DialogBox | undefined
  /** What waits for the open box to close, oldest first. */
  private readonly waiting: NpcWords[] = []

  constructor(private readonly parts: NpcSpeechParts) {
    const { scene } = parts
    const { RESIZE } = Phaser.Scale.Events
    scene.scale.on(RESIZE, this.place, this)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(RESIZE, this.place, this))
  }

  get isOpen(): boolean {
    return this.box !== undefined
  }

  /** Who is talking now, if anyone. */
  get speaking(): NpcId | undefined {
    return this.now?.npc
  }

  /** What the open box says, if any. */
  get saying(): string | undefined {
    return this.now?.line
  }

  /** Whether a tapped object belongs to the speech box (open, or the one the tap just closed). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.lastBox?.owns(gameObject) ?? false
  }

  /** An NPC speaks. While somebody else does their words are lost, and this returns undefined. */
  say({ npc, words, onTyped, onDone }: NpcWords): DialogBox | undefined {
    if (this.box) return undefined
    const { scene, play, body, bottom } = this.parts
    const lines = (typeof words === 'string' ? [words] : words).map((line) => npcLine(line, body()))
    const box = openNpcBox(scene, npc, play, bottom())
    this.box = box
    this.lastBox = box
    this.now = { npc, line: lines.join(' ') }
    let typed = onTyped
    const tellTyped = () => {
      typed?.()
      typed = undefined
    }
    box.whileSpeaking((speaking) => {
      if (!speaking && box.isOnLastPage) tellTyped()
    })
    box.say(lines, () => {
      // A double tap can finish the line and dismiss it within one frame.
      tellTyped()
      this.shut()
      onDone?.()
      this.sayWaiting()
    })
    return box
  }

  /** The same, but it waits for its turn while somebody speaks. */
  sayInTurn(words: NpcWords): void {
    this.waiting.push(words)
    this.sayWaiting()
  }

  /** Closes the box unheard, and forgets what waits. */
  hush(): void {
    this.waiting.length = 0
    this.shut()
  }

  private shut(): void {
    this.box?.container.destroy()
    this.box = undefined
    this.now = undefined
  }

  private sayWaiting(): void {
    if (this.box) return
    const next = this.waiting.shift()
    if (next) this.say(next)
  }

  private place(): void {
    const { scene, bottom } = this.parts
    this.box?.container.setX(Math.round(scene.scale.width / 2))
    this.box?.setBottom(bottom())
  }
}
