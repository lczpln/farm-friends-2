import {
  DEFAULT_SPAWN,
  findPath,
  loadTiledMap,
  tileToWorld,
  vec2,
  worldToTile,
  type GameMap,
  type TiledMap,
} from '@ff2/shared'
import Phaser from 'phaser'
import { FARM_MAP_KEY, PLACEHOLDER_GROUND_TILESET, WALK_TARGET_KEY } from '../constants/assets'
import { CAMERA_FOLLOW_LERP } from '../constants/camera'
import { DEPTH } from '../constants/depth'
import { ACTION_KEYS } from '../constants/input'
import { SCENE_KEY } from '../constants/scenes'
import { DebugOverlay } from '../debug/DebugOverlay'
import { exposeDebugApi } from '../debug/debugApi'
import { Player } from '../entities/Player'
import { KeyboardDirection } from '../input/KeyboardDirection'
import { listenForTaps } from '../input/TapToWalk'
import { ActionBubbles } from '../interaction/ActionBubbles'
import type { ChosenAction, Interactable } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { createGroundLayer } from '../world/GroundLayer'
import { createPieceLayer } from '../world/PieceLayer'
import { worldBoundsOf } from '../world/worldBounds'

/** The player's farm: ground, pieces, the walking farmer, the camera that follows them and action bubbles. */
export class FarmScene extends Phaser.Scene {
  private map!: GameMap
  private player!: Player
  private interactions!: Interactions
  private bubbles!: ActionBubbles
  private keyboard: KeyboardDirection | undefined
  private walkTarget!: Phaser.GameObjects.Image
  private readonly keyDirection = vec2()
  private readonly scratch = vec2()
  /** The last action chosen in the bubbles; read by the debug API until M2 gives actions their rules. */
  lastAction: ChosenAction | undefined

  constructor() {
    super(SCENE_KEY.farm)
  }

  create(): void {
    const tiled = this.cache.tilemap.get(FARM_MAP_KEY).data as TiledMap
    this.map = loadTiledMap(tiled)
    const bounds = worldBoundsOf(this.map)

    createGroundLayer(this, FARM_MAP_KEY, PLACEHOLDER_GROUND_TILESET, PLACEHOLDER_GROUND_TILESET)
    const pieceImages = createPieceLayer(this, this.map, bounds)
    this.interactions = new Interactions(this.map, pieceImages)
    this.bubbles = new ActionBubbles(this, (choice) => this.onAction(choice))

    const spawn = this.map.spawns.get(DEFAULT_SPAWN)!
    this.player = new Player(this, spawn, this.map.collision)
    this.walkTarget = this.add.image(0, 0, WALK_TARGET_KEY).setDepth(DEPTH.groundMarkers).setVisible(false)

    // No camera bounds: the player can walk to the map's edge and see the black world beyond it.
    this.cameras.main.startFollow(this.player.sprite, true, CAMERA_FOLLOW_LERP, CAMERA_FOLLOW_LERP)
    this.scale.on(Phaser.Scale.Events.RESIZE, (size: Phaser.Structs.Size) => {
      this.cameras.main.setSize(size.width, size.height)
    })

    if (this.input.keyboard) {
      this.keyboard = new KeyboardDirection(this.input.keyboard)
      for (const name of ACTION_KEYS) this.input.keyboard.addKey(name).on('down', () => this.openNearest())
    }
    listenForTaps(this, (worldX, worldY, over) => this.onTap(worldX, worldY, over))

    new DebugOverlay(this, this.map)
    exposeDebugApi(this.game, this, this.player, this.bubbles)
  }

  /** Walks the player to a ground point (tiles) along a path around obstacles. */
  walkTo(u: number, v: number): boolean {
    const path = findPath(this.map.collision, this.player.position, vec2(u, v))
    if (path.length === 0) return false
    this.player.walkPath(path)
    const destination = path[path.length - 1]!
    tileToWorld(destination.x, destination.y, this.scratch)
    this.walkTarget.setPosition(this.scratch.x, this.scratch.y).setVisible(true)
    return true
  }

  override update(_time: number, deltaMs: number): void {
    if (this.keyboard) this.keyboard.read(this.keyDirection)
    this.player.update(deltaMs, this.keyDirection.x, this.keyDirection.y)
    if (!this.player.isWalkingPath && this.walkTarget.visible) this.walkTarget.setVisible(false)
  }

  /**
   * A tap on a bubble is handled by the bubble. Anywhere else closes open bubbles; a tap on a thing with actions
   * opens its bubbles; the player walks towards where was tapped either way.
   */
  private onTap(worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): void {
    if (over.some((gameObject) => this.bubbles.owns(gameObject))) return
    this.bubbles.close()
    const tile = worldToTile(worldX, worldY, this.scratch)
    const target: Interactable | undefined =
      this.interactions.pieceUnder(over) ?? this.interactions.zoneAt(tile.x, tile.y)
    if (target) this.bubbles.show(target)
    this.walkTo(tile.x, tile.y)
  }

  private openNearest(): void {
    const target = this.interactions.nearest(this.player.position)
    if (target) this.bubbles.show(target)
  }

  private onAction(choice: ChosenAction): void {
    this.lastAction = choice
  }
}
