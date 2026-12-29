import {
  facingOfTileDelta,
  isVillageNpcId,
  VILLAGE_NPCS,
  type NpcView,
  type Vec2,
  type VillageNpcId,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { Room } from '@colyseus/sdk'
import { ANA_SHOP } from '../constants/anaShop'
import { CARPENTRY_FEEL } from '../constants/carpentry'
import { DEPTH } from '../constants/depth'
import { headAboveFootOf, NPC_TAG } from '../constants/village'
import type { NameNeighbour, NameSurroundings } from '../names/PlayerNames'
import { RemoteFigure } from '../net/RemoteFarmers'
import { VillageCatFigure } from './VillageCatFigure'
import { CHARACTER_CYCLE } from '../constants/character'
import { AnaPolish } from './AnaPolish'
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

/** An NPC walking away from this player's village along a path of their own (tiles), then gone. */
interface Leaving {
  path: Vec2[]
  at: Vec2
  tilesPerSecond: number
  fadeMs: number
  onGone: () => void
  fading: boolean
}

interface Villager {
  figure: RemoteFigure
  tag: PaperTag
  headAboveFoot: number
}

/**
 * The village's people as the room has them (stage 4): drawn like other players, only while they are out of doors,
 * with a small paper name tag shown near the farmer. The room moves them; the client only draws and taps them.
 */
export class VillageNpcFigures implements NameNeighbour {
  private polish?: AnaPolish
  private readonly cat: VillageCatFigure
  private readonly villagers = new Map<VillageNpcId, Villager>()
  private readonly bySprite = new Map<Phaser.GameObjects.GameObject, VillageNpcId>()
  /** NPCs this player sees leave now (Tio Cedinho off to their farm, #273): walked here, then drawn no more. */
  private readonly leaving = new Map<VillageNpcId, Leaving>()
  /** NPCs who were elsewhere during this visit: coming back, they fade in instead of popping up before the player. */
  private readonly missed = new Set<VillageNpcId>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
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
      let villager = this.villagers.get(id)
      const leaving = this.leaving.get(id)
      if (leaving && villager) {
        this.walkAway(id, villager, leaving, deltaMs, now)
        return
      }
      const elsewhere = this.isElsewhere(id)
      if (elsewhere) this.missed.add(id)
      if (!view.outside || elsewhere) {
        if (villager) this.remove(id, villager)
        return
      }
      if (!villager) {
        villager = this.add(id, view, now)
        if (this.missed.delete(id)) this.fadeIn(villager.figure)
      } else villager.figure.take(view, now)
      villager.figure.draw(
        now,
        view.moving,
        false,
        id === 'patricia' && this.cat.view?.sneezing ? CHARACTER_CYCLE.sneeze : undefined,
      )
      this.placeTag(id, villager, view, deltaMs, context)
      if (id === 'ana' && this.polish?.update(view, context.talking === id || context.bubblesOpen, now)) {
        this.glint(villager.figure.sprite, view)
      }
    })
  }

  /** Only the daytime sale makes Ana hop. Keep her feet and hit area tied to the room. */
  cheerAna(): void {
    const sprite = this.villagers.get('ana')?.figure.sprite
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
    const from = this.positionOf(id)
    if (!from || !this.villagers.has(id)) return
    this.leaving.set(id, { path: [...path], at: { ...from }, tilesPerSecond, fadeMs, onGone, fading: false })
  }

  /** Whether an NPC left this player's village (#273), or is on the way out. */
  isAway(id: VillageNpcId): boolean {
    return this.leaving.has(id) || this.isElsewhere(id)
  }

  /** One step of a leaving NPC: along their path, then a fade. */
  private walkAway(id: VillageNpcId, villager: Villager, leaving: Leaving, deltaMs: number, now: number): void {
    villager.tag.fadeTowards(0, 1)
    const next = leaving.path[0]
    if (!next) {
      if (leaving.fading) return
      leaving.fading = true
      villager.figure.draw(now, false)
      this.scene.tweens.add({
        targets: villager.figure.sprite,
        alpha: 0,
        duration: leaving.fadeMs,
        onComplete: () => {
          this.remove(id, villager)
          this.leaving.delete(id)
          leaving.onGone()
        },
      })
      return
    }
    const dx = next.x - leaving.at.x
    const dy = next.y - leaving.at.y
    const distance = Math.hypot(dx, dy)
    const step = (leaving.tilesPerSecond * deltaMs) / 1000
    if (distance <= step) {
      leaving.at = { ...next }
      leaving.path.shift()
    } else {
      leaving.at = { x: leaving.at.x + (dx / distance) * step, y: leaving.at.y + (dy / distance) * step }
    }
    const view = this.views().get(id)
    if (!view) return
    // The room's view stays the room's: the figure is fed a copy at this player's own place.
    villager.figure.take(
      { ...view, x: leaving.at.x, y: leaving.at.y, facing: facingOfTileDelta(dx, dy, VILLAGE_NPCS[id].postFacing) },
      now,
    )
    villager.figure.draw(now, true)
  }

  /** The NPC drawn by one of these tapped objects. */
  npcAmong(over: readonly Phaser.GameObjects.GameObject[]): VillageNpcId | undefined {
    for (const gameObject of over) {
      const id = this.bySprite.get(gameObject)
      if (id) return id
    }
    return undefined
  }

  /** Whether an NPC is out of doors now (the room says) and has not left this player's village. */
  isOutside(id: VillageNpcId): boolean {
    return !this.isAway(id) && (this.views().get(id)?.outside ?? false)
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
    return this.villagers.get(id)?.figure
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
    for (const villager of this.villagers.values()) feet.push(villager.figure.foot)
  }

  /** The players' names keep off the villagers' faces and paper tags. */
  appendToNames(around: NameSurroundings): void {
    for (const [id, { figure, tag }] of this.villagers) {
      const { x, y } = figure.foot
      const moving = this.views().get(id)?.moving ?? false
      around.bodies.push({ id, x, y, head: figure.head, moving, named: 'overhead' })
      if (tag.box) around.boxes.push(tag.box)
    }
  }

  /** Who is drawn and where the room has them (scripted checks): nobody before their look is on and takes taps. */
  drawn(): { name: string; u: number; v: number }[] {
    const dressed = [...this.villagers].filter(([, { figure }]) => figure.sprite.input)
    const list = dressed.map(([id]) => {
      const view = this.views().get(id)!
      return { name: view.name, u: view.x, v: view.y }
    })
    const cat = this.cat.view
    if (cat && this.cat.sprite.visible) list.push({ name: 'Gato', u: cat.x, v: cat.y })
    return list
  }

  private add(id: VillageNpcId, view: NpcView, now: number): Villager {
    const figure = new RemoteFigure(
      this.scene,
      view,
      now,
      undefined,
      id === 'patricia' ? [CHARACTER_CYCLE.sneeze] : undefined,
    )
    if (id === 'ana') this.polish = new AnaPolish(figure.sprite, this.anaPost, now)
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

  private fadeIn(figure: RemoteFigure): void {
    figure.sprite.setAlpha(0)
    void figure.ready.then(() => {
      if (figure.sprite.active)
        this.scene.tweens.add({ targets: figure.sprite, alpha: 1, duration: CARPENTRY_FEEL.fadeMs })
    })
  }

  private placeTag(id: VillageNpcId, villager: Villager, view: NpcView, deltaMs: number, context: NpcTagContext): void {
    const foot = villager.figure.foot
    villager.tag.placeFoot(foot.x, foot.y - villager.headAboveFoot - NPC_TAG.gapOverHead)
    const near = Math.hypot(view.x - context.player.x, view.y - context.player.y) <= NPC_TAG.showWithinTiles
    const speaking =
      id === 'patricia' &&
      this.cat.showLine(foot.x, villager.tag.top + villager.tag.height, context.bubblesOpen || !!context.talking)
    const wanted =
      !speaking &&
      (near || context.talking === id) &&
      !context.bubblesOpen &&
      villager.tag.top >= context.hudBottomWorldY
    villager.tag.fadeTowards(wanted ? 1 : 0, (NPC_TAG.fadePerSecond * deltaMs) / 1000)
  }

  private views(): Map<string, NpcView> {
    return (this.room.state as { npcs?: Map<string, NpcView> }).npcs ?? new Map()
  }

  private remove(id: VillageNpcId, villager: Villager): void {
    if (id === 'ana') this.polish = undefined
    this.bySprite.delete(villager.figure.sprite)
    villager.figure.destroy()
    villager.tag.destroy()
    this.villagers.delete(id)
  }
}
