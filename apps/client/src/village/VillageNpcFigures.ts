import { isVillageNpcId, type NpcView, type VillageNpcId } from '@ff2/shared'
import type Phaser from 'phaser'
import type { Room } from '@colyseus/sdk'
import { NPC_CHIP_COLOUR } from '../constants/village'
import { RemoteFigure } from '../net/RemoteFarmers'

/**
 * The village's people as the room has them (stage 4): drawn like other players, with a brown name chip, and only
 * while they are out of doors. The room moves them; the client only draws and taps them.
 */
export class VillageNpcFigures {
  private readonly figures = new Map<VillageNpcId, RemoteFigure>()
  private readonly bySprite = new Map<Phaser.GameObjects.GameObject, VillageNpcId>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
  ) {}

  update(now = performance.now()): void {
    this.views().forEach((view, id) => {
      if (!isVillageNpcId(id)) return
      let figure = this.figures.get(id)
      if (!view.outside) {
        if (figure) this.remove(id, figure)
        return
      }
      if (!figure) {
        const made = new RemoteFigure(this.scene, view, now, NPC_CHIP_COLOUR)
        figure = made
        // Tappable once dressed (a hit area taken from the empty texture before that would be a dot). The whole frame,
        // not pixel-perfect: the baked look is a GPU texture, whose pixels the input cannot read.
        void made.ready.then(() => {
          if (made.sprite.active) made.sprite.setInteractive()
        })
        this.figures.set(id, figure)
        this.bySprite.set(figure.sprite, id)
      } else figure.take(view, now)
      figure.draw(now, view.moving)
    })
  }

  /** The NPC drawn by one of these tapped objects. */
  npcAmong(over: readonly Phaser.GameObjects.GameObject[]): VillageNpcId | undefined {
    for (const gameObject of over) {
      const id = this.bySprite.get(gameObject)
      if (id) return id
    }
    return undefined
  }

  /** Whether an NPC is out of doors now (the room says). */
  isOutside(id: VillageNpcId): boolean {
    return this.views().get(id)?.outside ?? false
  }

  /** Where an NPC stands as the room has them (tiles), if out. */
  positionOf(id: VillageNpcId): { x: number; y: number } | undefined {
    const view = this.views().get(id)
    return view?.outside ? { x: view.x, y: view.y } : undefined
  }

  figureOf(id: VillageNpcId): RemoteFigure | undefined {
    return this.figures.get(id)
  }

  /** Where the NPCs stand (world px): grass bends under them too. */
  feet(): { x: number; y: number }[] {
    return [...this.figures.values()].map((figure) => figure.foot)
  }

  /** Who is drawn and where the room has them (scripted checks). */
  drawn(): { name: string; u: number; v: number }[] {
    return [...this.figures.keys()].map((id) => {
      const view = this.views().get(id)!
      return { name: view.name, u: view.x, v: view.y }
    })
  }

  private views(): Map<string, NpcView> {
    return (this.room.state as { npcs?: Map<string, NpcView> }).npcs ?? new Map()
  }

  private remove(id: VillageNpcId, figure: RemoteFigure): void {
    this.bySprite.delete(figure.sprite)
    figure.destroy()
    this.figures.delete(id)
  }
}
