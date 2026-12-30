import {
  buildTrailMap,
  doorAt,
  doorCentre,
  FARM_MSG,
  farmOfGateDoor,
  GroundTileset,
  loadTiledMap,
  MAP_ID,
  readGround,
  TRAIL_GATE_KIND,
  TRAIL_MAP,
  TRAIL_MSG,
  tileToWorld,
  vec2,
  wildSheetOf,
  worldToTile,
  type CharacterLook,
  type CorrectMessage,
  type DocMessage,
  type GameMap,
  type Ground,
  type GroundTilesetData,
  type MapDoor,
  type MapPiece,
  type MapTilesets,
  type TiledMap,
  type TilesetFile,
  type TrailGate,
  type TrailGateMessage,
  type Vec2,
  TRAIL_PIECE,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import { GameAudio } from '../audio/GameAudio'
import { musicAt } from '../audio/PlaceSoundscape'
import { WeatherSounds } from '../audio/WeatherSounds'
import { GROUND_TILESET_INFO_KEY, GROUND_TILESET_TEXTURE_KEY, TRAIL_MAP_KEY, TRAIL_TILESETS } from '../constants/assets'
import { TRAIL_MUSIC, SOUND } from '../constants/audio'
import { FARM_REFRESH_MS } from '../constants/farm'
import { FRIENDS_ICON, FRIENDS_TEXT } from '../constants/friends'
import { ACTION_KEYS } from '../constants/input'
import { ACTION, type ActionId } from '../constants/interaction'
import { watchMapRoom, type ConnectionWatch } from '../net/watchMapRoom'
import { RECONNECT_AFTER_MS } from '../constants/net'
import { SCENE_KEY } from '../constants/scenes'
import { GATE_STALL, GATE_STALL_TEXT } from '../constants/gateStall'
import { PIECE_LIGHTS } from '../constants/lighting'
import { GATE_CLOSED, TRAIL_GATE_BUBBLE_LIFT_PX, TRAIL_UI_SOUNDS } from '../constants/trail'
import { PAPER_PANEL_KEY } from '../constants/ui'
import { DebugOverlay } from '../debug/DebugOverlay'
import { DEBUG_HOUR, DEBUG_SKY } from '../debug/debugFlags'
import { reportClientError } from '../debug/errorReporter'
import { exposeWorldDebugApi } from '../debug/worldDebugApi'
import { Player } from '../entities/Player'
import { SHOP_TEXT } from '../constants/shop'
import { EFFECT } from '../constants/effects'
import { createBagView } from '../farm/bagViews'
import { SceneReactions } from '../reactions/SceneReactions'
import { mapMeals } from '../farm/mapMeals'
import type { MealTime } from '../farm/MealTime'
import { swallowInRoom } from '../farm/swallow'
import { GearSwitch } from '../fishing/GearSwitch'
import { WorkEffects } from '../farm/WorkEffects'
import { SceneHorses, whistleOf } from '../horses/SceneHorses'
import { CameraPan } from '../input/CameraPan'
import { KeyboardDirection } from '../input/KeyboardDirection'
import { listenForTaps } from '../input/TapToWalk'
import { ActionBubbles } from '../interaction/ActionBubbles'
import type { ChosenAction, Interactable } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { ClockSync } from '../net/ClockSync'
import { listenForFriends } from '../net/FriendNotices'
import { joinTrailRoom } from '../net/joinRoom'
import { onRoomMessage } from '../net/onRoomMessage'
import { reloadIfJoinRequiresEntry } from '../net/outdatedClient'
import { RemoteFarmers } from '../net/RemoteFarmers'
import { ownFarmer } from '../net/ownFarmer'
import { ownFarmerName } from '../net/ownFarmerName'
import { parseLook } from '../net/parseLook'
import { PositionReporter } from '../net/PositionReporter'
import { requestTravelReply } from '../net/requestTravel'
import { waitForDoc } from '../net/roomLoad'
import { FriendBook } from '../state/FriendBook'
import { GameClock } from '../state/GameClock'
import { PlayerStore } from '../state/PlayerStore'
import { BiomeSignWatch } from '../trail/BiomeSignWatch'
import { GateDecorations } from '../trail/GateDecorations'
import { GateRaising } from '../trail/GateRaising'
import { GateOpening } from '../trail/GateOpening'
import { GateStalls } from '../trail/GateStalls'
import { GateTags } from '../trail/GateTags'
import { HomePin } from '../trail/HomePin'
import { VillagePin } from '../trail/VillagePin'
import { GATE_BADGE, TrailGateWatch } from '../trail/TrailGateWatch'
import { TrailSkies } from '../trail/TrailSkies'
import { TrailWeather } from '../trail/TrailWeather'
import { BagPanel } from '../ui/BagPanel'
import { FarmHud } from '../ui/FarmHud'
import { FarmerPin } from '../ui/FarmerPin'
import { friendRefusalText } from '../ui/friends/friendRefusal'
import { GiftFlow } from '../ui/friends/GiftFlow'
import { Toast } from '../ui/kit/Toast'
import { MapLoading, type MapSplash } from '../ui/MapLoading'
import { createPaperPanelTexture } from '../ui/paperPanelTexture'
import { FarmerGhost } from '../world/FarmerGhost'
import { GroundLayer } from '../world/GroundLayer'
import type { GroundShadows } from '../world/GroundShadows'
import { OcclusionCutout } from '../world/OcclusionCutout'
import { OcclusionFade } from '../world/OcclusionFade'
import { createPieceLayer } from '../world/PieceLayer'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { doorOfTarget, fadeToMap, sceneOfMap } from '../world/travel'
import { litGroundOfMap, worldBoundsOf } from '../world/worldBounds'
import { ViewCulling } from '../world/ViewCulling'
import { WorldLighting } from '../world/WorldLighting'
import { WorldWalker } from '../world/WorldWalker'
import { SceneVoice } from '../voice/SceneVoice'
import { startFarmVisit } from './farmVisit'

/** What the room said on joining: the player's own doc, where they stand, and the trail's gates as they are to them. */
interface Arrival {
  doc: DocMessage
  x: number
  y: number
  look: CharacterLook
  gates: TrailGate[]
}

/**
 * The trail (#337): the corridor out of every farm gate, built at run time from everyone's gates, the same map the
 * server walks them on. The player's own gate leads home, a friend's lets them in to visit, any other neighbour's only
 * asks to be friends (Lucas 2026-12-18), and the village road leads into Vila do Sino. Everyone on
 * the trail sees and hears each other, friends or not (Lucas 2026-12-23, #671).
 */
export class TrailScene extends Phaser.Scene {
  private map!: GameMap
  private gates: TrailGate[] = []
  private connection?: ConnectionWatch
  private room: Room | undefined
  private store!: PlayerStore
  private player!: Player
  private walker: WorldWalker | undefined
  private reporter!: PositionReporter
  private horses: SceneHorses | undefined
  private interactions!: Interactions
  private bubbles!: ActionBubbles
  private pan!: CameraPan
  private hud!: FarmHud
  private farmerPin!: FarmerPin
  private homePin: HomePin | undefined
  private villagePin!: VillagePin
  private bag!: BagPanel
  private gear!: GearSwitch
  private meals?: MealTime
  private reactions?: SceneReactions
  private gifts!: GiftFlow
  private toast!: Toast
  private occlusion!: OcclusionFade
  private farmerGhost!: FarmerGhost
  private lighting!: WorldLighting
  private shadows!: GroundShadows
  private culling!: ViewCulling
  private remote!: RemoteFarmers
  private voice!: SceneVoice
  private audio!: GameAudio
  private gateTags!: GateTags
  private stalls!: GateStalls
  private gateDecorations!: GateDecorations
  private gateRaising!: GateRaising
  private gateOpening!: GateOpening
  /** Farms whose gate stands or is on its way up: the room may tell of one again. */
  private knownFarms = new Set<string>()
  /** Gates raised between the seat and the map being built, told right on joining. */
  private early: TrailGateMessage[] | undefined
  private gateWatch!: TrailGateWatch
  private openGate?: TrailGate
  /** The sky over each biome stretch, listened to from the moment the room is joined (it tells them on joining). */
  private skies: TrailSkies | undefined
  private weather!: TrailWeather
  /** Everybody's feet: no lightning falls on them. */
  private readonly feet: Vec2[] = []
  private biomeSigns!: BiomeSignWatch
  /** Set once the room let the player through a door: its closing is then expected. */
  private leaving = false
  /** A friend request on its way from a gate: a second tap waits for it. */
  private asking = false
  private loading!: MapLoading

  constructor() {
    super(SCENE_KEY.trail)
  }

  create(data?: { splash?: MapSplash }): void {
    this.connection = undefined
    this.leaving = false
    this.asking = false
    this.walker = undefined
    this.meals = undefined
    this.loading = new MapLoading(this, data?.splash)
    void this.connect()
  }

  /** Joins the trail's room, then lays the map built from its gates behind the loading hen. */
  private async connect(): Promise<void> {
    const loading = this.loading
    let room: Room | undefined
    let sync: ClockSync | undefined
    let arrival: Arrival
    let clock: GameClock
    try {
      const joined = await joinTrailRoom()
      // The server says the player is not on the trail (e.g. they went home in another tab).
      if (joined.onMap) {
        this.scene.start(sceneOfMap(joined.onMap), { splash: loading.splash })
        return
      }
      loading.reached('joined')
      room = joined.room
      this.skies = new TrailSkies(room, DEBUG_SKY)
      this.early = []
      onRoomMessage<TrailGateMessage>(room, TRAIL_MSG.gate, (message) => {
        if (this.early) this.early.push(message)
        else this.raiseGate(message)
      })
      clock = new GameClock()
      sync = new ClockSync(room, clock)
      const [me, first] = await Promise.all([ownFarmer(room), waitForDoc(room)])
      arrival = { doc: first, x: me.x, y: me.y, look: parseLook(me.look), gates: joined.gates ?? [] }
    } catch (error) {
      sync?.stop()
      void room?.leave()
      if (reloadIfJoinRequiresEntry(error, this, loading)) return
      console.error('[trail] could not join the trail room', error)
      loading.offline()
      this.time.delayedCall(RECONNECT_AFTER_MS, () => {
        loading.retrying()
        void this.connect()
      })
      return
    }
    if (loading !== this.loading || !this.scene.isActive()) {
      sync.stop()
      void room.leave()
      return
    }
    loading.reached('doc')
    this.room = room
    sync.seed(arrival.doc.serverTime)
    this.store = new PlayerStore(arrival.doc.doc, clock)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      sync.stop()
      void room.leave()
      this.room = undefined
    })
    this.build(arrival)
    this.connection = watchMapRoom(this, room, this.toast, () => this.leaving || room !== this.room)
    loading.built(this.connection)
    await this.player.waitForLook(loading)
    if (loading !== this.loading || !this.scene.isActive()) return
    loading.finish(
      () => {
        this.biomeSigns.arrived()
        const early = this.early ?? []
        this.early = undefined
        early.forEach(this.raiseGate)
        this.hud.arrived()
      },
      () => this.audio.play(SOUND.mapReady),
    )
  }

  /** The trail's map from the room's gates, with the same builder and tilesets as the server's (shared). */
  private layTrail(gates: readonly TrailGate[]): Ground {
    const { tiled, map, ground } = this.trailOf(gates)
    // The ground layer reads its map from the tilemap cache: the built map goes there, replacing the last trail's.
    if (this.cache.tilemap.exists(TRAIL_MAP_KEY)) this.cache.tilemap.remove(TRAIL_MAP_KEY)
    this.cache.tilemap.add(TRAIL_MAP_KEY, { format: Phaser.Tilemaps.Formats.TILED_JSON, data: tiled })
    this.map = map
    this.gates = [...gates]
    return ground
  }

  private trailOf(gates: readonly TrailGate[]): { tiled: TiledMap; map: GameMap; ground: Ground } {
    const tilesets: MapTilesets = {
      ground: this.cache.json.get(TRAIL_TILESETS.ground.key) as TilesetFile,
      pieces: this.cache.json.get(TRAIL_TILESETS.pieces.key) as TilesetFile,
    }
    const tileset = new GroundTileset(this.cache.json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData)
    const own = gates.find((gate) => gate.kind === TRAIL_GATE_KIND.own)
    const tiled = buildTrailMap(gates, tilesets, tileset, own?.farm)
    const problems: string[] = []
    const ground = readGround(tiled, tileset, problems)
    if (problems.length > 0) throw new Error(`trail ground:\n- ${problems.join('\n- ')}`)
    return { tiled, map: loadTiledMap(tiled), ground }
  }

  /** A farm made while the trail is open: its gate is raised on the lot kept for it, before everyone there (#671). */
  private readonly raiseGate = ({ gate }: TrailGateMessage): void => {
    if (this.knownFarms.has(gate.farm)) return
    this.knownFarms.add(gate.farm)
    this.gateRaising.raise(gate)
  }

  private build(arrival: Arrival): void {
    const room = this.room!
    const ground = this.layTrail(arrival.gates)
    const road = this.map.doors.find((door) => door.name === TRAIL_MAP.villageDoor)!
    const groundLayer = new GroundLayer(this, TRAIL_MAP_KEY, ground, GROUND_TILESET_TEXTURE_KEY, road)
    const { images: pieceImages, shadows } = createPieceLayer(this, this.map, worldBoundsOf(this.map))
    this.shadows = shadows
    this.lighting = new WorldLighting(this, litGroundOfMap(this.map, ground), DEBUG_HOUR)
    this.lighting.addPieceLights(pieceImages)
    this.player = new Player(
      this,
      vec2(arrival.x, arrival.y),
      this.map.collision,
      arrival.look,
      this.store.doc.tools.tiers,
    )
    this.lighting.carry(this.player.sprite)
    this.occlusion = new OcclusionFade(pieceImages, pieceCoversPoint, new OcclusionCutout(this))
    this.farmerGhost = new FarmerGhost(this, this.player.sprite)
    this.culling = new ViewCulling(this, [...pieceImages, ...groundLayer.bankImages])
    this.remote = new RemoteFarmers(this, room, {
      audio: () => this.audio,
      ear: () => this.player.position,
    })
    this.remote.keepNamesOff(this.player)
    this.openGate = undefined
    this.gateWatch = new TrailGateWatch(
      this.gates,
      (gate, actionChanged) => {
        this.gateTags.replace(gate)
        if (actionChanged && this.openGate === gate && this.bubbles.isOpen) this.bubbles.close()
      },
      FriendBook.of(this.game).list.sent,
    )
    this.gateTags = new GateTags(this, this.map, this.gates, (gate) => this.gateWatch.badgeOf(gate))
    this.remote.keepNamesOff(this.gateTags)
    const effects = new WorkEffects(this)
    this.gateRaising = new GateRaising(
      this,
      { map: this.map, ground, groundLayer, images: pieceImages, shadows },
      {
        dust: (at, scale) => effects.playAtPoint(EFFECT.constructionDust, at.x, at.y, scale),
        puff: (at) => effects.playAtPoint(EFFECT.dust, at.x, at.y),
        sparkle: (at, scale) => effects.playAtPoint(EFFECT.sparkle, at.x, at.y, scale),
        play: (id) => this.audio.play(id),
        added: (piece, image, door) => {
          this.occlusion.add(image)
          this.culling.add(image)
          if (door) this.interactions.addGate(door, image)
          else if (piece.piece === TRAIL_PIECE.stall) {
            this.interactions.addPiece(piece, image)
            this.stalls.add(piece, image, this.gates)
          }
        },
        removed: (image) => {
          this.occlusion.remove(image)
          this.culling.remove(image)
        },
        named: (raised) => this.gateTags.add(this.map, [raised]),
      },
      (gate) => {
        this.gates.push(gate)
        return this.trailOf(this.gates)
      },
    )
    this.knownFarms = new Set(this.gates.map(({ farm }) => farm))
    this.biomeSigns = new BiomeSignWatch(
      this,
      this.map,
      this.skies!,
      () => this.lighting.hour,
      (id) => this.audio.play(id),
    )
    this.reporter = new PositionReporter(room)
    onRoomMessage<CorrectMessage>(room, FARM_MSG.correct, (at) => {
      this.reporter.corrected(at)
      this.walker?.putBack(at)
    })
    this.interactions = new Interactions(
      this.map,
      pieceImages,
      (door) => this.doorActionOf(door),
      TRAIL_GATE_BUBBLE_LIFT_PX,
    )
    // The trail's woods and rocks are its walls, nobody's to cut: only its gates and road answer a tap.
    for (const piece of this.map.pieces) if (wildSheetOf(piece.piece)) this.interactions.removePiece(piece.id)
    this.bubbles = new ActionBubbles(this, {
      onChoose: (choice) => this.onAction(choice),
      topInset: () => this.hud.bottom,
    })
    this.audio = new GameAudio(this)
    this.audio.load([...TRAIL_UI_SOUNDS, ...WeatherSounds.soundIds()])
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.audio.stopAll())
    this.weather = new TrailWeather({
      scene: this,
      map: this.map,
      ground: groundLayer,
      pieces: pieceImages,
      lighting: this.lighting,
      audio: this.audio,
      skies: this.skies!,
    })
    if (!this.textures.exists(PAPER_PANEL_KEY)) createPaperPanelTexture(this, PAPER_PANEL_KEY)
    this.gifts = new GiftFlow({
      scene: this,
      bag: () => this.bag,
      doc: () => this.store.doc,
      now: () => this.store.now(),
      hud: () => this.hud,
      toast: () => this.toast,
      play: (id) => this.audio.play(id),
    })
    this.hud = new FarmHud(this, this.store, {
      room,
      causos: { player: this.player, blocked: () => this.bag.isOpen },
      playerName: () => ownFarmerName(this.room),
      play: (id, semitones, gain) => this.audio.play(id, semitones, gain),
      onMenuOpen: () => {
        this.bag.close()
        this.bubbles.close()
      },
      gift: (name) => this.gifts.start(name),
    })
    this.hud.updateTheftNews(this.store.now())
    this.bag = new BagPanel(
      this,
      [
        createBagView(this.store.doc, {
          equip: (id) => this.gear.equip(id),
          eat: (dish, quality) => this.meals?.eat(dish, quality),
          now: () => this.store.now(),
          onLockedSeed: (level, seedId) => this.toast.show(SHOP_TEXT.plantLocked(level), seedId),
          whistle: whistleOf(() => this.horses),
        }),
      ],
      (id) => this.audio.play(id),
      this.store,
    )
    this.toast = new Toast(this)
    this.gear = new GearSwitch(room, { store: this.store, bag: this.bag, toast: this.toast, audio: this.audio })
    this.stalls = new GateStalls({
      scene: this,
      room,
      map: this.map,
      store: this.store,
      bag: this.bag,
      hud: this.hud,
      toast: this.toast,
      audio: this.audio,
      light: (lamp) => this.lighting.carryLights(lamp, PIECE_LIGHTS[GATE_STALL.pieces.lamp]!),
      lists: { added: (image) => this.culling.add(image), removed: (image) => this.culling.remove(image) },
    })
    this.remote.keepNamesOff(this.stalls)
    this.gateDecorations = new GateDecorations({
      scene: this,
      room,
      map: this.map,
      gates: () => this.gates,
      lighting: this.lighting,
      audio: this.audio,
      shadows,
      interactions: this.interactions,
      lists: {
        added: (image) => {
          this.occlusion.add(image)
          this.culling.add(image)
        },
        removed: (image) => {
          this.occlusion.remove(image)
          this.culling.remove(image)
        },
      },
    })
    this.map.pieces.forEach((piece, index) => this.stalls.add(piece, pieceImages[index]!, this.gates))
    this.voice = new SceneVoice(this, {
      playerId: this.store.doc.id,
      room,
      farmers: this.remote,
      hud: this.hud,
      bag: this.bag,
      toast: this.toast,
      audio: this.audio,
    })
    const stopWatching = FriendBook.of(this.game).watch(this.gateWatch.friendsChanged)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stopWatching()
      this.gateWatch.destroy()
    })
    listenForFriends(
      this,
      room,
      (text, icon) => this.hud.notify(this.toast, text, icon),
      (id) => this.audio.play(id),
    )
    // A gift (#195) or a reconnect: the room sends the doc again.
    onRoomMessage<DocMessage>(room, FARM_MSG.doc, (message) => {
      Object.assign(this.store.doc, message.doc)
      this.store.changed()
    })
    this.time.addEvent({
      delay: FARM_REFRESH_MS,
      loop: true,
      callback: () => {
        this.hud.updateEnergy(this.store.now())
        this.hud.updateTheftNews(this.store.now())
        this.meals?.refresh()
      },
    })

    const keyboard = this.input.keyboard ? new KeyboardDirection(this.input.keyboard) : undefined
    this.walker = new WorldWalker(this, this.player, this.map.collision, keyboard, () => this.gateOpening.cancel())
    this.walker.snapCamera()
    const walker = this.walker
    this.horses = new SceneHorses(this, {
      room,
      store: this.store,
      player: this.player,
      others: this.remote,
      walker,
      interactions: this.interactions,
      terrain: ground,
      ground: () => ({ grid: this.map.collision }),
      report: () => this.reporter.tell(this.player.position, this.player.facing),
      audio: this.audio,
      bag: this.bag,
      map: this.map,
      area: MAP_ID.trail,
    })
    this.reactions = new SceneReactions(this, {
      room,
      player: this.player,
      others: this.remote,
      interactions: this.interactions,
      bubbles: this.bubbles,
      audio: () => this.audio,
    })
    this.meals = mapMeals({
      scene: this,
      map: this.map,
      swallow: swallowInRoom(room, this.store),
      store: this.store,
      player: this.player,
      walker,
      audio: this.audio,
      hud: this.hud,
      bag: this.bag,
      toast: this.toast,
      horses: this.horses,
      isBusy: () => this.leaving,
    })
    this.gateOpening = new GateOpening(
      this,
      walker,
      () => this.hud.bottom,
      (target) => this.openBubbles(target),
    )
    const pinBand = () => ({ top: this.hud.bottom, bottom: this.voice.top })
    this.farmerPin = new FarmerPin(this, this.player.sprite, pinBand, () => {
      this.audio.play(SOUND.tap)
      walker.recentre()
    })
    const showPlace = (foot: Vec2) => () => {
      this.audio.play(SOUND.tap)
      walker.lookAt(foot.x, foot.y)
    }
    const home = this.map.doors.find((door) => this.gateOfDoor(door.name)?.kind === TRAIL_GATE_KIND.own)
    this.homePin = undefined
    if (home) {
      const gate = doorCentre(home)
      const foot = tileToWorld(gate.x, gate.y, vec2())
      this.homePin = new HomePin(this, foot, this.farmerPin, pinBand, showPlace(foot))
    }
    const roadEnd = doorCentre(road)
    const roadEndFoot = tileToWorld(roadEnd.x, roadEnd.y, vec2())
    this.villagePin = new VillagePin(this, roadEndFoot, [this.farmerPin, this.homePin], pinBand, () => {
      this.audio.play(SOUND.tap)
      walker.lookAtRoadEnd(roadEndFoot)
    })
    this.pan = new CameraPan(
      this,
      (over) => !this.startsOnUi(over),
      () => {
        this.gateOpening.cancel()
        this.walker?.stopFollowing()
        this.bubbles.close()
      },
      this.walker!,
      (over) => !this.bag.isOpen && !this.hud.isMenuOpen && !this.startsOnUi(over),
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
      bagPanel: this.bag,
      player: this.player,
      bubbles: this.bubbles,
      walkTo: (u, v) => this.walker?.walkTo(u, v) ?? false,
      otherPlayers: () => this.remote.names,
      lighting: () => this.lighting.state(),
      bagCell: (index) => this.bag.cellCentre(index),
      bagTab: (index) => this.bag.tabCentre(index),
      trailDoors: () =>
        this.map.doors.map((door) => {
          const centre = doorCentre(door)
          return { name: door.name, u: centre.x, v: centre.y }
        }),
      gateStalls: () => this.stalls.shown(),
      gateDecorations: () => this.gateDecorations.shown(),
      reis: () => this.store.doc.wallet.reis,
      stallCoin: () => this.stalls.coinAt(),
      gatePlaques: () => this.gateTags.shownPlaques,
      biomeSign: () => this.biomeSigns.shown,
      weather: () => this.weather.state(),
    })
  }

  /** What a gate offers: home, the village, a friend's farm to visit, or only a friend request (anyone else's). */
  private doorActionOf(door: MapDoor): ActionId {
    const gate = this.gateOfDoor(door.name)
    if (!gate || gate.kind === TRAIL_GATE_KIND.own) return ACTION.travel
    if (gate.kind !== TRAIL_GATE_KIND.neighbour) return ACTION.visit
    return this.gateWatch.badgeOf(gate) === GATE_BADGE.waiting ? ACTION.friendWaiting : ACTION.befriend
  }

  private gateOfDoor(doorName: string): TrailGate | undefined {
    const farm = farmOfGateDoor(doorName)
    return farm === null ? undefined : this.gates.find((gate) => gate.farm === farm)
  }

  override update(_time: number, deltaMs: number): void {
    if (!this.room || !this.walker || this.connection?.blocksPlay) return
    try {
      this.step(deltaMs)
    } catch (error) {
      reportClientError(error)
    }
  }

  private step(deltaMs: number): void {
    this.walker!.update(deltaMs, this.meals?.isEating)
    this.gateOpening.update()
    this.culling.update()
    this.remote.update()
    this.horses?.update(deltaMs)
    this.voice.update(performance.now(), deltaMs)
    this.farmerPin.update(this.time.now)
    this.homePin?.update(this.time.now)
    this.villagePin.update(this.time.now)
    if (!this.horses?.movesFarmer) this.reporter.report(this.player.position, this.player.facing, this.player.isMoving)
    this.occlusion.update(deltaMs, this.player.sprite.x, this.player.sprite.y)
    this.farmerGhost.update(this.occlusion.hidingFarmer)
    const keepClear = [this.homePin, this.villagePin].flatMap((pin) => pin?.centre() ?? [])
    this.gateTags.update(
      this.player.position,
      this.bubbles.isOpen,
      this.time.now,
      this.gateWatch.approach,
      keepClear,
      this.stalls.boxesIn(this.cameras.main.worldView),
      this.hud.bottom,
    )
    this.stalls.update()
    this.remote.updateNames()
    this.biomeSigns.update(this.player.position, this.time.now)
    this.feet.length = 1
    this.feet[0] = this.player.sprite
    this.remote.appendFeet(this.feet)
    this.weather.update(deltaMs, this.player.position.x, this.store.now(), this.feet)
    this.lighting.update(this.store.now())
    this.gateDecorations.update(deltaMs, this.store.now(), this.player.position, this.weather.seen)
    this.gateDecorations.greet(deltaMs, this.feet)
    this.audio.playMusic(musicAt(TRAIL_MUSIC, this.lighting.hour.minute))
    this.hud.updateClock(this.lighting.hour, this.weather.sky)
    this.shadows.update(this.lighting.hour.minute, this.lighting.hour)
  }

  private startsOnUi(over: readonly Phaser.GameObjects.GameObject[]): boolean {
    return over.some(
      (o) =>
        this.bubbles.owns(o) ||
        this.hud.owns(o) ||
        this.bag.owns(o) ||
        this.gifts.owns(o) ||
        this.stalls.owns(o) ||
        this.farmerPin.owns(o) ||
        this.homePin?.owns(o) === true ||
        this.villagePin.owns(o),
    )
  }

  /** A tap opens bubbles where it landed, "walk" first; a drag that panned is not a tap. */
  private onTap(worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): void {
    if (this.meals?.isEating || this.pan.consumedGesture || this.startsOnUi(over)) return
    this.gateOpening.cancel()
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
    if (this.stalls.isCoinAt(worldX, worldY)) return this.collectSales()
    const named = this.gateTags.doorAt(worldX, worldY)
    if (named) {
      this.gateOpening.open(named, this.interactions.gateTarget(named))
      return
    }
    const tile = worldToTile(worldX, worldY, vec2())
    // Outside the threshold, the last row is empty space beyond the bank.
    if (tile.y >= this.map.heightTiles - 1 && !doorAt(this.map, tile)) return
    const target = this.interactions.at(tile, over)
    if (target) this.openBubbles(target)
  }

  private openNearest(): void {
    if (this.meals?.isEating) return
    this.gateOpening.cancel()
    const target = this.interactions.nearest(this.player.position)
    if (target) this.openBubbles(target)
  }

  private openBubbles(target: Interactable): void {
    this.showActions(target)
    this.audio.play(SOUND.bubbles)
  }

  private showActions(target: Interactable): void {
    const door = doorOfTarget(this.map, target.target)
    this.openGate = door && this.gateOfDoor(door.name)
    const badge = this.openGate && this.gateWatch.badgeOf(this.openGate)
    if (this.openGate && badge === GATE_BADGE.closed) this.closedGate(this.openGate)
    const closedStall = this.stalls.closedOwner(target.pieceId)
    if (closedStall !== undefined) this.hud.notify(this.toast, GATE_STALL_TEXT.closed(closedStall), GATE_STALL.icon)
    const nothingToDo = badge === GATE_BADGE.closed || badge === GATE_BADGE.neighbour || closedStall !== undefined
    const { pieceId } = target
    this.bubbles.show({
      ...target,
      ...(nothingToDo && { actions: [ACTION.walk] }),
      onSelection: (selected) => this.stalls.setSelected(selected ? pieceId : undefined),
    })
  }

  /** The coin over the player's own stall: walk there, and the slip of what sold opens. */
  private collectSales(): void {
    this.audio.play(SOUND.tap)
    const stall = this.stalls.ownPiece
    if (stall) this.goToStall(stall, () => this.stalls.collect())
  }

  /** To a place that hides neither the sign nor the goods; else to the nearest one beside it. */
  private goToStall(stall: MapPiece, then: () => void): void {
    const { position } = stall
    const others: Vec2[] = []
    this.remote.appendFeet(others)
    const place = this.stalls.placeAt(stall, others)
    const arrive = () => {
      this.player.face(position.x, position.y)
      this.reporter.report(this.player.position, this.player.facing, false)
      then()
    }
    if (this.walker?.walkTo(place.x, place.y, arrive)) return
    if (!this.walker?.walkBeside(stall, arrive)) arrive()
  }

  private closedGate(gate: TrailGate): void {
    this.hud.notify(this.toast, GATE_CLOSED.notice(gate.owner), FRIENDS_ICON.friends)
  }

  private onAction(choice: ChosenAction): void {
    this.audio.play(SOUND.tap)
    if (this.reactions?.choose(choice) || this.horses?.choose(choice)) return
    const door = doorOfTarget(this.map, choice.target)
    if (choice.action === ACTION.walk) {
      const gate = door && this.gateOfDoor(door.name)
      this.walker?.walkTo(choice.tile.x, choice.tile.y, () => {
        if (gate && this.gateWatch.isClosed(gate)) this.closedGate(gate)
      })
    } else if (choice.action === ACTION.befriend && door) this.befriendAt(door)
    else if (choice.action === ACTION.friendWaiting && this.openGate) void this.tellWaiting(this.openGate)
    else if (choice.action === ACTION.gateStall) {
      const stall = this.stalls.pieceOf(choice.pieceId)
      if (stall) this.goToStall(stall, () => this.stalls.open(stall.id))
    } else if ((choice.action === ACTION.travel || choice.action === ACTION.visit) && door) this.goThrough(door)
  }

  /** Walks to the door; the room lets the player through (home, the village, or a friend's farm to visit). */
  private goThrough(door: MapDoor): void {
    const room = this.room
    if (!room || !this.walker) return
    const gate = this.gateOfDoor(door.name)
    const goIn = () => {
      if (gate && this.gateWatch.isClosed(gate)) return this.closedGate(gate)
      void requestTravelReply(room, door.name).then((reply) => {
        if (this.room !== room || !this.scene.isActive()) return
        if (!reply?.mapId) {
          if (gate && reply?.notFriend) {
            void this.gateWatch.refresh().then(() => {
              if (this.room === room && this.gateWatch.isClosed(gate)) this.closedGate(gate)
            })
          }
          this.audio.play(SOUND.denied)
          return
        }
        this.leaving = true
        if (reply.visit !== undefined) startFarmVisit(this, reply.visit)
        else fadeToMap(this, reply.mapId)
      })
    }
    // A closed gate is only looked at, from the saddle too; a friend's farm is entered on foot.
    const isVisit = gate !== undefined && gate.kind !== TRAIL_GATE_KIND.own && !this.gateWatch.isClosed(gate)
    this.horses?.passDoor(door, () => this.walkToDoor(door, goIn), isVisit)
  }

  /**
   * The gate of a neighbour who is no friend yet (Lucas 2026-12-18): walk up to it and ask its owner to be friends, the same request
   * as the friends sheet's Pedir; going in waits for their yes.
   */
  private befriendAt(door: MapDoor): void {
    const gate = this.gateOfDoor(door.name)
    if (!gate || this.asking) return
    this.walkToDoor(door, () => void this.askFriendship(gate))
  }

  /** A refusal is quiet, so the list is asked for again: a request that is gone turns the plaque back without a word. */
  private async tellWaiting(gate: TrailGate): Promise<void> {
    await FriendBook.of(this.game).refresh()
    if (!this.scene.isActive() || this.gateWatch.badgeOf(gate) !== GATE_BADGE.waiting) return
    this.hud.notify(this.toast, FRIENDS_TEXT.waitingFor(gate.owner), FRIENDS_ICON.request)
  }

  private async askFriendship(gate: TrailGate): Promise<void> {
    const { owner } = gate
    const watch = this.gateWatch
    this.asking = true
    try {
      const current = await watch.refresh()
      if (watch !== this.gateWatch || !this.scene.isActive()) return
      if (watch.isClosed(gate)) return this.closedGate(gate)
      if (gate.kind === TRAIL_GATE_KIND.friend) {
        this.hud.notify(this.toast, FRIENDS_TEXT.alreadyFriends(owner), FRIENDS_ICON.friend)
        return
      }
      if (!current) {
        this.hud.notify(this.toast, FRIENDS_TEXT.offline, FRIENDS_ICON.friends)
        return
      }
      const reply = await FriendBook.of(this.game).request(owner)
      if (!this.scene.isActive()) return
      this.audio.play(SOUND.confirm)
      const text =
        reply.outcome === 'amigos'
          ? FRIENDS_TEXT.alreadyFriends(reply.name)
          : reply.outcome === 'aceito'
            ? FRIENDS_TEXT.nowFriends(reply.name)
            : FRIENDS_TEXT.sentTo(reply.name)
      const icon = reply.outcome === 'enviado' ? FRIENDS_ICON.request : FRIENDS_ICON.friend
      this.hud.notify(this.toast, text, icon)
    } catch (error) {
      if (!this.scene.isActive()) return
      this.audio.play(SOUND.denied)
      this.hud.notify(this.toast, friendRefusalText(error), FRIENDS_ICON.friends)
    } finally {
      this.asking = false
    }
  }

  /** Walks to a step inside the trail from the door's middle (a gate's middle is its two posts), then `then`. */
  private walkToDoor(door: MapDoor, then: () => void): void {
    const centre = doorCentre(door)
    const inside = door.name === TRAIL_MAP.villageDoor ? -1 : 1
    this.walker?.walkTo(centre.x, centre.y + inside, () => {
      this.reporter.report(this.player.position, this.player.facing, false)
      then()
    })
  }
}
