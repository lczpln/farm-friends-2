import { isVillageNpcId, VILLAGE_NPCS, type NpcView, type Vec2, type VillageNpcId } from '@ff2/shared'
import type Phaser from 'phaser'
import type { Room } from '@colyseus/sdk'
import { DEPTH } from '../constants/depth'
import { HAT_ITEM, NPC_HAT_CROWN, NPC_HEAD_ABOVE_FOOT, NPC_TAG } from '../constants/village'
import { RemoteFigure } from '../net/RemoteFarmers'
import { PaperTag } from '../ui/PaperTag'

/** What the scene tells the figures each frame, for their name tags. */
export interface NpcTagContext {
  /** Where the farmer stands (tiles). */
  player: Vec2
  /** The NPC talking now, if any: their tag shows wherever the farmer is. */
  talking: VillageNpcId | undefined
  /** Open bubbles hide every tag (the tap outline marks the NPC; letters peeked between bubbles). */
  bubblesOpen: boolean
  /** World y above which a tag would sit under the HUD. */
  hudBottomWorldY: number
}

interface Villager {
  figure: RemoteFigure
  tag: PaperTag
  headAboveFoot: number
}

const headAboveFootOf = (id: VillageNpcId): number => {
  const look = VILLAGE_NPCS[id].look
  const hat = look.wearing.some((worn) => worn.item === HAT_ITEM) ? NPC_HAT_CROWN : 0
  return NPC_HEAD_ABOVE_FOOT[look.body] + hat
}

/**
 * The village's people as the room has them (stage 4): drawn like other players, only while they are out of doors,
 * with a small paper name tag shown near the farmer. The room moves them; the client only draws and taps them.
 */
export class VillageNpcFigures {
  private readonly villagers = new Map<VillageNpcId, Villager>()
  private readonly bySprite = new Map<Phaser.GameObjects.GameObject, VillageNpcId>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
  ) {}

  update(deltaMs: number, context: NpcTagContext, now = performance.now()): void {
    this.views().forEach((view, id) => {
      if (!isVillageNpcId(id)) return
      let villager = this.villagers.get(id)
      if (!view.outside) {
        if (villager) this.remove(id, villager)
        return
      }
      if (!villager) villager = this.add(id, view, now)
      else villager.figure.take(view, now)
      villager.figure.draw(now, view.moving)
      this.placeTag(id, villager, view, deltaMs, context)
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
    return this.villagers.get(id)?.figure
  }

  /** Where the NPCs stand (world px): grass bends under them too. */
  feet(): { x: number; y: number }[] {
    return [...this.villagers.values()].map((villager) => villager.figure.foot)
  }

  /** Who is drawn and where the room has them (scripted checks). */
  drawn(): { name: string; u: number; v: number }[] {
    return [...this.villagers.keys()].map((id) => {
      const view = this.views().get(id)!
      return { name: view.name, u: view.x, v: view.y }
    })
  }

  private add(id: VillageNpcId, view: NpcView, now: number): Villager {
    const figure = new RemoteFigure(this.scene, view, now)
    figure.hideName()
    // Tappable once dressed (a hit area taken from the empty texture before that would be a dot). The whole frame,
    // not pixel-perfect: the baked look is a GPU texture, whose pixels the input cannot read.
    void figure.ready.then(() => {
      if (figure.sprite.active) figure.sprite.setInteractive()
    })
    const tag = new PaperTag(this.scene, view.name, DEPTH.names, NPC_TAG.padX, NPC_TAG.padY)
    const villager = { figure, tag, headAboveFoot: headAboveFootOf(id) }
    this.villagers.set(id, villager)
    this.bySprite.set(figure.sprite, id)
    return villager
  }

  private placeTag(id: VillageNpcId, villager: Villager, view: NpcView, deltaMs: number, context: NpcTagContext): void {
    const foot = villager.figure.foot
    villager.tag.placeFoot(foot.x, foot.y - villager.headAboveFoot - NPC_TAG.gapOverHead)
    const near = Math.hypot(view.x - context.player.x, view.y - context.player.y) <= NPC_TAG.showWithinTiles
    const wanted =
      (near || context.talking === id) && !context.bubblesOpen && villager.tag.top >= context.hudBottomWorldY
    villager.tag.fadeTowards(wanted ? 1 : 0, (NPC_TAG.fadePerSecond * deltaMs) / 1000)
  }

  private views(): Map<string, NpcView> {
    return (this.room.state as { npcs?: Map<string, NpcView> }).npcs ?? new Map()
  }

  private remove(id: VillageNpcId, villager: Villager): void {
    this.bySprite.delete(villager.figure.sprite)
    villager.figure.destroy()
    villager.tag.destroy()
    this.villagers.delete(id)
  }
}
