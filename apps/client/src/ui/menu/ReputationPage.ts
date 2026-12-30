import Phaser from 'phaser'
import { reputationOf, type EpochMs, type PlayerDoc } from '@ff2/shared'
import { MENU_LAYER } from '../../constants/hud'
import { REPUTATION_PAGE } from '../../constants/reputation'
import { UI_DEPTH } from '../../constants/ui'
import { prefersReducedMotion } from '../kit/feel'
import { ReputationBar } from './ReputationBar'
import { ReputationCard } from './ReputationCard'
import { reputationDetails, sideOf, type ReputationSide, type SideDetails } from './reputationDetails'

const { bar: BAR, card: CARD, feel: FEEL } = REPUTATION_PAGE
const SIDES = ['bad', 'good'] as const

/**
 * What the Profile's reputation bar opens (#685): the same bar at the page's top and a card with a tab under each of
 * its halves. It opens on the player's side; a tap on a half of the bar or on its tab turns to that side.
 */
export class ReputationPage {
  private readonly bar: ReputationBar
  private readonly card: ReputationCard
  private readonly halves: Record<ReputationSide, Phaser.GameObjects.Zone>
  private details: Record<ReputationSide, SideDetails> | undefined
  private side: ReputationSide = 'good'
  /** The opening: how far under its place the bar still is, and how far in the card came (0 to 1). */
  private readonly motion = { barDrop: 0, card: 1 }
  /** A turn of the tabs: how far the new side's content still is, in shares of its way. */
  private readonly turn = { left: 0 }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly width: number,
    /** From the page's top to the paper's foot. */
    height: number,
    /** Lays the sheet out again as the page moves. */
    private readonly relayout: () => void,
    private readonly onTurn: () => void,
  ) {
    this.bar = new ReputationBar(scene, true)
    this.card = new ReputationCard(scene, width, height - BAR.height)
    const half = (side: ReputationSide) =>
      scene.add
        .zone(0, 0, width / 2, BAR.height + CARD.tab)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + MENU_LAYER.content)
        .setInteractive()
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.turnTo(side))
    this.halves = { bad: half('bad'), good: half('good') }
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.tweens.killTweensOf(this.motion)
      scene.tweens.killTweensOf(this.turn)
    })
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return SIDES.some((side) => this.halves[side] === gameObject)
  }

  /** Reads the score again; the list stays where it was scrolled to. */
  show(doc: PlayerDoc, now: EpochMs, keepScroll = true): void {
    this.bar.show(reputationOf(doc, now))
    this.details = reputationDetails(doc, now)
    this.card.show(this.side, this.details[this.side], keepScroll)
  }

  /** Opens on the player's side: the bar comes up from `barDrop` px lower, where the Profile has it, then the card. */
  open(doc: PlayerDoc, now: EpochMs, barDrop: number): void {
    const { motion, scene } = this
    this.side = sideOf(reputationOf(doc, now))
    this.show(doc, now, false)
    scene.tweens.killTweensOf([motion, this.turn])
    this.card.slide(0, 1)
    if (prefersReducedMotion()) return
    Object.assign(motion, { barDrop, card: 0 })
    const onUpdate = () => this.relayout()
    scene.tweens.add({ targets: motion, barDrop: 0, duration: FEEL.barMs, ease: 'Quad.easeOut', onUpdate })
    const [delay, duration] = [FEEL.cardDelayMs, FEEL.cardMs]
    scene.tweens.add({ targets: motion, card: 1, delay, duration, ease: 'Back.easeOut', onUpdate })
  }

  setVisible(visible: boolean): void {
    this.bar.setVisible(visible)
    this.card.setVisible(visible)
    for (const side of SIDES) this.halves[side].setVisible(visible)
  }

  layout(left: number, top: number, alpha: number): void {
    const { motion } = this
    this.bar.layout(left, Math.round(top + motion.barDrop), this.width, alpha)
    const cardTop = Math.round(top + BAR.height + (1 - motion.card) * FEEL.cardRise)
    this.card.place(left, cardTop, alpha * Math.min(1, motion.card))
    SIDES.forEach((side, i) => this.halves[side].setPosition(left + (i * this.width) / 2, top))
  }

  /** The other side's content comes in from where its tab is. */
  private turnTo(side: ReputationSide): void {
    if (side === this.side || !this.details) return
    this.side = side
    this.onTurn()
    this.card.show(side, this.details[side])
    const { turn, scene } = this
    scene.tweens.killTweensOf(turn)
    if (prefersReducedMotion()) return
    const from = side === 'bad' ? -FEEL.turnPx : FEEL.turnPx
    const place = () => this.card.slide(from * turn.left, 1 - turn.left * (1 - FEEL.turnAlpha))
    turn.left = 1
    place()
    scene.tweens.add({ targets: turn, left: 0, duration: FEEL.turnMs, ease: 'Quad.easeOut', onUpdate: place })
  }
}
