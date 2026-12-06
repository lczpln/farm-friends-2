import {
  canTill,
  canWater,
  DEFAULT_SPAWN,
  findPath,
  GroundTileset,
  loadTiledMap,
  readGround,
  TILE_HEIGHT,
  TILE_WIDTH,
  till,
  tileToWorld,
  vec2,
  water,
  worldToTile,
  type GameMap,
  type Ground,
  type GroundTilesetData,
  type TiledMap,
} from '@ff2/shared'
import Phaser from 'phaser'
import { FARM_MAP_KEY, GROUND_TILESET_INFO_KEY, GROUND_TILESET_TEXTURE_KEY, WALK_TARGET_KEY } from '../constants/assets'
import { DEFAULT_LOOK, type CharacterLook } from '../constants/character'
import { CAMERA_FOLLOW_LERP } from '../constants/camera'
import { DEPTH } from '../constants/depth'
import { ACTION_KEYS, TAP_MAX_TRAVEL_ART_PX } from '../constants/input'
import {
  ACTION,
  ACTION_LABELS,
  PAINT_ACTIONS,
  WORK_MARKER_KEY,
  ZONE_KIND,
  type ActionId,
} from '../constants/interaction'
import { PAPER_PANEL_KEY } from '../constants/ui'
import { SCENE_KEY } from '../constants/scenes'
import type { FarmSceneData } from './entry/entryScreen'
import { DebugOverlay } from '../debug/DebugOverlay'
import { exposeDebugApi } from '../debug/debugApi'
import { Player } from '../entities/Player'
import { KeyboardDirection } from '../input/KeyboardDirection'
import { listenForTaps } from '../input/TapToWalk'
import { CameraPan } from '../input/CameraPan'
import { ActionBubbles } from '../interaction/ActionBubbles'
import type { ChosenAction } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { SoilPainter, type Cell } from '../interaction/SoilPainter'
import { createDiamondTexture, createPaperPanelTexture } from '../ui/paperPanelTexture'
import { ToolStrip } from '../ui/ToolStrip'
import { WorkQueue, type WorkJob } from '../work/WorkQueue'
import { GroundLayer } from '../world/GroundLayer'
import { createPieceLayer } from '../world/PieceLayer'
import { worldBoundsOf } from '../world/worldBounds'

/** The player's farm: ground, pieces, the walking farmer, the camera that follows them and action bubbles. */
export class FarmScene extends Phaser.Scene {
  private map!: GameMap
  private ground!: Ground
  private groundLayer!: GroundLayer
  private player!: Player
  private interactions!: Interactions
  private bubbles!: ActionBubbles
  private keyboard: KeyboardDirection | undefined
  private walkTarget!: Phaser.GameObjects.Image
  private pan!: CameraPan
  private painter!: SoilPainter
  private strip!: ToolStrip
  private work!: WorkQueue
  private followingPlayer = false
  private readonly keyDirection = vec2()
  private readonly scratch = vec2()
  /** The last action chosen in the bubbles; read by the debug API until M2 gives actions their rules. */
  lastAction: ChosenAction | undefined

  /** The player's look, from their profile (entry screens), or the default farmer. */
  private look: CharacterLook = DEFAULT_LOOK

  constructor() {
    super(SCENE_KEY.farm)
  }

  init(data: FarmSceneData): void {
    this.look = data.look ?? DEFAULT_LOOK
  }

