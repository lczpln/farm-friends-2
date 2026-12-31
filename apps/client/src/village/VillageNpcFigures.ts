import {
  isVillageNpcId,
  NpcBody,
  VILLAGE_DAYS,
  type CollisionGrid,
  type NpcId,
  type NpcView,
  type Vec2,
  type VillageNpcId,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { Room } from '@colyseus/sdk'
import { ANA_SHOP } from '../constants/anaShop'
import { CARPENTRY_FEEL } from '../constants/carpentry'
import { NPC_TAG } from '../constants/village'
import type { NameNeighbour, NameSurroundings } from '../names/PlayerNames'
import { NpcFigure } from '../npcs/NpcFigure'
import type { RemoteFigure } from '../net/RemoteFarmers'
import { VillageCatFigure } from './VillageCatFigure'
import { CHARACTER_CYCLE } from '../constants/character'
import { AnaPolish } from './AnaPolish'

/** What the scene tells the figures each frame, for their name tags. */
export interface NpcTagContext {
  /** Where the farmer stands (tiles). */
  player: Vec2
  /** The NPC talking now, if any: their tag shows wherever the farmer is. */
  talking: NpcId | undefined
  /** Open bubbles hide every tag (the tap outline marks the NPC; letters peeked between bubbles). */
  bubblesOpen: boolean
  /** World y above which a tag would sit under the HUD. */
  hudBottomWorldY: number
}

/** An NPC walking away from this player's village on their own, then gone. */
interface Leaving {
  body: NpcBody
  fadeMs: number
  onGone: () => void
  fading: boolean
}

/**
 * The village's people as the room has them (stage 4): drawn like other players, only while they are out of doors,
 * with a small paper name tag shown near the farmer. The room moves them; the client only draws and taps them.
 */
export class VillageNpcFigures implements NameNeighbour {
  private polish?: AnaPolish
  private readonly cat: VillageCatFigure
  private readonly villagers = new Map<VillageNpcId, NpcFigure>()
  private readonly bySprite = new Map<Phaser.GameObjects.GameObject, VillageNpcId>()
  /** NPCs this player sees leave now (Tio Cedinho off to their farm, #273): walked here, then drawn no more. */
  private readonly leaving = new Map<VillageNpcId, Leaving>()
  /** NPCs who were elsewhere during this visit: coming back, they fade in instead of popping up before the player. */
  private readonly missed = new Set<VillageNpcId>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    private readonly grid: CollisionGrid,
    private readonly anaPost: Vec2 | undefined,
    play: (id: string) => void,
    /** Whether an NPC is not in this player's village, though the room has them there for the others. */
    private readonly isElsewhere: (id: VillageNpcId) => boolean,
  ) {
    this.cat = new VillageCatFigure(scene, room, play)
  }

  update(deltaMs: number, context: NpcTagContext, now = performance.now()): void {
    this.cat.update(deltaMs, context.player)
    this.views().forEach((view, id) => {
      if (!isVillageNpcId(id)) return
      let figure = this.villagers.get(id)
      const leaving = this.leaving.get(id)
      if (leaving && figure) {
        this.walkAway(id, figure, leaving, deltaMs, now)
        return
      }
      const elsewhere = this.isElsewhere(id)
      if (elsewhere) this.missed.add(id)
      if (!view.outside || elsewhere) {
        if (figure) this.remove(id, figure)
        return
      }
      if (!figure) {
        figure = this.add(id, view, now)
        if (this.missed.delete(id)) this.fadeIn(figure.drawn)
      }
      const isSneezing = id === 'patricia' && this.cat.view?.sneezing
      figure.follow(view, now, isSneezing ? CHARACTER_CYCLE.sneeze : undefined)
      this.fadeTag(id, figure, view, deltaMs, context)
      if (id === 'ana' && this.polish?.update(view, context.talking === id || context.bubblesOpen, now)) {
        this.glint(figure.sprite, view)
      }
    })
  }

  /** Only the daytime sale makes Ana hop. Keep her feet and hit area tied to the room. */
  cheerAna(): void {
    const sprite = this.villagers.get('ana')?.sprite
    if (!sprite?.active || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    this.polish?.cheer(performance.now())
    const { hopScale, hopMs } = ANA_SHOP.medals
    const { scaleX, scaleY } = sprite
    this.scene.tweens.add({
      targets: sprite,
      scaleX: scaleX / hopScale,
      scaleY: scaleY * hopScale,
      duration: hopMs,
      yoyo: true,
      onComplete: () => {
        if (!sprite.active) return
        sprite.setScale(scaleX, scaleY)
        const view = this.views().get('ana')
        if (view) this.glint(sprite, view)
      },
    })
  }

  private glint(sprite: Phaser.GameObjects.Sprite, view: NpcView): void {
    const { chestX, aboveFoot, glintMs, light, gold } = ANA_SHOP.medals
    const dx = chestX[view.facing]
    if (
      dx === undefined ||
      view.moving ||
      !sprite.visible ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const sparkle = this.scene.add
      .graphics()
      .setPosition(Math.round(sprite.x + dx), Math.round(sprite.y - aboveFoot))
      .setDepth(sprite.depth + 1)
    sparkle.fillStyle(gold).fillRect(-2, -2, 4, 4).fillStyle(light).fillRect(-1, -5, 2, 10).fillRect(-4, -1, 8, 2)
    sparkle.setScale(0)
    this.scene.tweens.add({
      targets: sparkle,
      scale: 1,
      yoyo: true,
      duration: glintMs,
      onComplete: () => sparkle.destroy(),
    })
  }

  /**
   * Only for this player: the NPC walks along `path` (tiles) from where they stand and fades (the room still has them
   * at their post for everyone else, Lucas 2026-12-18). They stay away for as long as `isElsewhere` says. `onGone` runs
   * once they have faded.
   */
  sendAway(id: VillageNpcId, path: readonly Vec2[], tilesPerSecond: number, fadeMs: number, onGone: () => void): void {
    const view = this.views().get(id)
    if (!view || !this.positionOf(id) || !this.villagers.has(id)) return
    const { x, y, facing } = view
    const { postFacing } = VILLAGE_DAYS[id]
    const body = new NpcBody({ x, y, facing, moving: false }, this.grid, tilesPerSecond, postFacing)
    body.setOff(path)
    this.leaving.set(id, { body, fadeMs, onGone, fading: false })
  }

  /** One step of a leaving NPC: along their path, then a fade. */
  private walkAway(id: VillageNpcId, figure: NpcFigure, leaving: Leaving, deltaMs: number, now: number): void {
    const { body } = leaving
    figure.tag?.fadeTowards(0, 1)
    if (body.isOnTheWay) body.walk(deltaMs)
    figure.put(body.state, now)
    if (body.isOnTheWay || leaving.fading) return
    leaving.fading = true
    this.scene.tweens.add({
      targets: figure.sprite,
      alpha: 0,
      duration: leaving.fadeMs,
      onComplete: () => {
        this.remove(id, figure)
        this.leaving.delete(id)
        leaving.onGone()
      },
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

  /** Whether an NPC is up and about, in this player's village or not: their door's "Fechado" is only for the night. */
  isUp(id: VillageNpcId): boolean {
    return this.views().get(id)?.outside ?? false
  }

  /** Where an NPC stands as the room has them (tiles), if out and in this player's village. */
  positionOf(id: VillageNpcId): { x: number; y: number } | undefined {
    const view = this.views().get(id)
    return view?.outside && !this.isElsewhere(id) ? { x: view.x, y: view.y } : undefined
  }

  figureOf(id: VillageNpcId): RemoteFigure | undefined {
    return this.villagers.get(id)?.drawn
  }

  /** Whether one of them stands near enough to a point (tiles) for their name to show to whoever is there. */
  isBySomebody({ x, y }: Vec2): boolean {
    for (const id of this.villagers.keys()) {
      const view = this.views().get(id)
      if (view && Math.hypot(view.x - x, view.y - y) <= NPC_TAG.showWithinTiles) return true
    }
    return false
  }

  /** Where the NPCs stand (world px): grass bends under them too. */
  appendFeet(feet: Vec2[]): void {
    if (this.cat.sprite.visible) feet.push(this.cat.sprite)
    for (const figure of this.villagers.values()) feet.push(figure.foot)
  }

  /** The players' names keep off the villagers' faces and paper tags. */
  appendToNames(around: NameSurroundings): void {
    for (const figure of this.villagers.values()) figure.appendToNames(around)
  }

  /** Who is drawn and where the room has them (scripted checks): nobody before their look is on and takes taps. */
  drawn(): { name: string; u: number; v: number }[] {
    const dressed = [...this.villagers].filter(([, figure]) => figure.sprite.input)
    const list = dressed.map(([id]) => {
      const view = this.views().get(id)!
      return { name: view.name, u: view.x, v: view.y }
    })
    const cat = this.cat.view
    if (cat && this.cat.sprite.visible) list.push({ name: 'Gato', u: cat.x, v: cat.y })
    return list
  }

  private add(id: VillageNpcId, view: NpcView, now: number): NpcFigure {
    const cycles = id === 'patricia' ? [CHARACTER_CYCLE.sneeze] : undefined
    const figure = new NpcFigure(this.scene, id, view, { cycles, isNamed: true, takesTaps: true, now })
    if (id === 'ana') this.polish = new AnaPolish(figure.sprite, this.anaPost, now)
    this.villagers.set(id, figure)
    this.bySprite.set(figure.sprite, id)
    return figure
  }

  private fadeIn(figure: RemoteFigure): void {
    figure.sprite.setAlpha(0)
    void figure.ready.then(() => {
      if (figure.sprite.active)
        this.scene.tweens.add({ targets: figure.sprite, alpha: 1, duration: CARPENTRY_FEEL.fadeMs })
    })
  }

  /** Their name shows near the farmer and while they talk. */
  private fadeTag(id: VillageNpcId, figure: NpcFigure, view: NpcView, deltaMs: number, context: NpcTagContext): void {
    const tag = figure.tag!
    const near = Math.hypot(view.x - context.player.x, view.y - context.player.y) <= NPC_TAG.showWithinTiles
    const speaking =
      id === 'patricia' &&
      this.cat.showLine(figure.foot.x, tag.top + tag.height, context.bubblesOpen || !!context.talking)
    const wanted =
      !speaking && (near || context.talking === id) && !context.bubblesOpen && tag.top >= context.hudBottomWorldY
    tag.fadeTowards(wanted ? 1 : 0, (NPC_TAG.fadePerSecond * deltaMs) / 1000)
  }

  private views(): Map<string, NpcView> {
    return (this.room.state as { npcs?: Map<string, NpcView> }).npcs ?? new Map()
  }

  private remove(id: VillageNpcId, figure: NpcFigure): void {
    if (id === 'ana') this.polish = undefined
    this.bySprite.delete(figure.sprite)
    figure.destroy()
    this.villagers.delete(id)
  }
}
