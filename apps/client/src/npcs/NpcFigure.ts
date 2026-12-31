import { npcLookJson, NPCS, type Facing, type NpcId, type NpcStance, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { CharacterCycle } from '../constants/character'
import { DEPTH } from '../constants/depth'
import { headAboveFootOf, NPC_TAG } from '../constants/village'
import { waitForDressed } from '../entities/waitForDressed'
import type { NameNeighbour, NameSurroundings } from '../names/PlayerNames'
import { RemoteFigure } from '../net/RemoteFarmers'
import { PaperTag } from '../ui/PaperTag'

export interface NpcFigureOptions {
  /** What they hold or carry besides their clothes. */
  holding?: readonly string[]
  /** What they are at from the start, until told otherwise. */
  pose?: CharacterCycle
  /** What they are seen doing besides standing and walking. */
  cycles?: readonly CharacterCycle[]
  /** They carry their paper name tag. */
  isNamed?: boolean
  /** A tap on them is for them. */
  takesTaps?: boolean
  now?: number
}

/**
 * How every NPC is drawn on every map (Lucas 2026-12-31): dressed as `NPCS` says, their name on paper over the head, and
 * the players' names kept off both. A room's NPCs are drawn by `follow`; one this screen moves by itself, by `put`.
 */
export class NpcFigure implements NameNeighbour {
  readonly drawn: RemoteFigure
  readonly tag: PaperTag | undefined
  private isMoving = false

  constructor(
    scene: Phaser.Scene,
    readonly id: NpcId,
    at: Readonly<Vec2> & { facing: string },
    { holding = [], pose, cycles, isNamed, takesTaps, now = performance.now() }: NpcFigureOptions = {},
  ) {
    const { name } = NPCS[id]
    const { x, y, facing } = at
    const view = { name, look: npcLookJson(id, ...holding), x, y, facing: facing as Facing }
    this.drawn = new RemoteFigure(scene, view, now, pose, cycles)
    if (isNamed) this.tag = new PaperTag(scene, name, DEPTH.names, NPC_TAG.padX, NPC_TAG.padY)
    if (takesTaps) this.takeTaps()
  }

  /**
   * Tappable once dressed (a hit area taken from the empty texture before that would be a dot). The whole frame, not
   * pixel-perfect: the baked look is a GPU texture, whose pixels the input cannot read.
   */
  private takeTaps(): void {
    const { sprite, ready } = this.drawn
    void ready.then(
      () => sprite.active && sprite.setInteractive(),
      () => undefined,
    )
  }

  /** Draws them where the room has them, smoothly. */
  follow(stance: Readonly<NpcStance>, now: number, gesture?: CharacterCycle): void {
    this.drawn.take({ ...this.drawn.view, ...placeOf(stance) }, now)
    this.draw(stance, now, gesture)
  }

  /** Draws them right where this screen has them. */
  put(stance: Readonly<NpcStance>, now = performance.now()): void {
    this.drawn.put({ ...this.drawn.view, ...placeOf(stance) }, now)
    this.draw(stance, now)
  }

  private draw({ moving }: Readonly<NpcStance>, now: number, gesture?: CharacterCycle): void {
    this.isMoving = moving
    this.drawn.draw(now, moving, gesture)
    const { x, y } = this.foot
    this.tag?.placeFoot(x, y - headAboveFootOf(this.id) - NPC_TAG.gapOverHead)
  }

  /** Something else in their hands. */
  hold(...items: readonly string[]): void {
    this.drawn.dress(npcLookJson(this.id, ...items))
  }

  /** Keeps the map covered until they are dressed. */
  waitForLook(loading: { offline(): void; retrying(): void }): Promise<void> {
    return waitForDressed(this.drawn, loading)
  }

  get sprite(): Phaser.GameObjects.Sprite {
    return this.drawn.sprite
  }

  get foot(): Readonly<Vec2> {
    return this.drawn.foot
  }

  /** The players' names keep off their face and their paper tag. */
  appendToNames(around: NameSurroundings): void {
    const { drawn, tag, id } = this
    if (drawn.gone || !drawn.isDressed) return
    const { x, y } = drawn.foot
    around.bodies.push({ id, x, y, head: drawn.head, moving: this.isMoving, named: tag ? 'overhead' : 'never' })
    if (tag?.box) around.boxes.push(tag.box)
  }

  destroy(): void {
    this.drawn.destroy()
    this.tag?.destroy()
  }
}

const placeOf = ({ x, y, facing }: Readonly<NpcStance>) => ({ x, y, facing: facing as Facing })
