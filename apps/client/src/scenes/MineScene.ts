import {
  doorCentre,
  FARM_MSG,
  GroundTileset,
  isMineRockBroken,
  loadTiledMap,
  mineMapFileOfFloor,
  readGround,
  tileToWorld,
  vec2,
  worldToTile,
  type CharacterLook,
  type CorrectMessage,
  type DocMessage,
  type GameMap,
  type Ground,
  type GroundTilesetData,
  type MapDoor,
  type MapPiece,
  type MineRockView,
  type TiledMap,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import { GameAudio } from '../audio/GameAudio'
import { GROUND_TILESET_INFO_KEY, GROUND_TILESET_TEXTURE_KEY, mineMapKey } from '../constants/assets'
import { SOUND } from '../constants/audio'
import { FARM_REFRESH_MS } from '../constants/farm'
import { ACTION_KEYS } from '../constants/input'
import { ACTION } from '../constants/interaction'
import {
  MINE_BROKEN_ROCK_FRAME,
  MINE_LIGHT_MINUTE,
  MINE_ROCK_FRAME,
  MINE_ROCK_PIECE_FIRST_ID,
  mineFloorName,
  mineLightOfFloor,
} from '../constants/mine'
import { RECONNECT_AFTER_MS } from '../constants/net'
import { SCENE_KEY } from '../constants/scenes'
import { PAPER_PANEL_KEY } from '../constants/ui'
import { DebugOverlay } from '../debug/DebugOverlay'
import { reportClientError } from '../debug/errorReporter'
import { exposeWorldDebugApi } from '../debug/worldDebugApi'
import { Player } from '../entities/Player'
import { createBagView } from '../farm/bagViews'
import { CameraPan } from '../input/CameraPan'
import { KeyboardDirection } from '../input/KeyboardDirection'
import { listenForTaps } from '../input/TapToWalk'
import { ActionBubbles } from '../interaction/ActionBubbles'
import type { ChosenAction } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { ClockSync } from '../net/ClockSync'
import { devMineRequest } from '../net/devFarmRequest'
import { listenForFriends } from '../net/FriendNotices'
import { joinMineRoom } from '../net/joinRoom'
import { onRoomMessage } from '../net/onRoomMessage'
import { reloadIfOutdated } from '../net/outdatedClient'
import { ownFarmer } from '../net/ownFarmer'
import { ownFarmerName } from '../net/ownFarmerName'
import { parseLook } from '../net/parseLook'
import { PositionReporter } from '../net/PositionReporter'
import { RemoteFarmers } from '../net/RemoteFarmers'
import { requestTravel } from '../net/requestTravel'
import { waitForDoc } from '../net/roomLoad'
import { GameClock } from '../state/GameClock'
import { PlayerStore } from '../state/PlayerStore'
import { BagPanel } from '../ui/BagPanel'
import { FarmHud } from '../ui/FarmHud'
import { FarmerPin } from '../ui/FarmerPin'
import { GiftFlow } from '../ui/friends/GiftFlow'
import { Toast } from '../ui/kit/Toast'
import { MapLoading } from '../ui/MapLoading'
import { showNameCard } from '../ui/NameCard'
import { createPaperPanelTexture } from '../ui/paperPanelTexture'
import { FarmerGhost } from '../world/FarmerGhost'
import { GroundLayer } from '../world/GroundLayer'
import type { GroundShadows } from '../world/GroundShadows'
import { OcclusionCutout } from '../world/OcclusionCutout'
import { OcclusionFade } from '../world/OcclusionFade'
import { brazilMinuteOfDay } from '../world/daylight'
import { createPieceLayer } from '../world/PieceLayer'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { doorOfTarget, fadeToMap, sceneOfMap } from '../world/travel'
import { litGroundOfMap, worldBoundsOf } from '../world/worldBounds'
import { WorldLighting } from '../world/WorldLighting'
import { WorldWalker } from '../world/WorldWalker'
import { startFarmVisit } from './farmVisit'

/** The interface sounds the mine uses (no soundscape of its own yet). */
const MINE_UI_SOUNDS = [
  SOUND.bubbles,
  SOUND.tap,
  SOUND.denied,
  SOUND.open,
  SOUND.close,
  SOUND.mapReady,
  SOUND.confirm,
  SOUND.itemIn,
  SOUND.notification,
]

/** What the room said on joining: the player's own doc, where they stand, the floor and its rocks. */
interface Arrival {
  doc: DocMessage
  x: number
  y: number
  look: CharacterLook
  floor: number
  rocks: (MineRockView & { id: number })[]
}

/** The parts of the mine room's state the scene reads on joining. */
interface MineStateView {
  floor?: number
  rocks?: Map<string, MineRockView>
}

/**
 * A floor of A Lavra (#180): the floor's band map on the dark stone, the bank under its front edges, the room's rocks
 * (gravel where this player broke one today), the hole the farmer came down by (the way up to the village), and a
 * fixed light per floor: no day and night underground, torches always lit (Lucas 2026-12-17). Online only: the mine
 * room decides where each player stands. Mining itself comes with #181.
 */
export class MineScene extends Phaser.Scene {
  private map!: GameMap
  private floor = 1
  private room: Room | undefined
  private store!: PlayerStore
  private player!: Player
  private walker: WorldWalker | undefined
  private reporter!: PositionReporter
  private remote!: RemoteFarmers
  private interactions!: Interactions
  private bubbles!: ActionBubbles
  private pan!: CameraPan
  private hud!: FarmHud
  private farmerPin!: FarmerPin
  private bag!: BagPanel
  private gifts!: GiftFlow
  private toast!: Toast
  private occlusion!: OcclusionFade
  private farmerGhost!: FarmerGhost
  private lighting!: WorldLighting
  private shadows!: GroundShadows
  private audio!: GameAudio
  /** Set once the room let the player up the way out: its closing is then expected. */
  private leaving = false
  private loading!: MapLoading
  private readonly scratch = vec2()

  constructor() {
    super(SCENE_KEY.mine)
  }

  create(): void {
    this.leaving = false
    this.walker = undefined
    this.loading = new MapLoading(this)
    void this.connect()
  }

  /** Joins a floor's room, then lays that floor's map behind the loading hen; without the server it tries again. */
  private async connect(): Promise<void> {
    const loading = this.loading
    let room: Room | undefined
    let sync: ClockSync | undefined
    let arrival: Arrival
    let clock: GameClock
    try {
      const joined = await joinMineRoom(devMineRequest(window.location.search))
      // The server says the player is not in the mine (e.g. they went up in another tab).
      if (joined.onMap) {
        this.scene.start(sceneOfMap(joined.onMap))
        return
      }
      loading.reached('joined')
      room = joined.room
      clock = new GameClock()
      sync = new ClockSync(room, clock)
      const [me, first] = await Promise.all([ownFarmer(room), waitForDoc(room)])
      const state = room.state as MineStateView
      const rocks = [...(state.rocks?.entries() ?? [])].map(([id, rock]) => ({ ...rock, id: Number(id) }))
      arrival = { doc: first, x: me.x, y: me.y, look: parseLook(me.look), floor: state.floor || 1, rocks }
    } catch (error) {
      sync?.stop()
      void room?.leave()
      if (reloadIfOutdated(error, this, loading)) return
      console.error('[mine] could not join the mine room', error)
      loading.offline()
      this.time.delayedCall(RECONNECT_AFTER_MS, () => {
        loading.retrying()
        void this.connect()
      })
      return
    }
    if (!this.scene.isActive()) {
      sync.stop()
      void room.leave()
      return
    }
    loading.reached('doc')
    this.room = room
    sync.seed(arrival.doc.serverTime)
    this.store = new PlayerStore(arrival.doc.doc, clock)
    room.onLeave(() => this.onConnectionLost())
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      sync.stop()
      void room.leave()
      this.room = undefined
    })
    this.build(arrival)
    loading.built()
    await this.player.ready.catch((error: unknown) => console.error('[mine] the farmer could not be dressed', error))
    if (!this.scene.isActive()) return
    loading.finish(
      () => {
        showNameCard(this, mineFloorName(this.floor))
        this.hud.arrived()
      },
      () => this.audio.play(SOUND.mapReady),
    )
  }

  private onConnectionLost(): void {
    if (this.leaving || !this.scene.isActive()) return
    this.time.delayedCall(RECONNECT_AFTER_MS, () => this.scene.restart())
  }

  /** The floor's map, read from its band's Tiled file, with the room's rocks standing on it as pieces. */
  private layFloor(arrival: Arrival): { key: string; ground: Ground } {
    this.floor = arrival.floor
    const key = mineMapKey(mineMapFileOfFloor(this.floor))
    const tiled = this.cache.tilemap.get(key).data as TiledMap
    const map = loadTiledMap(tiled)
    const tileset = new GroundTileset(this.cache.json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData)
    const problems: string[] = []
    const ground = readGround(tiled, tileset, problems)
    if (problems.length > 0) throw new Error(`mine ground:\n- ${problems.join('\n- ')}`)
    const now = this.store.now()
    const rocks: MapPiece[] = arrival.rocks.map((rock) => ({
      id: MINE_ROCK_PIECE_FIRST_ID + rock.id,
      piece: isMineRockBroken(this.store.doc, this.floor, rock, now)
        ? MINE_BROKEN_ROCK_FRAME
        : MINE_ROCK_FRAME[rock.ore],
      position: vec2(rock.x, rock.y),
      footprint: [],
    }))
    this.map = { ...map, pieces: [...map.pieces, ...rocks] }
    return { key, ground }
  }

  private build(arrival: Arrival): void {
    const room = this.room!
    const { key, ground } = this.layFloor(arrival)
    new GroundLayer(this, key, ground, GROUND_TILESET_TEXTURE_KEY)
    const { images: pieceImages, shadows } = createPieceLayer(this, this.map, worldBoundsOf(this.map))
    this.shadows = shadows
    this.lighting = new WorldLighting(this, litGroundOfMap(this.map), MINE_LIGHT_MINUTE, [mineLightOfFloor(this.floor)])
    this.lighting.addPieceLights(pieceImages)
    this.addDaylightDownTheWayIn()
    this.player = new Player(this, vec2(arrival.x, arrival.y), this.map.collision, arrival.look)
    this.lighting.carry(this.player.sprite)
    this.occlusion = new OcclusionFade(pieceImages, pieceCoversPoint, new OcclusionCutout(this))
    this.farmerGhost = new FarmerGhost(this, this.player.sprite)
    this.remote = new RemoteFarmers(this, room)
    this.reporter = new PositionReporter(room)
    onRoomMessage<CorrectMessage>(room, FARM_MSG.correct, (at) => {
      this.reporter.corrected(at)
      this.player.placeAt(at.x, at.y)
    })
    this.interactions = new Interactions(this.map, pieceImages)
    this.bubbles = new ActionBubbles(this, {
      onChoose: (choice) => this.onAction(choice),
      topInset: () => this.hud.bottom,
    })
    this.audio = new GameAudio(this)
    this.audio.load(MINE_UI_SOUNDS)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.audio.stopAll())
    if (!this.textures.exists(PAPER_PANEL_KEY)) createPaperPanelTexture(this, PAPER_PANEL_KEY)
    this.gifts = new GiftFlow({
      scene: this,
      bag: () => this.bag,
      doc: () => this.store.doc,
      now: () => this.store.now(),
      toast: () => this.toast,
      play: (id) => this.audio.play(id),
    })
    this.hud = new FarmHud(this, this.store, {
      playerName: () => ownFarmerName(this.room),
      play: (id, semitones) => this.audio.play(id, semitones),
      onMenuOpen: () => {
        this.bag.close()
        this.bubbles.close()
      },
      visit: (farm) => startFarmVisit(this, farm),
      gift: (name) => this.gifts.start(name),
      canGift: () => this.gifts.canGift(),
    })
    this.bag = new BagPanel(this, [createBagView(this.store.doc)], (id) => this.audio.play(id))
    this.toast = new Toast(this)
    listenForFriends(
      this,
      room,
      (text, icon) => this.hud.notify(this.toast, text, icon),
      (id) => this.audio.play(id),
      () => this.bag.pulseButton(),
    )
    // A gift (#195) changes the doc outside the mine's own answers: the room sends it again.
    onRoomMessage<DocMessage>(room, FARM_MSG.doc, (message) => {
      Object.assign(this.store.doc, message.doc)
      this.store.changed()
    })
    this.time.addEvent({
      delay: FARM_REFRESH_MS,
      loop: true,
      callback: () => this.hud.updateEnergy(this.store.now()),
    })

    const keyboard = this.input.keyboard ? new KeyboardDirection(this.input.keyboard) : undefined
    this.walker = new WorldWalker(this, this.player, this.map.collision, keyboard)
    this.walker.snapCamera()
    const walker = this.walker
    this.farmerPin = new FarmerPin(
      this,
      this.player.sprite,
      () => ({ top: this.hud.bottom, bottom: this.bag.buttonTop }),
      () => {
        this.audio.play(SOUND.tap)
        walker.recentre()
      },
    )
    this.pan = new CameraPan(
      this,
      (over) => !this.startsOnUi(over),
      () => {
        this.walker?.stopFollowing()
        this.bubbles.close()
      },
      (dx, dy) => this.walker?.panBy(dx, dy),
    )
    const onResize = (size: Phaser.Structs.Size) => this.cameras.main.setSize(size.width, size.height)
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, onResize))
    if (this.input.keyboard) {
      for (const name of ACTION_KEYS) this.input.keyboard.addKey(name).on('down', () => this.openNearest())
    }
    listenForTaps(this, (worldX, worldY, over) => this.onTap(worldX, worldY, over))

    new DebugOverlay(this, this.map)
    exposeWorldDebugApi(this.game, this, {
      player: this.player,
      bubbles: this.bubbles,
      walkTo: (u, v) => this.walker?.walkTo(u, v) ?? false,
      otherPlayers: () => this.remote.names,
      lighting: () => this.lighting.state(),
      bagCell: (index) => this.bag.cellCentre(index),
      bagTab: (index) => this.bag.tabCentre(index),
    })
  }

  /** Only the first floor is near enough the surface: a little daylight falls round the hole the farmer came down. */
  private addDaylightDownTheWayIn(): void {
    if (this.floor !== 1) return
    for (const door of this.map.doors) {
      const centre = doorCentre(door)
      const world = tileToWorld(centre.x, centre.y, this.scratch)
      this.lighting.addLight(world.x, world.y, 'shaftDaylight')
    }
  }

  override update(_time: number, deltaMs: number): void {
    if (!this.room || !this.walker) return
    try {
      this.step(deltaMs)
    } catch (error) {
      reportClientError(error)
    }
  }

  private step(deltaMs: number): void {
    this.walker!.update(deltaMs)
    this.farmerPin.update(this.time.now)
    this.reporter.report(this.player.position, this.player.facing, this.player.isMoving)
    this.remote.update()
    this.occlusion.update(deltaMs, this.player.sprite.x, this.player.sprite.y)
    this.farmerGhost.update(this.occlusion.hidingFarmer)
    this.lighting.update(this.store.now())
    // The clock keeps the real Brasília hour underground; only the light stays fixed.
    this.hud.updateClock(brazilMinuteOfDay(this.store.now()))
    this.shadows.update(MINE_LIGHT_MINUTE)
  }

  private startsOnUi(over: readonly Phaser.GameObjects.GameObject[]): boolean {
    return over.some(
      (o) =>
        this.bubbles.owns(o) || this.hud.owns(o) || this.bag.owns(o) || this.gifts.owns(o) || this.farmerPin.owns(o),
    )
  }

  /** A tap opens bubbles where it landed, "walk" first; a drag that panned is not a tap. */
  private onTap(worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): void {
    if (this.pan.consumedGesture || this.startsOnUi(over)) return
    if (this.bag.isOpen) {
      this.bag.close()
      return
    }
    if (this.hud.isMenuOpen) {
      this.hud.closeMenu()
      return
    }
    if (this.bubbles.isOpen) {
      this.bubbles.close()
      return
    }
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
    if (choice.action === ACTION.walk) this.walker?.walkTo(choice.tile.x, choice.tile.y)
    else if (choice.action === ACTION.travel) this.goThrough(doorOfTarget(this.map, choice.target))
  }

  /** The way up: walk into the hole, the room lets the player through, the village opens. */
  private goThrough(door: MapDoor | undefined): void {
    const room = this.room
    if (!door || !room || !this.walker) return
    const centre = doorCentre(door)
    this.walker.walkTo(centre.x, centre.y, () => {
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
