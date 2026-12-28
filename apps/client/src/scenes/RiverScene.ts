import {
  RIVER_NAME,
  RIVER_SPAWN,
  RIVER_WITNESS,
  expectsShoal,
  MAP_ID,
  ZONE_KIND,
  needsFishingLesson,
  type TiledMap,
  doorAt,
  doorCentre,
  FARM_COMMAND,
  FARM_MSG,
  GroundTileset,
  loadTiledMap,
  readGround,
  tileToWorld,
  vec2,
  worldToTile,
  type CharacterLook,
  type CorrectMessage,
  type DocMessage,
  type GameMap,
  type GroundTilesetData,
  type MapDoor,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { FarmFeel } from '../farm/FarmFeel'
import { ScreenSpace } from '../farm/ScreenSpace'
import { GameFeedback } from '../state/GameFeedback'
import { BagFullNote } from '../ui/BagFullNote'
import { PaperNote } from '../ui/kit/PaperNote'
import { FloatingLabels } from '../ui/kit/FloatingLabels'
import { FlyingIcons } from '../ui/kit/FlyingIcons'
import { LevelUpCelebration } from '../ui/levelUp/LevelUpCelebration'
import { StarReveal } from '../ui/StarReveal'
import Phaser from 'phaser'
import { GameAudio } from '../audio/GameAudio'
import { WeatherSounds } from '../audio/WeatherSounds'
import { GROUND_TILESET_INFO_KEY, GROUND_TILESET_TEXTURE_KEY } from '../constants/assets'
import { SOUND } from '../constants/audio'
import { BRIDGE_PIECES } from '../constants/depth'
import { FARM_REFRESH_MS } from '../constants/farm'

import { ACTION_KEYS } from '../constants/input'
import { ACTION } from '../constants/interaction'
import { watchMapRoom, type ConnectionWatch } from '../net/watchMapRoom'
import { RECONNECT_AFTER_MS } from '../constants/net'
import { SCENE_KEY } from '../constants/scenes'
import { TRAIL_UI_SOUNDS } from '../constants/trail'
import { PAPER_PANEL_KEY } from '../constants/ui'
import { DebugOverlay } from '../debug/DebugOverlay'
import { DEBUG_HOUR, DEBUG_SKY } from '../debug/debugFlags'
import { reportClientError } from '../debug/errorReporter'
import { exposeWorldDebugApi } from '../debug/worldDebugApi'
import { heldToolsKey } from '../entities/heldTools'
import { Player } from '../entities/Player'
import { createBagView } from '../farm/bagViews'
import { tellGear } from '../fishing/GearSwitch'
import { CameraPan } from '../input/CameraPan'
import { KeyboardDirection } from '../input/KeyboardDirection'
import { listenForTaps } from '../input/TapToWalk'
import { ActionBubbles } from '../interaction/ActionBubbles'
import type { ChosenAction, Interactable } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { ClockSync } from '../net/ClockSync'
import { listenForFriends } from '../net/FriendNotices'
import { joinRiverRoom } from '../net/joinRoom'
import { onRoomMessage } from '../net/onRoomMessage'
import { reloadIfJoinRequiresEntry } from '../net/outdatedClient'
import { ownFarmer } from '../net/ownFarmer'
import { ownFarmerName } from '../net/ownFarmerName'
import { parseLook } from '../net/parseLook'
import { PositionReporter } from '../net/PositionReporter'
import { sendIfOpen } from '../net/sendIfOpen'
import { requestTravel } from '../net/requestTravel'
import { waitForDoc } from '../net/roomLoad'
import { GameClock } from '../state/GameClock'
import type { PlayerStore } from '../state/PlayerStore'
import { RemoteFarmers, riverCyclesOf } from '../net/RemoteFarmers'
import { showPlaceSign } from '../ui/PlaceSign'
import { CHARACTER_CYCLE } from '../constants/character'
import { ROD } from '../constants/fishing'
import { XpTally } from '../farm/XpTally'
import { FishingLesson } from '../fishing/FishingLesson'
import { FISHING_STATE, FishingSpot, type FishingState } from '../fishing/FishingSpot'
import { goFishing } from '../fishing/goFishing'
import { bobberSpot, fishingStand } from '../fishing/fishingStand'
import { OthersFishing } from '../fishing/OthersFishing'
import { RiverSession } from '../net/RiverSession'
import { HomePin } from '../trail/HomePin'
import { BagPanel } from '../ui/BagPanel'
import { FarmHud } from '../ui/FarmHud'
import { FarmerPin } from '../ui/FarmerPin'

import { GiftFlow } from '../ui/friends/GiftFlow'
import { SceneVoice } from '../voice/SceneVoice'
import { Toast } from '../ui/kit/Toast'
import { MapLoading, type MapSplash } from '../ui/MapLoading'
import { createPaperPanelTexture } from '../ui/paperPanelTexture'
import { bridgeRise } from '../world/bridgeDeck'
import { AmbientLife } from '../world/AmbientLife'
import { showPandoraShoal } from '../world/PandoraShoal'
import { FarmerGhost } from '../world/FarmerGhost'
import { GrassBends } from '../world/GrassBends'
import { GroundLayer } from '../world/GroundLayer'
import type { GroundShadows } from '../world/GroundShadows'
import { OcclusionCutout } from '../world/OcclusionCutout'
import { OcclusionFade } from '../world/OcclusionFade'
import { createPieceLayer } from '../world/PieceLayer'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { SkyWatch } from '../world/SkyWatch'
import { doorOfTarget, fadeToMap, sceneOfMap } from '../world/travel'
import { litGroundOfMap, worldBoundsOf } from '../world/worldBounds'
import { PaintedWater } from '../world/water/PaintedWater'
import { Weather } from '../world/Weather'
import { WorldLighting } from '../world/WorldLighting'
import { WorldWalker } from '../world/WorldWalker'
interface Arrival {
  doc: DocMessage
  x: number
  y: number
  look: CharacterLook
}

/** What the river's bubbles offer: walking, the way home and fishing; its trees, bench and sign are scenery. */
const RIVER_ACTIONS: ReadonlySet<string> = new Set([ACTION.walk, ACTION.travel, ACTION.fish])

/**
 * The Rio da estrada (#275): the public river past the farm's repaired bridge. Everyone on it walks and fishes side
 * by side; the fishing is the farm's own (FishingSpot), on the player's own doc at the public spot, and a fish someone
 * else fights and lands is seen by everyone (OthersFishing). The way back over the bridge leads home.
 */
export class RiverScene extends Phaser.Scene {
  private map!: GameMap
  private connection?: ConnectionWatch
  private room: Room | undefined
  private store!: PlayerStore
  private player!: Player
  private walker: WorldWalker | undefined
  private reporter!: PositionReporter
  private interactions!: Interactions
  private bubbles!: ActionBubbles
  private pan!: CameraPan
  private hud!: FarmHud
  private farmerPin!: FarmerPin
  private homePin: HomePin | undefined
  private bag!: BagPanel
  private gifts!: GiftFlow
  private toast!: Toast
  private occlusion!: OcclusionFade
  private farmerGhost!: FarmerGhost
  private lighting!: WorldLighting
  private water: PaintedWater | undefined
  /** The sky over the river's own cell (#304), heard from the moment the seat is taken. */
  private sky: SkyWatch | undefined
  private weather!: Weather
  private weatherSounds!: WeatherSounds
  private ambient!: AmbientLife
  private grass!: GrassBends
  private readonly grassFeet: Vec2[] = []
  private shadows!: GroundShadows
  private audio!: GameAudio
  private remote!: RemoteFarmers
  private voice!: SceneVoice
  private session!: RiverSession
  private fishing!: FishingSpot
  private othersFishing!: OthersFishing
  /** Set once the room let the player through a door: its closing is then expected. */
  private leaving = false
  private loading!: MapLoading

  constructor() {
    super(SCENE_KEY.river)
  }

  create(data?: { splash?: MapSplash }): void {
    this.connection = undefined
    this.leaving = false
    this.walker = undefined
    this.loading = new MapLoading(this, data?.splash)
    void this.connect()
  }

  /** Joins a copy of the river's room, then lays the river behind the loading hen. */
  private async connect(): Promise<void> {
    const loading = this.loading
    let room: Room | undefined
    let sync: ClockSync | undefined
    let arrival: Arrival
    let clock: GameClock
    try {
      const joined = await joinRiverRoom()
      // The server says the player is not on the river (e.g. they went home in another tab).
      if (joined.onMap) {
        this.scene.start(sceneOfMap(joined.onMap), { splash: loading.splash })
        return
      }
      loading.reached('joined')
      room = joined.room
      this.sky = new SkyWatch(room, DEBUG_SKY)
      clock = new GameClock()
      sync = new ClockSync(room, clock)
      const [me, first] = await Promise.all([ownFarmer(room), waitForDoc(room)])
      arrival = { doc: first, x: me.x, y: me.y, look: parseLook(me.look) }
    } catch (error) {
      sync?.stop()
      void room?.leave()
      if (reloadIfJoinRequiresEntry(error, this, loading)) return
      console.error('[rio] could not join the river room', error)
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
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      sync.stop()
      void room.leave()
      this.room = undefined
    })
    this.build(arrival, clock, sync)
    this.connection = watchMapRoom(this, room, this.toast, () => this.leaving || room !== this.room)
    loading.built(this.connection)
    await this.player.waitForLook(loading)
    if (loading !== this.loading || !this.scene.isActive()) return
    loading.finish(
      () => {
        showPlaceSign(this, 'river', RIVER_NAME)
        this.hud.arrived()
        const bridge = this.map.spawns.get(RIVER_SPAWN.fromFarm)
        if (bridge && expectsShoal(this.store.doc, bridge)) {
          this.audio.load([SOUND.cat])
          showPandoraShoal(this, bridge, this.audio, () => {
            if (!this.bag.isOpen && !this.hud.isMenuOpen && !this.leaving) sendIfOpen(room, RIVER_WITNESS)
          })
        }
      },
      () => this.audio.play(SOUND.mapReady),
    )
  }

  private build(arrival: Arrival, clock: GameClock, sync: ClockSync): void {
    const room = this.room!
    const tiled = this.cache.tilemap.get(MAP_ID.river).data as TiledMap
    this.map = loadTiledMap(tiled)
    const tileset = new GroundTileset(this.cache.json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData)
    const problems: string[] = []
    const ground = readGround(tiled, tileset, problems)
    if (problems.length > 0) throw new Error(problems.join('\n'))
    this.reporter = new PositionReporter(room)
    this.session = new RiverSession(room, clock, sync, this.reporter, arrival.doc, ground)
    this.store = this.session.store
    const home = this.map.doors.find((door) => door.targetMap === MAP_ID.farm)
    const groundLayer = new GroundLayer(this, MAP_ID.river, ground, GROUND_TILESET_TEXTURE_KEY)
    const { images: pieceImages, shadows } = createPieceLayer(this, this.map, worldBoundsOf(this.map))
    this.shadows = shadows
    this.lighting = new WorldLighting(this, litGroundOfMap(this.map, ground), DEBUG_HOUR)
    this.lighting.addPieceLights(pieceImages)
    this.ambient = new AmbientLife(this, pieceImages)
    this.grass = new GrassBends(this, pieceImages)
    this.weather = new Weather({
      scene: this,
      sky: this.sky!,
      pieces: pieceImages,
      lighting: this.lighting,
      grass: this.grass,
      ambient: this.ambient,
      ground: groundLayer,
    })
    this.water = PaintedWater.over(
      this,
      groundLayer,
      this.lighting,
      () => this.fishing?.float ?? this.othersFishing?.float,
    )
    this.player = new Player(
      this,
      vec2(arrival.x, arrival.y),
      this.map.collision,
      arrival.look,
      this.store.doc.tools.tiers,
    )
    this.store.watch(
      (doc) => heldToolsKey(doc.tools.tiers),
      () => this.player.wearTools(this.store.doc.tools.tiers),
    )
    this.lighting.carry(this.player.sprite)
    this.occlusion = new OcclusionFade(pieceImages, pieceCoversPoint, new OcclusionCutout(this))
    this.farmerGhost = new FarmerGhost(this, this.player.sprite)
    this.remote = new RemoteFarmers(this, room, {
      audio: () => this.audio,
      ear: () => this.player.position,
      cyclesOf: riverCyclesOf,
      gestureOf: (id) => this.othersFishing.gestureOf(id),
    })
    this.remote.keepNamesOff(this.player)
    this.player.groundRise = this.remote.groundRise = bridgeRise(this.map)
    onRoomMessage<CorrectMessage>(room, FARM_MSG.correct, (at) => {
      this.reporter.corrected(at)
      this.walker?.putBack(at)
    })
    this.interactions = new Interactions(this.map, pieceImages)
    const bridge = pieceImages[this.map.pieces.findIndex((piece) => BRIDGE_PIECES.has(piece.piece))]
    if (home && bridge) this.interactions.addGate(home, bridge)
    this.bubbles = new ActionBubbles(this, {
      onChoose: (choice) => this.onAction(choice),
      topInset: () => this.hud.bottom,
    })
    this.audio = new GameAudio(this)
    this.weatherSounds = new WeatherSounds(this, this.audio, this.sky!)
    this.weather.onLightning((distance) => this.weatherSounds.thunder(distance))
    this.audio.load([...TRAIL_UI_SOUNDS, SOUND.bobberSplash, ...WeatherSounds.soundIds()])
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
    const fishingBusy = () => !!this.fishing?.ownsTap
    this.hud = new FarmHud(this, this.store, {
      room,
      causos: { player: this.player, blocked: () => this.bag.isOpen },
      panelsBlocked: fishingBusy,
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
      [createBagView(this.store.doc, undefined, (id) => this.equipGear(id))],
      (id) => this.audio.play(id),
      this.store,
      fishingBusy,
    )
    this.toast = new Toast(this)
    this.voice = new SceneVoice(this, {
      room,
      farmers: this.remote,
      hud: this.hud,
      bag: this.bag,
      toast: this.toast,
      audio: this.audio,
    })
    listenForFriends(
      this,
      room,
      (text, icon) => this.hud.notify(this.toast, text, icon),
      (id) => this.audio.play(id),
    )
    this.time.addEvent({
      delay: FARM_REFRESH_MS,
      loop: true,
      callback: () => {
        this.hud.updateEnergy(this.store.now())
        this.hud.updateTheftNews(this.store.now())
      },
    })

    const keyboard = this.input.keyboard ? new KeyboardDirection(this.input.keyboard) : undefined
    this.walker = new WorldWalker(this, this.player, this.map.collision, keyboard, () => this.fishing.cancel())
    this.walker.snapCamera()
    const walker = this.walker
    this.farmerPin = new FarmerPin(
      this,
      this.player.sprite,
      () => ({ top: this.hud.bottom, bottom: this.voice.top }),
      () => {
        this.audio.play(SOUND.tap)
        walker.recentre()
      },
    )
    const feedback = new GameFeedback()
    const space = new ScreenSpace(this, this.map, () => this.player.sprite)
    const labels = new FloatingLabels(this)
    new FarmFeel(feedback, {
      flying: new FlyingIcons(this),
      labels,
      stars: new StarReveal(this),
      levelUp: new LevelUpCelebration(this, {
        now: () => this.store.now(),
        hud: this.hud,
        bag: this.bag,
        audio: this.audio,
        farmerFeet: () => space.toScreen(this.player.sprite),
        hopFarmer: (look) => this.player.hop(look),
        raiseFarmer: (depth) => this.player.setRaised(depth),
        cornerTop: () => this.voice.top,
        garden: () => undefined,
      }),
      toast: this.toast,
      hud: this.hud,
      bag: this.bag,
      bagFullNote: new BagFullNote(this),
      toolNote: new PaperNote(this, true),
      audio: this.audio,
      screen: () => ({ width: this.scale.width, height: this.scale.height }),
      farmer: () => space.farmerOnScreen(),
      payoutFrom: () => space.payoutFrom(),
    })
    const lesson =
      needsFishingLesson(this.store.doc) && this.map.zones.some((zone) => zone.kind === ZONE_KIND.water)
        ? new FishingLesson(
            this,
            this.store.doc.look.body,
            () => this.voice.top,
            (id, pitch) => this.audio.play(id, pitch),
          )
        : undefined
    this.fishing = new FishingSpot(this, this.session, this.toast, {
      lesson,
      closePanels: () => {
        this.bag.close()
        this.hud.closeMenu()
      },
      spent: (energy, at) => feedback.emit('worked', { energy, screenX: at.x, screenY: at.y }),
      hooked: () => sendIfOpen(room, FARM_MSG.hooked),
      rodReady: () => undefined,
      landed: (result, from) => {
        feedback.emit('harvested', { itemId: result.itemId!, qty: 1, screenX: from.x, screenY: from.y })
      },
      play: (id, pitch) => this.audio.play(id, pitch),
      toScreen: (world) => space.toScreen(world),
      noEnergy: () => feedback.emit('noEnergy', {}),
      bagFull: () => {
        const farmer = space.farmerOnScreen()
        feedback.emit('bagFull', { screenX: farmer.x, screenY: farmer.headTop })
      },
      xp: new XpTally(feedback),
      angler: {
        pose: (state) => this.poseAngler(state),
        rodTip: () => this.player.pointOf(ROD.tipPoint),
      },
    })
    this.othersFishing = new OthersFishing({
      scene: this,
      room,
      remote: this.remote,
      now: () => this.store.now(),
      ear: () => this.player.position,
      toScreen: (world) => space.toScreen(world),
      play: (id, semitones, gain) => this.audio.play(id, semitones, gain),
    })
    this.remote.keepNamesOff(this.othersFishing)

    if (home) {
      const gate = doorCentre(home)
      const foot = tileToWorld(gate.x, gate.y, vec2())
      this.homePin = new HomePin(
        this,
        foot,
        this.farmerPin,
        () => ({ top: this.hud.bottom, bottom: this.voice.top }),
        () => {
          this.audio.play(SOUND.tap)
          walker.lookAt(foot.x, foot.y)
        },
      )
    }
    this.pan = new CameraPan(
      this,
      (over) => !this.startsOnUi(over),
      () => {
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
      for (const name of ACTION_KEYS)
        this.input.keyboard
          .addKey(name)
          .on('down', () => (this.fishing.ownsTap ? this.fishing.tap() : this.openNearest()))
    }
    // A fishing tap starts on pointer-down (the fight's beats); its release still belongs to that beat.
    const fishingTaps = new WeakSet<Phaser.Input.Pointer>()
    this.input.on(
      Phaser.Input.Events.POINTER_DOWN,
      (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        fishingTaps.delete(pointer)
        if (!this.fishing.ownsTap) return
        fishingTaps.add(pointer)
        this.fishing.pointerDown(pointer, over, this.startsOnUi(over))
      },
    )
    listenForTaps(this, (worldX, worldY, over, pointer) => {
      if (!fishingTaps.has(pointer)) this.onTap(worldX, worldY, over)
    })

    new DebugOverlay(this, this.map)
    exposeWorldDebugApi(this.game, this, {
      bagPanel: this.bag,
      player: this.player,
      bubbles: this.bubbles,
      riverFishing: () => {
        const into = bobberSpot(this.map, this.player.position)
        const bank = into ? fishingStand(this.map, into, this.player.position) : undefined
        return {
          state: this.fishing.state,
          water: into ? { u: into.x, v: into.y } : null,
          bank: bank ? { u: bank.x, v: bank.y } : null,
          msToTarget: this.fishing.msToTarget(),
          catchText: this.fishing.catchText,
          others: this.othersFishing.shown,
        }
      },
      walkTo: (u, v) => this.walker?.walkTo(u, v) ?? false,
      otherPlayers: () => this.remote.names,
      lighting: () => this.lighting.state(),
      weather: () => this.weather.state(),
      bagCell: (index) => this.bag.cellCentre(index),
      bagTab: (index) => this.bag.tabCentre(index),
      trailDoors: () =>
        this.map.doors.map((door) => {
          const centre = doorCentre(door)
          return { name: door.name, u: centre.x, v: centre.y }
        }),
    })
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
    if (!this.fishing.active) this.walker!.update(deltaMs)
    this.fishing.update(deltaMs, this.bag.isOpen || this.hud.isMenuOpen)
    this.farmerPin.update(this.time.now)
    this.homePin?.update(this.time.now)
    this.reporter.report(this.player.position, this.player.facing, this.player.isMoving)
    this.occlusion.update(deltaMs, this.player.sprite.x, this.player.sprite.y)
    this.farmerGhost.update(this.occlusion.hidingFarmer)
    this.remote.update()
    this.othersFishing.update()
    this.voice.update(performance.now(), deltaMs)
    this.remote.updateNames()
    const feet = this.grassFeet
    feet.length = 1
    feet[0] = this.player.sprite
    this.remote.appendFeet(feet)
    this.grass.update(feet)
    this.weather.update(deltaMs, this.store.now(), this.lighting.hour.minute, feet)
    this.lighting.update(this.store.now())
    this.water?.update(deltaMs, { ...this.lighting.hour, ...this.weather.overWater })
    this.ambient.update(this.lighting.hour, deltaMs)
    this.weatherSounds.update(deltaMs, this.store.now(), this.lighting.hour.minute)
    this.hud.updateClock(this.lighting.hour, this.sky)
    this.shadows.update(this.lighting.hour.minute, this.lighting.hour)
  }

  private startsOnUi(over: readonly Phaser.GameObjects.GameObject[]): boolean {
    return over.some(
      (o) =>
        this.bubbles.owns(o) ||
        this.hud.owns(o) ||
        this.bag.owns(o) ||
        this.gifts.owns(o) ||
        this.farmerPin.owns(o) ||
        this.homePin?.owns(o) === true,
    )
  }

  /** A tap opens bubbles where it landed, "walk" first; a drag that panned is not a tap. */
  private onTap(worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): void {
    if (this.pan.consumedGesture || this.startsOnUi(over) || this.fishing.ownsTap) return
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
    const tile = worldToTile(worldX, worldY, vec2())
    if (tile.x < 1 && !doorAt(this.map, tile)) return
    const target = this.interactions.at(tile, over)
    if (!target) return
    this.showBubbles(target)
  }

  private openNearest(): void {
    const target = this.interactions.nearest(this.player.position)
    if (!target) return
    this.showBubbles(target)
  }

  /** Only walking, the way home and fishing: the scenery has nothing to do here. */
  private showBubbles(target: Interactable): void {
    const actions = target.actions.filter((action) => RIVER_ACTIONS.has(action))
    if (actions.length === 0) return
    this.bubbles.show({ ...target, actions })
    this.audio.play(SOUND.bubbles)
  }

  private onAction(choice: ChosenAction) {
    this.audio.play(SOUND.tap)
    this.fishing.cancel()
    if (choice.action === ACTION.walk) this.walker?.walkTo(choice.tile.x, choice.tile.y)
    else if (choice.action === ACTION.travel) this.goThrough(doorOfTarget(this.map, choice.target))
    else if (choice.action === ACTION.fish) {
      const walker = this.walker
      if (!walker) return
      walker.follow()
      goFishing(
        {
          map: this.map,
          player: this.player,
          fishing: this.fishing,
          denied: () => this.audio.play(SOUND.denied),
          walkTo: (u, v, onArrival) => walker.walkTo(u, v, onArrival),
        },
        choice.tile,
      )
    }
  }

  /** Changes the rod or the bait on the bank: the prediction shows it at once and the room confirms. */
  private equipGear(itemId: string): void {
    const { refusal } = this.session.run({ type: FARM_COMMAND.equipFishingGear, itemId })
    tellGear({ store: this.store, bag: this.bag, toast: this.toast, audio: this.audio }, itemId, !!refusal)
  }

  private poseAngler(state: FishingState): void {
    const player = this.player
    if (state === FISHING_STATE.casting) player.startWorkThen(CHARACTER_CYCLE.cast, CHARACTER_CYCLE.fish)
    else if (state === FISHING_STATE.fighting) player.loopWork(CHARACTER_CYCLE.reel)
    else if (state === FISHING_STATE.reeling) player.loopWork(CHARACTER_CYCLE.fish)
    else if (state === FISHING_STATE.idle) player.endWork()
  }
  private goThrough(door: MapDoor | undefined) {
    const room = this.room
    if (!door || !room) return
    const centre = doorCentre(door)
    this.walker?.walkTo(centre.x, centre.y, () => {
      this.reporter.report(this.player.position, this.player.facing, false)
      void requestTravel(room, door.name).then((mapId) => {
        if (room !== this.room || !this.scene.isActive()) return
        if (!mapId) return this.audio.play(SOUND.denied)
        this.leaving = true
        fadeToMap(this, mapId)
      })
    })
  }
}