  create(): void {
    const tiled = this.cache.tilemap.get(FARM_MAP_KEY).data as TiledMap
    this.map = loadTiledMap(tiled)
    const bounds = worldBoundsOf(this.map)

    const groundTileset = new GroundTileset(this.cache.json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData)
    const problems: string[] = []
    this.ground = readGround(tiled, groundTileset, problems)
    if (problems.length > 0) throw new Error(`farm ground:\n- ${problems.join('\n- ')}`)
    this.groundLayer = new GroundLayer(this, FARM_MAP_KEY, this.ground, GROUND_TILESET_TEXTURE_KEY)
    const pieceImages = createPieceLayer(this, this.map, bounds)
    this.interactions = new Interactions(this.map, pieceImages)
    this.bubbles = new ActionBubbles(
      this,
      (choice) => this.onAction(choice),
      (choice) => this.onBubblePress(choice),
    )

    const spawn = this.map.spawns.get(DEFAULT_SPAWN)!
    this.player = new Player(this, spawn, this.map.collision, this.look)
    this.walkTarget = this.add.image(0, 0, WALK_TARGET_KEY).setDepth(DEPTH.groundMarkers).setVisible(false)

    createPaperPanelTexture(this, PAPER_PANEL_KEY)
    createDiamondTexture(this, WORK_MARKER_KEY, TILE_WIDTH, TILE_HEIGHT)
    this.work = new WorkQueue(this, this.player, this.map.collision, (job) => this.performWork(job))
    this.painter = new SoilPainter((cell, action) => this.markCell(cell, action))
    this.strip = new ToolStrip(this, () => this.putToolDown())

    // No camera bounds: the player can walk to the map's edge and see the black world beyond it.
    this.followPlayer()
    // A one-finger drag from a bubble, or with a tool in hand, paints tiles instead of panning (way 3).
    const startsOnUi = (over: readonly Phaser.GameObjects.GameObject[]) =>
      over.some((o) => this.bubbles.owns(o) || this.strip.owns(o))
    this.pan = new CameraPan(
      this,
      (over) => !startsOnUi(over) && !this.painter.paintsOnDrag,
      () => {
        this.stopFollowing()
        this.bubbles.close()
      },
    )
    this.scale.on(Phaser.Scale.Events.RESIZE, (size: Phaser.Structs.Size) => {
      this.cameras.main.setSize(size.width, size.height)
    })

    if (this.input.keyboard) {
      this.keyboard = new KeyboardDirection(this.input.keyboard)
      for (const name of ACTION_KEYS) this.input.keyboard.addKey(name).on('down', () => this.openNearest())
    }
    listenForTaps(this, (worldX, worldY, over) => this.onTap(worldX, worldY, over))
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => this.onPointerMove(pointer))
    this.input.on(Phaser.Input.Events.POINTER_UP, () => this.painter.release())

