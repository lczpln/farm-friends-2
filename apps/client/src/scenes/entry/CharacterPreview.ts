import { turnedFacing, type CharacterLook, type Facing } from '@ff2/shared'
import Phaser from 'phaser'
import { CHARACTER_CYCLE } from '../../constants/character'
import { ENTRY_DEPTH, PREVIEW_DRAG, type LookPart } from '../../constants/entry'
import { Paperdoll } from '../../entities/Paperdoll'
import { prefersReducedMotion } from '../../ui/kit/feel'
import { LookSweep } from './character/LookSweep'
import { LookTurn, showOnly } from './character/LookTurn'

/** Between two picks the dolls keep their layer sheets, so a new colour loads one sheet and not the whole farmer. */
const KEEPS_SHEETS = true

/** How a new look comes on: a turn on the spot, or a new colour running down one part. */
type LookChange = 'turn' | LookPart

/**
 * The farmer standing on the character screen: the very drawing the player gets in the game, blown up by a whole
 * number (Lucas 2026-12-23). It turns (arrows, or a finger dragged across it). For a new body, hair or garment it
 * turns once on the spot, dressing while the back shows; a new colour runs down it (Lucas 2026-12-24: no hop). Two
 * dolls take turns: the one on show and, unseen, the one that puts the next look on.
 */
export class CharacterPreview {
  private shown: Paperdoll
  private next: Paperdoll
  private readonly lookTurn: LookTurn
  private readonly sweep: LookSweep
  /** How the look being put on will come on, until it does. */
  private coming: LookChange | undefined
  private dragFromX: number | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    look: CharacterLook,
    private facingNow: Facing,
    private readonly footX: number,
    private readonly footY: number,
    private readonly scale: number,
  ) {
    this.shown = this.addDoll(look)
    this.next = this.addDoll(look)
    showOnly(this.shown, this.next)
    this.lookTurn = new LookTurn(scene)
    this.sweep = new LookSweep(scene)
    this.listenForDrag()
  }

  get facing(): Facing {
    return this.facingNow
  }

  /** The farmer's picture on screen (scripted checks, and the turn controls' place). */
  bounds(): Phaser.Geom.Rectangle {
    return this.shown.sprite.getBounds()
  }

  /** Puts a look on, once it is loaded: `recoloured` is the part that only changes colour; without it, the farmer turns. */
  setLook(look: CharacterLook, recoloured?: LookPart): void {
    this.sweep.finish()
    this.lookTurn.change()
    const change = recoloured ?? 'turn'
    // two picks that come on together, in different places
    this.coming = this.coming === undefined || this.coming === change ? change : 'turn'
    const { next } = this
    next.setLook(look)
    const { ready } = next
    void ready.then(() => {
      if (next.ready === ready && next.sprite.active) this.reveal()
    })
  }

  turn(step: number): void {
    this.lookTurn.finish()
    this.facingNow = turnedFacing(this.facingNow, step)
    for (const doll of [this.shown, this.next]) doll.play(CHARACTER_CYCLE.idle, this.facingNow)
  }

  /** The doll in the new look takes the place of the one on show; the same look again changes nothing. */
  private reveal(): void {
    const change = this.coming ?? 'turn'
    this.coming = undefined
    const before = this.shown
    const after = this.next
    if (after.sprite.texture.key === before.sprite.texture.key) return
    this.shown = after
    this.next = before
    after.keepStepWith(before)
    if (prefersReducedMotion()) showOnly(after, before)
    else if (change === 'turn' || this.lookTurn.running) this.lookTurn.run(before, after, this.facingNow)
    else this.sweep.run(before, after, change)
  }

  private addDoll(look: CharacterLook): Paperdoll {
    const doll = new Paperdoll(this.scene, look, [CHARACTER_CYCLE.idle], KEEPS_SHEETS)
    doll.sprite.setPosition(this.footX, this.footY).setScale(this.scale).setDepth(ENTRY_DEPTH.characters)
    doll.play(CHARACTER_CYCLE.idle, this.facingNow)
    return doll
  }

  /** A finger dragged sideways across the farmer turns it, one facing per `stepPx`. */
  private listenForDrag(): void {
    // A fixed area over the farmer: the doll's own texture changes with every look.
    const { width, height } = PREVIEW_DRAG.area
    const area = this.scene.add
      .zone(this.footX, this.footY, width, height)
      .setOrigin(0.5, 1)
      .setInteractive({ useHandCursor: true })
    area.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => (this.dragFromX = pointer.x))
    const move = (pointer: Phaser.Input.Pointer) => {
      if (this.dragFromX === undefined || !pointer.isDown) return
      const steps = Math.trunc((this.dragFromX - pointer.x) / PREVIEW_DRAG.stepPx)
      if (steps === 0) return
      this.turn(steps)
      this.dragFromX -= steps * PREVIEW_DRAG.stepPx
    }
    const release = () => (this.dragFromX = undefined)
    this.scene.input.on(Phaser.Input.Events.POINTER_MOVE, move)
    this.scene.input.on(Phaser.Input.Events.POINTER_UP, release)
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scene.input.off(Phaser.Input.Events.POINTER_MOVE, move)
      this.scene.input.off(Phaser.Input.Events.POINTER_UP, release)
    })
  }
}
