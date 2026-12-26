import {
  DANILO_LINES,
  DANILO_LOOK,
  DANILO_NAME,
  FARM_MSG,
  type DaniloSaidMessage,
  type ForgeOrder,
  type NpcView,
  type Payout,
  type StallSale,
  type TheftNote,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { DANILO_EMPTY_BOX, DANILO_VOICE } from '../constants/danilo'
import { DEPTH } from '../constants/depth'
import { FORGE_TEXT } from '../constants/forge'
import { headAboveFootOfLook, NPC_TAG } from '../constants/village'
import { toolTierIcon } from '../constants/wilds'
import { RECEIPT_PREVIEW } from '../debug/debugFlags'
import { receiptPreview } from '../debug/receiptPreview'
import { onRoomMessage } from '../net/onRoomMessage'
import type { NameNeighbour, NameSurroundings } from '../names/PlayerNames'
import { RemoteFigure } from '../net/RemoteFarmers'
import type { DialogBox } from '../ui/DialogBox'
import { formatReis } from '../ui/formatReis'
import { PaperTag } from '../ui/PaperTag'
import { openSpeechBox } from '../ui/speechBox'
import { emptyBoxIntoSack } from './BoxToSack'
import { DaniloLantern, type CarryLights } from './DaniloLantern'
import { payoutNote, stallSalesNote } from './slips'
import { theftLosses } from './theftRules'
import { PinnedNote } from './PinnedNote'

/** Where coins fly from on the screen. */
type ScreenPoint = { x: number; y: number }

interface DaniloParts {
  boxBottom: () => number
  /** Plays a sound by id, shifted by semitones. */
  play: (id: string, semitones?: number) => void
  /** The player's coins arrive: they fly from `from` (the box when left out) into the réis pill, `afterMs` from now. */
  pay: (reis: number, from?: ScreenPoint, afterMs?: number) => void
  /** The owner's doc's last payout (null for a visitor, who gets no note). */
  payout: () => Payout | null
  /** Tells the server the note was read. */
  readNote: () => void
  /** His lines on who took what from the plots while the owner was away (#191); none for a visitor. */
  theftLines: () => readonly TheftNote[]
  /** Tells the server the thefts note was read. */
  readThefts: () => void
  /** Tools he brought from Dona Cida's forge on a night order (#171); none for a visitor. */
  forgeDeliveries: () => readonly ForgeOrder[]
  /** Tells the server the forge note was read. */
  readForge: () => void
  /** What the owner's stall sold while they were away, and the réis waiting there (#765); none for a visitor. */
  stallSales: () => { sales: readonly StallSale[]; waiting: number }
  /** Tells the server the note of those sales was read. */
  readStallSales: () => void
  /** The shipping box's picture on the map (it squashes as he empties it). */
  box: Phaser.GameObjects.Image | undefined
  /** A world point on the screen. */
  toScreen: (world: ScreenPoint) => ScreenPoint
  /** A puff of dust on the ground at a world point. */
  dust: (at: ScreenPoint) => void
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
const HEAD_ABOVE_FOOT = headAboveFootOfLook(DANILO_LOOK)

/**
 * Danilo on the farm (Lucas 2026-12-11): the room walks him in at the gate at midnight, to the shipping box and out
 * again; the scene draws him, types what he says in the speech box in his voice, and lets the coins fly when the box
 * is paid while he stands there. Each line stays until the player taps it closed (#657). A player who was away finds
 * his note on entering; closing it pays the coins.
 */
export class DaniloOnFarm implements NameNeighbour {
  private figure: Figure | undefined
  private box: DialogBox | undefined
  /** The last box shown, kept after it closes: the tap that closed it still reaches the farm after the box. */
  private lastBox: DialogBox | undefined
  /** What he said while an earlier line was still open, oldest first. */
  private readonly unsaidLines: string[] = []
  private readonly note: PinnedNote
  /** The coins of a payment whose line has not come yet. */
  private unsaidPay: Phaser.Time.TimerEvent | undefined
  /** Notes wait for the farm to be on screen (the loading is over). */
  private notesAllowed = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    private readonly parts: DaniloParts,
  ) {
    this.note = new PinnedNote(scene)
    onRoomMessage<DaniloSaidMessage>(room, FARM_MSG.danilo, (said) => this.onSaid(said))
  }

  /** The farm is on screen: a waiting note may open now. */
  allowNotes(previewBalance?: (reis: number) => void): void {
    this.notesAllowed = true
    if (import.meta.env.DEV && RECEIPT_PREVIEW !== null) {
      const preview = receiptPreview(RECEIPT_PREVIEW === 'curto')
      this.showPayout(preview, () => previewBalance?.(preview.reis))
    }
  }

  /** Whether he is on the farm now (the room says). */
  get isHere(): boolean {
    return this.view()?.outside ?? false
  }

  get noteOpen(): boolean {
    return this.note.isOpen
  }

  /** Whether his speech box or his note is on the screen (other talk waits). */
  get speaking(): boolean {
    return this.box !== undefined || this.note.isOpen
  }

  /** Whether a tapped object belongs to his speech box or his note. */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (this.lastBox?.owns(gameObject) ?? false) || this.note.owns(gameObject)
  }

  /**
   * The box was paid (the server's answer). With him at the box his line follows at once and the coins fly from him
   * once the box is emptied (a lost line pays anyway); otherwise the player was away, and his note pays them when read.
   */
  paid(reis: number): void {
    if (!this.isHere) return
    this.unsaidPay?.remove()
    this.unsaidPay = this.scene.time.delayedCall(DANILO_EMPTY_BOX.saidWaitMs, () => this.parts.pay(reis))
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

  /** The players' names keep off his face and his paper tag. */
  appendToNames(around: NameSurroundings): void {
    if (!this.figure) return
    const { body, tag } = this.figure
    const { x, y } = body.foot
    const moving = this.view()?.moving ?? false
    around.bodies.push({ id: DANILO_NAME, x, y, head: body.head, moving, named: 'overhead' })
    if (tag.box) around.boxes.push(tag.box)
  }

  private updateFigure(now: number): void {
    const view = this.view()
    if (!view?.outside) {
      this.removeFigure()
      return
    }
    if (!this.figure) {
      const body = new RemoteFigure(this.scene, view, now)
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

  /** Receipts come first, once Danilo has left the farm and his lines are read. Only the owner has a payout. */
  private openWaitingNote(): void {
    if (!this.notesAllowed || this.speaking || this.isHere) return
    const payout = this.parts.payout()
    if (!payout || payout.seen) {
      this.openTheftsNote()
      return
    }
    this.showPayout(payout, () => this.parts.readNote())
  }

  private showPayout(payout: Payout, read: () => void): void {
    this.parts.play(SOUND.letter, 0)
    this.note.show(payoutNote(payout), (coinAt) => {
      // Pay first: the coins set how the réis roll, then the read note lets the HUD count them in.
      if (!payout.paidInPerson) this.parts.pay(payout.reis, coinAt)
      read()
    })
  }

  /** Who took what while the owner was away (#191): after the payout's note, on the same paper. */
  private openTheftsNote(): void {
    const lines = theftLosses(this.parts.theftLines())
    if (lines.length === 0) {
      this.openForgeNote()
      return
    }
    this.note.show({ lines }, () => this.parts.readThefts())
  }

  /** "Encomenda da Dona Cida:" and the tools he brought (#171): after the thefts, on the same paper. */
  private openForgeNote(): void {
    const delivered = this.parts.forgeDeliveries()
    if (delivered.length === 0) {
      this.openStallNote()
      return
    }
    const tools = delivered.map((order) => ({
      icon: toolTierIcon(order.tool, order.tier),
      name: FORGE_TEXT.toolAt(order.tool, order.tier),
    }))
    this.note.show({ heading: FORGE_TEXT.noteHeading, tools }, () => this.parts.readForge())
  }

  /** Who bought what at the stall (#765), the last of the papers. No réis fly: they wait at the stall. */
  private openStallNote(): void {
    const { sales, waiting } = this.parts.stallSales()
    if (sales.length === 0) return
    this.parts.play(SOUND.letter, 0)
    this.note.show(stallSalesNote(sales, waiting), () => this.parts.readStallSales())
  }

  private onSaid(said: DaniloSaidMessage): void {
    if (!this.scene.scene.isActive()) return
    const line = lineOf(said)
    if (said.line === 'paid') this.emptyBox(said.reis)
    this.unsaidLines.push(line)
    if (!this.box) this.sayNextLine()
  }

  private sayNextLine(): void {
    const line = this.unsaidLines.shift()
    if (line === undefined) return
    const box = openSpeechBox(this.scene, DANILO_NAME, DANILO_VOICE, this.parts.play, this.parts.boxBottom(), true)
    box.showSpeaker('danilo')
    this.box = box
    this.lastBox = box
    box.say([line], () => {
      box.container.destroy()
      this.box = undefined
      this.sayNextLine()
    })
  }

  /** The box squashes and what he took flies from it to him, one kind after another. */
  /** He empties the box into his sack, then the coins leave him for the réis pill. */
  private emptyBox(reis: number): void {
    this.unsaidPay?.remove()
    this.unsaidPay = undefined
    const payout = this.parts.payout()
    const box = this.parts.box
    if (!box || !this.figure) {
      if (payout) this.parts.pay(reis)
      return
    }
    const { body, tag } = this.figure
    const items = (payout?.items ?? []).map((stack) => stack.itemId)
    const doneMs = emptyBoxIntoSack(
      this.scene,
      { box, body: body.sprite, foot: body.foot, tag, dust: this.parts.dust },
      items,
    )
    // Visitors see him reach for the box but the coins belong to the owner.
    if (!payout) return
    const foot = body.foot
    this.parts.pay(reis, this.parts.toScreen({ x: foot.x, y: foot.y - DANILO_EMPTY_BOX.shoulderAboveFoot }), doneMs)
  }

  private view(): NpcView | undefined {
    return (this.room.state as { danilo?: NpcView }).danilo
  }
}

/** What he says, by the room's message. */
function lineOf(said: DaniloSaidMessage): string {
  switch (said.line) {
    case 'greet':
      return DANILO_LINES.greet[said.index % DANILO_LINES.greet.length]!
    case 'paid':
      return DANILO_LINES.paid.replace('{reis}', formatReis(said.reis))
    case 'empty':
      return DANILO_LINES.empty
    case 'letters':
      return DANILO_LINES.letters
  }
}