    new DebugOverlay(this, this.map)
    exposeDebugApi(this.game, this, this.player, this.bubbles)
  }

  /** For scripted checks: the ground at a cell. */
  soilAt(u: number, v: number): { terrain: string | undefined; wet: boolean } {
    return { terrain: this.ground.terrainOf(u, v), wet: this.ground.isWet(u, v) }
  }

  get pendingWork(): number {
    return this.work.pending.length
  }

  get toolInHand(): ActionId | undefined {
    return this.painter.isHolding ? this.painter.action : undefined
  }

  doneButtonCentre(): { x: number; y: number } | undefined {
    return this.strip.doneButtonCentre()
  }

  /** Walks the player to a ground point (tiles) along a path around obstacles. A walk order drops pending work. */
  walkTo(u: number, v: number): boolean {
    this.work.clear()
    const path = findPath(this.map.collision, this.player.position, vec2(u, v))
    if (path.length === 0) return false
    this.player.walkPath(path)
    this.followPlayer()
    const destination = path[path.length - 1]!
    tileToWorld(destination.x, destination.y, this.scratch)
    this.walkTarget.setPosition(this.scratch.x, this.scratch.y).setVisible(true)
    return true
  }

  override update(_time: number, deltaMs: number): void {
    if (this.keyboard) this.keyboard.read(this.keyDirection)
    if (this.keyDirection.x !== 0 || this.keyDirection.y !== 0) {
      this.followPlayer()
      this.work.clear()
    }
    this.work.update(deltaMs)
    this.player.update(deltaMs, this.keyDirection.x, this.keyDirection.y)
    if (!this.player.isWalkingPath && this.walkTarget.visible) this.walkTarget.setVisible(false)
  }

  /**
   * A tap never walks by itself: it opens bubbles where it landed, "walk" first (Lucas, 2026-12-05). A tap on a
   * bubble is the bubble's; a drag that panned is not a tap.
   */
  private onTap(worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): void {
    if (this.pan.consumedGesture || over.some((o) => this.bubbles.owns(o) || this.strip.owns(o))) return
    const tile = worldToTile(worldX, worldY, this.scratch)
    if (this.painter.tap(cellOf(tile.x, tile.y))) return
    this.bubbles.show(this.interactions.at(tile, over))
  }

  private stopFollowing(): void {
    this.cameras.main.stopFollow()
    this.followingPlayer = false
  }

  /** The camera follows the player again after a pan, as soon as the player walks. */
  private followPlayer(): void {
    if (this.followingPlayer) return
    this.followingPlayer = true
    this.cameras.main.startFollow(this.player.sprite, true, CAMERA_FOLLOW_LERP, CAMERA_FOLLOW_LERP)
  }

  private openNearest(): void {
    const target = this.interactions.nearest(this.player.position)
    if (target) this.bubbles.show(target)
  }

  private onAction(choice: ChosenAction): void {
    this.lastAction = choice
    if (PAINT_ACTIONS.has(choice.action)) {
      // A tap on a paint bubble: its cell is marked and the tool stays in hand until "Pronto".
      this.painter.release()
      if (this.painter.isHolding) this.strip.show(ACTION_LABELS[choice.action])
      return
    }
    this.putToolDown()
    if (choice.action === ACTION.walk) this.walkTo(choice.tile.x, choice.tile.y)
  }

  private onBubblePress(choice: ChosenAction): void {
    if (!PAINT_ACTIONS.has(choice.action)) return
    this.putToolDown()
    // The camera holds still while painting: the farmer starts working at once, and a camera that followed them
    // would slide the ground under the finger.
    this.stopFollowing()
    this.painter.press(choice.action, cellOf(choice.tile.x, choice.tile.y))
  }

  /** One finger down and travelling while painting: mark the cell under it. Two fingers pan instead. */
  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!pointer.isDown || !this.painter.paintsOnDrag || this.pan.consumedGesture) return
    if (Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY) <= TAP_MAX_TRAVEL_ART_PX) return
    this.bubbles.close()
    const world = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2
    const tile = worldToTile(world.x, world.y, this.scratch)
    this.painter.dragOver(cellOf(tile.x, tile.y))
  }

  /** Marks a cell for the farmer, where the action can be done there (in the field, by the soil rules). */
  private markCell(cell: Cell, action: ActionId): boolean {
    if (!this.canWork(cell, action)) return false
    return this.work.add({ u: cell.u, v: cell.v, action })
  }

  private canWork(cell: Cell, action: ActionId): boolean {
    if (!this.interactions.cellInZone(cell.u, cell.v, ZONE_KIND.plot)) return false
    if (this.map.collision.isBlockedAt(cell.u + CELL_CENTRE, cell.v + CELL_CENTRE)) return false
    if (action === ACTION.till) return canTill(this.ground, cell.u, cell.v)
    if (action === ACTION.water) return canWater(this.ground, cell.u, cell.v)
    return false
  }

  /** The farmer reached a marked cell: apply the soil rule and redraw the ground around it. */
  private performWork(job: WorkJob): void {
    const done =
      job.action === ACTION.till
        ? till(this.ground, job.u, job.v)
        : job.action === ACTION.water && water(this.ground, job.u, job.v)
    if (done) this.groundLayer.refresh(job.u, job.v)
  }

  private putToolDown(): void {
    this.painter.done()
    this.strip.hide()
  }
}

const CELL_CENTRE = 0.5
const cellOf = (u: number, v: number): Cell => ({ u: Math.floor(u), v: Math.floor(v) })
