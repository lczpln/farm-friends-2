import {
  doorCentre,
  FARM_MSG,
  GroundTileset,
  loadTiledMap,
  readGround,
  vec2,
  worldToTile,
  type CharacterLook,
  type CorrectMessage,
  type GameMap,
  type Ground,
  type GroundTilesetData,
  type MapDoor,
  type TiledMap,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import { GameAudio } from '../audio/GameAudio'
import { GROUND_TILESET_INFO_KEY, GROUND_TILESET_TEXTURE_KEY, VILLAGE_MAP_KEY } from '../constants/assets'
import { SOUND } from '../constants/audio'
import { ACTION_KEYS } from '../constants/input'
import { ACTION } from '../constants/interaction'
import { RECONNECT_AFTER_MS } from '../constants/net'
import { SCENE_KEY } from '../constants/scenes'
import { LABEL_FONT_KEY } from '../constants/ui'
import { DebugOverlay } from '../debug/DebugOverlay'
import { exposeWorldDebugApi } from '../debug/worldDebugApi'
import { Player } from '../entities/Player'
import { CameraPan } from '../input/CameraPan'
import { KeyboardDirection } from '../input/KeyboardDirection'
import { listenForTaps } from '../input/TapToWalk'
import { ActionBubbles } from '../interaction/ActionBubbles'
import type { ChosenAction } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { joinVillageRoom } from '../net/joinRoom'
import { ownFarmer } from '../net/ownFarmer'
import { parseLook } from '../net/parseLook'
import { PositionReporter } from '../net/PositionReporter'
import { RemoteFarmers } from '../net/RemoteFarmers'
import { requestTravel } from '../net/requestTravel'
import { addText } from '../ui/entryText'
import { GroundLayer } from '../world/GroundLayer'
import { createPieceLayer } from '../world/PieceLayer'
import { createPlaceholderBuildings } from '../world/PlaceholderBuildings'
import { doorOfTarget, fadeInMap, fadeToMap, sceneOfMap } from '../world/travel'
import { worldBoundsOf } from '../world/worldBounds'
import { WorldWalker } from '../world/WorldWalker'

/** Shown while the village room is out of reach (pt-BR, in-game text). */
const CONNECTION_TEXT = { connecting: 'Conectando...', failed: 'Sem conexão. Tentando de novo...' } as const
/** The few sounds the village uses until it has its own soundscape. */
const VILLAGE_SOUNDS = [SOUND.bubbles, SOUND.tap, SOUND.denied]

/**
 * Vila do Sino (M4): one village for everyone, in copies of up to 30 players. Online only: the village room decides
 * where each player stands (it checks every step) and lets them out through the gate back to their farm. Buildings
 * are placeholder boxes until their art lands.
 */
export class VillageScene extends Phaser.Scene {
  private map!: GameMap
  private room: Room | undefined
  private player!: Player
  private walker!: WorldWalker
  private reporter!: PositionReporter
  private remote!: RemoteFarmers
  private interactions!: Interactions
  private bubbles!: ActionBubbles
  private pan!: CameraPan
  private audio!: GameAudio
  /** Set once the room let the player through the gate: its closing is then expected. */
  private leaving = false
  private readonly scratch = vec2()

  constructor() {
    super(SCENE_KEY.village)
  }

  create(): void {
    this.leaving = false
    const tiled = this.cache.tilemap.get(VILLAGE_MAP_KEY).data as TiledMap
    this.map = loadTiledMap(tiled)
    const tileset = new GroundTileset(this.cache.json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData)
    const problems: string[] = []
    const ground = readGround(tiled, tileset, problems)
    if (problems.length > 0) throw new Error(`village ground:\n- ${problems.join('\n- ')}`)
    void this.connect(ground)
  }

  private async connect(ground: Ground): Promise<void> {
    const status = addText(
      this,
      this.scale.width / 2,
      this.scale.height / 2,
      LABEL_FONT_KEY,
      CONNECTION_TEXT.connecting,
    )
    status.setScrollFactor(0)
    try {
      const joined = await joinVillageRoom()
      // The server says the player is not in the village (e.g. they went home through the gate in another tab).
      if (joined.onMap) {
        this.scene.start(sceneOfMap(joined.onMap))
        return
      }
      const room = joined.room
      const me = await ownFarmer(room)
      if (!this.scene.isActive()) {
        void room.leave()
        return
      }
      status.destroy()
      this.room = room
      room.onLeave(() => this.onConnectionLost())
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        void room.leave()
        this.room = undefined
      })
      this.build(ground, me.x, me.y, parseLook(me.look))
    } catch (error) {
      console.error('[village] could not join the village room', error)
      status.setText(CONNECTION_TEXT.failed)
      this.time.delayedCall(RECONNECT_AFTER_MS, () => this.scene.restart())
    }
  }

  private onConnectionLost(): void {
    if (this.leaving || !this.scene.isActive()) return
    this.time.delayedCall(RECONNECT_AFTER_MS, () => this.scene.restart())
  }

  private build(ground: Ground, x: number, y: number, look: CharacterLook): void {
    const room = this.room!
    new GroundLayer(this, VILLAGE_MAP_KEY, ground, GROUND_TILESET_TEXTURE_KEY)
    const pieceImages = createPieceLayer(this, this.map, worldBoundsOf(this.map))
    createPlaceholderBuildings(this, this.map)
    this.player = new Player(this, vec2(x, y), this.map.collision, look)
    this.remote = new RemoteFarmers(this, room)
    this.reporter = new PositionReporter(room)
    room.onMessage(FARM_MSG.correct, (at: CorrectMessage) => {
      this.reporter.corrected(at)
      this.player.placeAt(at.x, at.y)
    })
    this.interactions = new Interactions(this.map, pieceImages)
    this.bubbles = new ActionBubbles(
      this,
      (choice) => this.onAction(choice),
      () => undefined,
    )
    this.audio = new GameAudio(this)
    this.audio.load(VILLAGE_SOUNDS)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.audio.stopAll())

    const keyboard = this.input.keyboard ? new KeyboardDirection(this.input.keyboard) : undefined
    this.walker = new WorldWalker(this, this.player, this.map.collision, keyboard)
    this.walker.follow()
    this.pan = new CameraPan(
      this,
      (over) => !over.some((o) => this.bubbles.owns(o)),
      () => {
        this.walker.stopFollowing()
        this.bubbles.close()
      },
    )
    this.scale.on(Phaser.Scale.Events.RESIZE, (size: Phaser.Structs.Size) => {
      this.cameras.main.setSize(size.width, size.height)
    })
    if (this.input.keyboard) {
      for (const name of ACTION_KEYS) this.input.keyboard.addKey(name).on('down', () => this.openNearest())
    }
    listenForTaps(this, (worldX, worldY, over) => this.onTap(worldX, worldY, over))

    fadeInMap(this)
    new DebugOverlay(this, this.map)
    exposeWorldDebugApi(this.game, this, {
      player: this.player,
      bubbles: this.bubbles,
      walkTo: (u, v) => this.walker.walkTo(u, v),
      otherPlayers: () => this.remote.names,
    })
  }

  override update(_time: number, deltaMs: number): void {
    if (!this.room || !this.walker) return
    this.walker.update(deltaMs)
    this.reporter.report(this.player.position, this.player.facing, this.player.isMoving)
    this.remote.update()
  }

  /** A tap opens bubbles where it landed, "walk" first; a drag that panned is not a tap. */
  private onTap(worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): void {
    if (this.pan.consumedGesture || over.some((o) => this.bubbles.owns(o))) return
    const tile = worldToTile(worldX, worldY, this.scratch)
    this.bubbles.show(this.interactions.at(tile, over))
    this.audio.play(SOUND.bubbles)
  }

  private openNearest(): void {
    const target = this.interactions.nearest(this.player.position)
    if (!target) return
    this.bubbles.show(target)
    this.audio.play(SOUND.bubbles)
  }

  private onAction(choice: ChosenAction): void {
    this.audio.play(SOUND.tap)
    if (choice.action === ACTION.walk) this.walker.walkTo(choice.tile.x, choice.tile.y)
    else if (choice.action === ACTION.travel) this.goThrough(doorOfTarget(this.map, choice.target))
  }

  /** The gate home: walk into it, the room lets the player through, the farm opens. */
  private goThrough(door: MapDoor | undefined): void {
    const room = this.room
    if (!door || !room) return
    const centre = doorCentre(door)
    this.walker.walkTo(centre.x, centre.y, () => {
      // The room judges where the player stands: report the stop before asking.
      this.reporter.report(this.player.position, this.player.facing, false)
      void requestTravel(room, door.name).then((mapId) => {
        if (!this.scene.isActive()) return
        if (!mapId) {
          this.audio.play(SOUND.denied)
          return
        }
        this.leaving = true
        fadeToMap(this, mapId)
      })
    })
  }
}
