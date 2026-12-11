import {
  DANILO_LINES,
  DANILO_LOOK,
  DANILO_NAME,
  FARM_MSG,
  type DaniloSaidMessage,
  type NpcView,
  type Payout,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { DANILO_EMPTY_BOX, DANILO_VOICE } from '../constants/danilo'
import { PIECE_SQUASH } from '../constants/effects'
import { DEPTH } from '../constants/depth'
import { NPC_HAT_CROWN, NPC_HEAD_ABOVE_FOOT, NPC_TAG } from '../constants/village'
import { RemoteFigure } from '../net/RemoteFarmers'
import type { DialogBox } from '../ui/DialogBox'
import { formatReis } from '../ui/formatReis'
import { FlyingIcons } from '../ui/kit/FlyingIcons'
import { squashFeel } from '../ui/kit/feel'
import { PaperTag } from '../ui/PaperTag'
import { openSpeechBox } from '../ui/speechBox'
import { DaniloLantern, type CarryLights } from './DaniloLantern'
import { DaniloNote } from './DaniloNote'

/** Where coins fly from on the screen. */
type ScreenPoint = { x: number; y: number }

interface DaniloParts {
  /** Plays a sound by id, shifted by semitones. */
  play: (id: string, semitones?: number) => void
  /** The player's coins arrive: they fly from `from` (the box when left out) into the réis pill. */
  pay: (reis: number, from?: ScreenPoint) => void
  /** The owner's doc's last payout (null for a visitor, who gets no note). */
  payout: () => Payout | null
  /** Tells the server the note was read. */
  readNote: () => void
  /** The shipping box's picture on the map (it squashes as he empties it). */
  box: Phaser.GameObjects.Image | undefined
  /** A world point on the screen. */
  toScreen: (world: ScreenPoint) => ScreenPoint
  /** Lights that walk with him (his lantern); the returned call puts them out. */
  carryLights: CarryLights
}

/** His figure while he is on the farm: drawn like a villager, with his paper name tag over his hat. */
interface Figure {
  body: RemoteFigure
  tag: PaperTag
  lantern: DaniloLantern
}

/** The top of his head over his foot: a man's head and his cap's crown (art px). */
const HEAD_ABOVE_FOOT =
  NPC_HEAD_ABOVE_FOOT.homem + Math.max(0, ...DANILO_LOOK.wearing.map((worn) => NPC_HAT_CROWN[worn.item] ?? 0))

/**
 * Danilo on the farm (Lucas 2026-12-11): the room walks him in at the gate at midnight, to the shipping box and out
 * again; the scene draws him, types what he says in the speech box in his voice, and lets the coins fly when the box
 * is paid while he stands there. A player who was away finds his note on entering; closing it pays the coins.
 */
export class DaniloOnFarm {
  private figure: Figure | undefined
  private box: DialogBox | undefined
  private readonly note: DaniloNote
  private readonly flying: FlyingIcons
  /** Notes wait for the farm to be on screen (the loading is over). */
  private notesAllowed = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    private readonly parts: DaniloParts,
  ) {
    this.note = new DaniloNote(scene)
    this.flying = new FlyingIcons(scene)
    room.onMessage(FARM_MSG.danilo, (said: DaniloSaidMessage) => this.onSaid(said))
  }

  /** The farm is on screen: a waiting note may open now. */
  allowNotes(): void {
    this.notesAllowed = true
  }

  /** Whether he is on the farm now (the room says). */
  get isHere(): boolean {
    return this.view()?.outside ?? false
  }

  get noteOpen(): boolean {
    return this.note.isOpen
  }

  /** Whether a tapped object belongs to his speech box or his note. */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (this.box?.owns(gameObject) ?? false) || this.note.owns(gameObject)
  }

  /**
   * The box was paid (the server's answer). With him at the box the coins fly from it now; otherwise the player was
   * away, and his note pays them when it is read.
   */
  paid(reis: number): void {
    if (this.isHere) this.parts.pay(reis)
  }

  update(now = performance.now()): void {
    this.updateFigure(now)
    this.openWaitingNote()
  }

  /** Where he stands (world px), while on the farm: grass bends under him. */
  foot(): ScreenPoint | undefined {
    return this.figure?.body.foot
  }

  destroy(): void {
    this.removeFigure()
    this.box?.container.destroy()
  }

  private updateFigure(now: number): void {
    const view = this.view()
    if (!view?.outside) {
      this.removeFigure()
      return
    }
    if (!this.figure) {
      const body = new RemoteFigure(this.scene, view, now)
      body.hideName()
      const tag = new PaperTag(this.scene, DANILO_NAME, DEPTH.names, NPC_TAG.padX, NPC_TAG.padY)
      tag.setAlpha(1)
      this.figure = { body, tag, lantern: new DaniloLantern(this.scene, body, this.parts.carryLights) }
    } else this.figure.body.take(view, now)
    const { body, tag } = this.figure
    body.draw(now, view.moving)
    this.figure.lantern.follow()
    tag.placeFoot(body.foot.x, body.foot.y - HEAD_ABOVE_FOOT - NPC_TAG.gapOverHead)
  }

  private removeFigure(): void {
    if (!this.figure) return
    this.figure.body.destroy()
    this.figure.tag.destroy()
    this.figure.lantern.destroy()
    this.figure = undefined
  }

  /** An unread note opens once the farm is shown, unless he is here to say it himself. */
  private openWaitingNote(): void {
    if (!this.notesAllowed || this.note.isOpen || this.isHere) return
    const payout = this.parts.payout()
    if (!payout || payout.seen) return
    this.note.show(payout, (coinAt) => {
      // Pay first: the coins set how the réis roll, then the read note lets the HUD count them in.
      this.parts.pay(payout.reis, coinAt)
      this.parts.readNote()
    })
  }

  private onSaid(said: DaniloSaidMessage): void {
    if (!this.scene.scene.isActive()) return
    const line =
      said.line === 'greet'
        ? DANILO_LINES.greet[said.index % DANILO_LINES.greet.length]!
        : said.line === 'paid'
          ? DANILO_LINES.paid.replace('{reis}', formatReis(said.reis))
          : DANILO_LINES.empty
    if (said.line === 'paid') this.emptyBox()
    // A new line replaces the one still open: he moves on whether it was read or not.
    this.box?.container.destroy()
    const box = openSpeechBox(this.scene, DANILO_NAME, DANILO_VOICE, this.parts.play)
    this.box = box
    box.say([line], () => {
      box.container.destroy()
      if (this.box === box) this.box = undefined
    })
  }

  /** The box squashes and what he took flies from it to him, one kind after another. */
  private emptyBox(): void {
    const box = this.parts.box
    const items = this.parts.payout()?.items ?? []
    if (!box) return
    const kinds = [...new Set(items.map((stack) => stack.itemId))].slice(0, DANILO_EMPTY_BOX.maxIcons)
    const toDanilo = () => {
      const foot = this.figure?.body.foot ?? box
      return this.parts.toScreen({ x: foot.x, y: foot.y - DANILO_EMPTY_BOX.toAboveFoot })
    }
    if (kinds.length === 0) squashFeel(this.scene, box, PIECE_SQUASH)
    kinds.forEach((itemId, i) => {
      this.scene.time.delayedCall(i * DANILO_EMPTY_BOX.everyMs, () => {
        squashFeel(this.scene, box, PIECE_SQUASH)
        this.flying.fly(itemId, this.parts.toScreen(box), toDanilo, 1, undefined, DANILO_EMPTY_BOX.flight)
      })
    })
  }

  private view(): NpcView | undefined {
    return (this.room.state as { danilo?: NpcView }).danilo
  }
}
