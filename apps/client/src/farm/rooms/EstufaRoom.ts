import { LuckGlints } from '../LuckGlints'
import { popCrop } from '../CropLayer'
import { EFFECT } from '../../constants/effects'
import { HeldViews } from '../HeldViews'
import type { WorkEffects } from '../WorkEffects'
import { activeEstufas as active } from '../plotSpace'
import {
  ESTUFA_FILES,
  Ground,
  GROUND_TERRAIN,
  MAP_LAYER,
  NORMAL_GROWTH,
  TILE_HALF_WIDTH,
  isEstufaPlot,
  plotViewOf,
  tileToWorld,
  vec2,
  type AreaCell,
  type EstufaSide,
  type FarmTile,
  type GroundTileset,
  type PlotView,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { farmMapKey, GROUND_TILESET_TEXTURE_KEY, PIECES_ATLAS_KEY } from '../../constants/assets'
import { CROP_FRAME_SEPARATOR } from '../../constants/farm'
import { addStripAnimation } from '../../entities/asepriteSheet'
import { closeTileSeams } from '../../world/groundSeams'
import { GREENHOUSE_LOOK, ROOM_LAYER } from '../../constants/interiors'
import { FarmRoom } from './FarmRoom'

export interface IndoorPlots {
  get(key: string): PlotView | undefined
  forEach(each: (plot: PlotView, key: string) => void): void
}

/** The glass frame surrounds a transparent opening. Only the bed tiles show through it.
 * Tile indices, including wet/drying transitions, come from the yard's own tileset. */
export class EstufaRoom extends FarmRoom {
  private readonly tilemap: Phaser.Tilemaps.Tilemap
  private readonly layer: Phaser.Tilemaps.TilemapLayer
  /** Where the glass stands (art px) at full size. */
  private readonly origin: Vec2
  private readonly glass: Phaser.GameObjects.Image
  private readonly mist?: Phaser.GameObjects.Sprite
  private readonly luck: LuckGlints
  private readonly crops = new Map<string, Phaser.GameObjects.Image>()
  private readonly firstGid: number
  private scaffold?: Phaser.GameObjects.Image
  private popper?: Phaser.GameObjects.Image
  private drip?: Phaser.GameObjects.Image
  private nextDrip = 0
  private rowTimers: Phaser.Time.TimerEvent[] = []
  private lastSync = -Infinity
  private readonly held: HeldViews<string, Pick<PlotView, 'tilled' | 'water' | 'cropId' | 'stage' | 'lucky'>>
  constructor(
    scene: Phaser.Scene,
    readonly side: EstufaSide,
    depth: number,
    private tileset: GroundTileset,
    private tiles: () => Record<string, FarmTile> | undefined,
    readonly visitor: IndoorPlots | undefined,
    private now: () => number,
    private effects: WorkEffects,
    private expanding: () => boolean,
    /** Whether a cell still has to look as it did, for a visitor: the owner's tool is on its way to it. */
    holds: (cell: AreaCell) => boolean,
  ) {
    super(scene, ESTUFA_FILES[side], depth, GREENHOUSE_LOOK)
    this.held = new HeldViews((key) => {
      const [u, v] = key.split(',').map(Number) as [number, number]
      return holds({ u, v })
    })
    this.tilemap = scene.make.tilemap({ key: farmMapKey(ESTUFA_FILES[side]) })
    const texture = this.tilemap.addTilesetImage(tileset.name, GROUND_TILESET_TEXTURE_KEY)!
    this.firstGid = texture.firstgid
    this.layer = this.tilemap
      .createLayer(MAP_LAYER.ground, texture, -TILE_HALF_WIDTH, 0)!
      .setDepth(depth + 1) as Phaser.Tilemaps.TilemapLayer
    closeTileSeams(this.layer)
    for (let u = 0; u < this.map.widthTiles; u++)
      for (let v = 0; v < this.map.heightTiles; v++) if (!isEstufaPlot(side, u, v)) this.layer.removeTileAt(u, v)
    const { piece, image } = this.pieces[0]!
    this.glass = image
    this.origin = tileToWorld(piece.position.x, piece.position.y, vec2())
    const mist = 'efeito_estufa-nevoa'
    if (scene.textures.exists(mist)) {
      addStripAnimation(scene, mist)
      this.mist = scene.add
        .sprite(0, 0, mist)
        .setDepth(depth + 7)
        .setAlpha(0.14)
        .play({ key: mist, repeat: -1 })
    }
    this.luck = new LuckGlints(scene)
    this.nextDrip = scene.time.now + 2800
    active.set(scene, this)
    scene.events.once('shutdown', this.dispose, this)
    this.sync()
  }
  popAt(u: number, v: number) {
    const image = this.imageOn(u, v)
    if (image?.visible) this.popper = popCrop(image, this.popper)
  }
  imageOn(u: number, v: number) {
    return this.crops.get(u + ',' + v)
  }
  override fit(scale: number) {
    super.fit(scale)
    this.layer.setScale(scale).setPosition(-TILE_HALF_WIDTH * scale, 0)
    this.sync()
  }
  /** Keep existing cells fixed. Grow the glass perimeter, then uncover the two new edges from back to front. */
  reveal() {
    const y = this.glass.y
    this.glass.y += 16 * this.scale
    this.scene.tweens.add({ targets: this.glass, y, duration: 300, ease: 'Sine.Out' })
    for (let row = 1; row <= this.side; row++) {
      const cells: { u: number; v: number }[] = [{ u: this.side, v: row }]
      if (row !== this.side) cells.push({ u: row, v: this.side })
      for (const { u, v } of cells) this.layer.getTileAt(u, v)!.visible = false
      this.rowTimers.push(
        this.scene.time.delayedCall(300 + (row - 1) * 150, () => {
          for (const { u, v } of cells) {
            this.layer.getTileAt(u, v)!.visible = true
            this.effects.playAt(EFFECT.constructionDust, u, v)
          }
        }),
      )
    }
  }

  private dripFromRoof(time: number) {
    this.nextDrip = time + 4400 + Math.random() * 2600
    if (!this.scene.textures.exists(EFFECT.drop.key)) return
    const foot = tileToWorld(0.5 + Math.random() * this.side, 0.5, vec2())
    this.drip ??= this.scene.add.image(0, 0, EFFECT.drop.key, 0).setDepth(this.depth + 5)
    const drop = this.drip
    drop
      .setPosition(foot.x * this.scale, (foot.y - 52) * this.scale)
      .setScale(this.scale)
      .setAlpha(0.65)
      .setVisible(true)
    this.scene.tweens.add({
      targets: drop,
      y: foot.y * this.scale,
      duration: 420,
      ease: 'Quad.In',
      onComplete: () => drop.setVisible(false),
    })
  }

  override update() {
    const time = this.scene.time.now
    if (time >= this.nextDrip) this.dripFromRoof(time)
    if (time - this.lastSync > 250) this.sync()
    this.mist
      ?.setPosition((this.origin.x + 14 * Math.sin(time / 3800)) * this.scale, (this.origin.y - 36) * this.scale)
      .setScale(this.scale)
  }
  sync() {
    this.lastSync = this.scene.time.now
    const now = this.now()
    if (this.expanding()) {
      this.scaffold ??= this.scene.add.image(0, 0, PIECES_ATLAS_KEY, 'andaime_3x3').setDepth(this.depth + 6)
      this.scaffold.setPosition(0, 14 * this.scale).setScale(0.45 * this.scale)
    } else if (this.scaffold) {
      this.scaffold.destroy()
      this.scaffold = undefined
    }
    const tiles = this.tiles()
    const ground = new Ground(this.tileset, this.side + 2, this.side + 3)
    for (let u = 1; u <= this.side; u++)
      for (let v = 1; v <= this.side; v++) {
        const key = u + ',' + v
        const tile = tiles?.[key]
        const view = tile ? plotViewOf(tile, now, NORMAL_GROWTH) : this.held.latest(key, this.visitorPlot(key))
        if (view?.tilled) {
          ground.setCell(u, v, GROUND_TERRAIN.tilled)
          ground.setWater(u, v, view.water)
        }
        let image = this.crops.get(key)
        if (!view?.cropId || !view.stage) {
          image?.destroy()
          this.crops.delete(key)
          this.luck.hide(key)
          continue
        }
        const foot = tileToWorld(u + 0.5, v + 0.5, vec2())
        const frame = view.cropId + CROP_FRAME_SEPARATOR + view.stage
        if (!image) {
          image = this.scene.add.image(0, 0, PIECES_ATLAS_KEY, frame)
          this.crops.set(key, image)
        }
        image
          .setFrame(frame)
          .setPosition(foot.x * this.scale, foot.y * this.scale)
          .setScale(this.scale)
          .setDepth(this.depth + ROOM_LAYER.people + foot.y)
        this.luck.set(key, image, view.lucky)
      }
    for (let u = 1; u <= this.side; u++)
      for (let v = 1; v <= this.side; v++) {
        const gid = this.firstGid + ground.tileAt(u, v)
        if (this.layer.getTileAt(u, v)?.index !== gid) this.layer.putTileAt(gid, u, v)
      }
  }
  /** A copy: the room changes its own in place. */
  private visitorPlot(key: string) {
    const plot = this.visitor?.get(key)
    return plot && { tilled: plot.tilled, water: plot.water, cropId: plot.cropId, stage: plot.stage, lucky: plot.lucky }
  }
  private dispose() {
    active.delete(this.scene)
  }
  override destroy() {
    super.destroy()
    this.scene.events.off('shutdown', this.dispose, this)
    this.dispose()
    for (const timer of this.rowTimers) timer.remove()
    this.scaffold?.destroy()
    this.popper?.destroy()
    this.drip?.destroy()
    this.tilemap.destroy()
    this.mist?.destroy()
    for (const plant of this.crops.values()) plant.destroy()
    this.luck.destroy()
  }
}
