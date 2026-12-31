import type { VillageNpcId } from '@ff2/shared'
import type Phaser from 'phaser'
import { FORGE_FEEL } from '../constants/forge'
import type { ScreenPoint, ScreenSpace } from '../farm/ScreenSpace'
import type { WorldWalker } from '../world/WorldWalker'
import type { VillageNpcFigures } from './VillageNpcFigures'

export interface VillageViewParts {
  scene: Phaser.Scene
  walker: WorldWalker
  npcs: VillageNpcFigures
  space: ScreenSpace
}

/** Where the villagers and their boards show on the screen, and the view that glides to them for a trade. */
export class VillageView {
  constructor(private readonly parts: VillageViewParts) {}

  /** An NPC's head on the screen (for flying trade icons and coins). */
  headOf(npc: VillageNpcId): ScreenPoint | undefined {
    const top = this.parts.npcs.figureOf(npc)?.sprite.getTopCenter()
    return top && this.parts.space.toScreen(top)
  }

  /** A board's middle on the screen, where an order's coins and bars go. */
  middleOf(board: Phaser.GameObjects.Image | undefined): ScreenPoint | undefined {
    return board && this.parts.space.toScreen(board.getCenter())
  }

  /** Glides the view so an NPC's head stands `fromTop` of the way down the screen (above a trade's papers). */
  frameNpc(npc: VillageNpcId, fromTop: number): void {
    const head = this.parts.npcs.figureOf(npc)?.sprite.getTopCenter()
    if (head) this.frame(head, fromTop)
  }

  /** The same with a board's top, where Dona Cida's head stands when she forges. */
  frameBoard(board: Phaser.GameObjects.Image | undefined): void {
    if (board) this.frame(board.getTopCenter(), FORGE_FEEL.cidaFromTop)
  }

  /** Back to the farmer. */
  readonly unframe = (): void => this.parts.walker.recentre()

  private frame(top: { x: number; y: number }, fromTop: number): void {
    const { height, zoom } = this.parts.scene.cameras.main
    this.parts.walker.lookAt(top.x, top.y + (0.5 - fromTop) * (height / zoom))
  }
}
