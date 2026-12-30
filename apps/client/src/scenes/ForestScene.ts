import {
  FOREST_NAME,
  ForestGround,
  isTreeSeedId,
  TREE_SEED,
  type TreeSeedId,
  MAP_ID,
  type TiledMap,
  doorAt,
  doorCentre,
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
import { treeSeedOptions } from '../farm/seedBag'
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
import { musicAt } from '../audio/PlaceSoundscape'
import { WeatherSounds } from '../audio/WeatherSounds'
import { SceneChores } from '../chores/SceneChores'
import { GROUND_TILESET_INFO_KEY, GROUND_TILESET_TEXTURE_KEY } from '../constants/assets'
import { BOARDED_MOUTH_SOUND, FOREST_MUSIC, SOUND } from '../constants/audio'
import { SKETCH_SOUNDS } from '../constants/rainSketch'
import { FARM_REFRESH_MS } from '../constants/farm'

import { ACTION_KEYS } from '../constants/input'
import { ACTION } from '../constants/interaction'
import { isWildAction, type WildAction } from '../constants/wilds'
import { watchMapRoom, type ConnectionWatch } from '../net/watchMapRoom'
import { RECONNECT_AFTER_MS } from '../constants/net'
import { SCENE_KEY } from '../constants/scenes'
import { SHOP_TEXT } from '../constants/shop'
import { TRAIL_UI_SOUNDS } from '../constants/trail'
import { PAPER_PANEL_KEY } from '../constants/ui'
import { DebugOverlay } from '../debug/DebugOverlay'
import { DEBUG_HOUR, DEBUG_SKY } from '../debug/debugFlags'
import { reportClientError } from '../debug/errorReporter'
import { exposeWorldDebugApi } from '../debug/worldDebugApi'
import { Player } from '../entities/Player'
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
import { joinForestRoom } from '../net/joinRoom'
import { onRoomMessage } from '../net/onRoomMessage'
import { reloadIfJoinRequiresEntry } from '../net/outdatedClient'
import { ownFarmer } from '../net/ownFarmer'
import { ownFarmerName } from '../net/ownFarmerName'
import { parseLook } from '../net/parseLook'
import { PositionReporter } from '../net/PositionReporter'
import { requestTravel } from '../net/requestTravel'
import { waitForDoc } from '../net/roomLoad'
import { GameClock } from '../state/GameClock'
import { PlayerStore } from '../state/PlayerStore'
import { forestCyclesOf, RemoteFarmers } from '../net/RemoteFarmers'
import { showPlaceSign } from '../ui/PlaceSign'
import { MineMouth } from '../forest/MineMouth'
import { MinePin } from '../forest/MinePin'
import { ForestSign } from '../forest/ForestSign'
import { ForestPlanting } from '../forest/ForestPlanting'
import { ForestWork, FOREST_SOUNDS } from '../forest/ForestWork'
import { VillagePin } from '../trail/VillagePin'
import { BagPanel, type BagView } from '../ui/BagPanel'
import { FarmHud } from '../ui/FarmHud'
import { FarmerPin } from '../ui/FarmerPin'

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
import { SkyWatch } from '../world/SkyWatch'
import { doorOfTarget, fadeToMap, sceneOfMap } from '../world/travel'
import { litGroundOfMap, worldBoundsOf } from '../world/worldBounds'
import { WATER_KINDS } from '../constants/water'
import { PaintedWater } from '../world/water/PaintedWater'
import { Weather } from '../world/Weather'
import { WorldLighting } from '../world/WorldLighting'
import { WorldWalker } from '../world/WorldWalker'
import { SceneVoice } from '../voice/SceneVoice'
interface Arrival {
  doc: DocMessage
  x: number
  y: number
  look: CharacterLook
}

export class ForestScene extends Phaser.Scene {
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
  /** A Lavra's mouth in the clearing past the bridge: boarded or open. */
  private mineMouth!: MineMouth
  private villagePin: VillagePin | undefined
  private minePin: MinePin | undefined
  private bag!: BagPanel
  private gear!: GearSwitch
  private meals?: MealTime
  private reactions?: SceneReactions
  private levelUp!: LevelUpCelebration
  private gifts!: GiftFlow
  private toast!: Toast
  private occlusion!: OcclusionFade
  private farmerGhost!: FarmerGhost
  private lighting!: WorldLighting
  private water: PaintedWater | undefined
  /** The sky over the hill (#304), heard from the moment the seat is taken. */
  private sky: SkyWatch | undefined
  private weather!: Weather
  private weatherSounds!: WeatherSounds
  /** Everybody's feet: no lightning falls on them. */
  private readonly feet: Vec2[] = []
  private shadows!: GroundShadows
  private audio!: GameAudio
  private remote!: RemoteFarmers
  private voice!: SceneVoice
  private work!: ForestWork
  private planting: ForestPlanting | undefined
  /** What the bubbles last opened on. */
  private tapped: Interactable | undefined
  /** What the farmer was told to do on the hill, in order. */
  private queue: SceneChores | undefined
  private horses: SceneHorses | undefined
  private sign!: ForestSign
  /** Set once the room let the player through a door: its closing is then expected. */
  private leaving = false
  private loading!: MapLoading
  private arrived = false

  constructor() {
    super(SCENE_KEY.morro)
  }

  create(data?: { splash?: MapSplash }): void {
    this.connection = undefined
    this.leaving = false
    this.arrived = false
    this.walker = undefined
    this.meals = undefined
    this.planting = undefined
    this.tapped = undefined
    this.queue = undefined
    this.horses = undefined
    this.loading = new MapLoading(this, data?.splash)
    void this.connect()
  }

  /** Joins the shared forest room, then lays the hill behind the loading hen. */
  private async connect(): Promise<void> {
    const loading = this.loading
    let room: Room | undefined
    let sync: ClockSync | undefined
    let arrival: Arrival
    let clock: GameClock
    try {
      const joined = await joinForestRoom()
      // The server says the player is not on the forest (e.g. they went home in another tab).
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
      console.error('[morro] could not join the forest room', error)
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
        this.arrived = true
        showPlaceSign(this, 'morro', FOREST_NAME)
        this.hud.arrived()
      },
      () => this.audio.play(SOUND.mapReady),
    )
  }

  private build(arrival: Arrival): void {
    const room = this.room!
    const tiled = this.cache.tilemap.get(MAP_ID.morro).data as TiledMap
    this.map = loadTiledMap(tiled)
    const tileset = new GroundTileset(this.cache.json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData)
    const problems: string[] = []
    const ground = readGround(tiled, tileset, problems)
    if (problems.length > 0) throw new Error(problems.join('\n'))
    const home = this.map.doors.find((door) => door.targetMap === MAP_ID.village)
    const groundLayer = new GroundLayer(this, MAP_ID.morro, ground, GROUND_TILESET_TEXTURE_KEY, undefined, home)
    const { images: pieceImages, shadows } = createPieceLayer(this, this.map, worldBoundsOf(this.map))
    this.shadows = shadows
    this.mineMouth = new MineMouth(this, this.map, pieceImages, this.store.doc)
    this.lighting = new WorldLighting(this, litGroundOfMap(this.map, ground), DEBUG_HOUR)
    this.lighting.addPieceLights(pieceImages)
    this.weather = new Weather({
      scene: this,
      sky: this.sky!,
      pieces: pieceImages,
      lighting: this.lighting,
      ground: groundLayer,
    })
    this.water = PaintedWater.over(this, groundLayer, this.lighting, undefined, WATER_KINDS.foul)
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
    this.remote = new RemoteFarmers(this, room, {
      audio: () => this.audio,
      ear: () => this.player.position,
      cyclesOf: forestCyclesOf,
    })
    this.remote.keepNamesOff(this.player)
    this.reporter = new PositionReporter(room)
    onRoomMessage<CorrectMessage>(room, FARM_MSG.correct, (at) => {
      this.reporter.corrected(at)
      this.walker?.putBack(at)
    })
    this.interactions = new Interactions(this.map, pieceImages)
    this.mineMouth.takeTaps(this.interactions)
    this.bubbles = new ActionBubbles(this, {
      onChoose: (choice) => this.onAction(choice),
      onRefuse: ({ target }) => {
        if (this.mineMouth.isMouthTarget(target)) this.refuseAtMouth()
      },
      topInset: () => this.hud.bottom,
    })
    this.audio = new GameAudio(this)
    this.weatherSounds = new WeatherSounds(this, this.audio, this.sky!)
    this.weather.onLightning((distance) => this.weatherSounds.thunder(distance))
    this.audio.load([
      ...TRAIL_UI_SOUNDS,
      ...FOREST_SOUNDS,
      ...SKETCH_SOUNDS,
      BOARDED_MOUTH_SOUND,
      ...WeatherSounds.soundIds(),
    ])
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.audio.stopAll())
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
      causos: { player: this.player, blocked: () => this.sign.sheet.isOpen || this.bag.isOpen },
      playerName: () => ownFarmerName(this.room),
      play: (id, semitones, gain) => this.audio.play(id, semitones, gain),
      onMenuOpen: () => {
        this.bag.close()
        this.bubbles.close()
      },
      gift: (name) => this.gifts.start(name),
    })
    this.hud.updateTheftNews(this.store.now())
    this.bag = new BagPanel(this, [this.bagView()], (id) => this.audio.play(id), this.store)
    this.toast = new Toast(this)
    this.gear = new GearSwitch(room, { store: this.store, bag: this.bag, toast: this.toast, audio: this.audio })
    this.voice = new SceneVoice(this, {
      playerId: this.store.doc.id,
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
    const walker = new WorldWalker(this, this.player, this.map.collision, keyboard, () => this.queue?.chores.clear())
    walker.snapCamera()
    this.walker = walker
    this.farmerPin = new FarmerPin(
      this,
      this.player.sprite,
      () => ({ top: this.hud.bottom, bottom: this.bottomTop }),
      () => {
        this.audio.play(SOUND.tap)
        walker.recentre()
      },
    )
    const feedback = new GameFeedback()
    const space = new ScreenSpace(this, this.map, () => this.player.sprite)
    const labels = new FloatingLabels(this)
    this.levelUp = new LevelUpCelebration(this, {
      now: () => this.store.now(),
      hud: this.hud,
      bag: this.bag,
      audio: this.audio,
      farmerFeet: () => space.toScreen(this.player.sprite),
      hopFarmer: (look) => this.player.hop(look),
      raiseFarmer: (depth) => this.player.setRaised(depth),
      garden: () => undefined,
    })
    new FarmFeel(feedback, {
      flying: new FlyingIcons(this),
      labels,
      stars: new StarReveal(this),
      levelUp: this.levelUp,
      toast: this.toast,
      hud: this.hud,
      bag: this.bag,
      bagFullNote: new BagFullNote(this),
      toolNote: new PaperNote(this, true),
      audio: this.audio,
      screen: () => ({ width: this.scale.width, height: this.scale.height }),
      farmer: () => space.farmerOnScreen(),
      payoutFrom: () => space.payoutFrom(),
      targets: () => space.boxesToScreen(this.queue?.targets ?? []),
    })
    const effects = new WorkEffects(this)
    this.work = new ForestWork(
      this,
      room,
      this.store,
      this.player,
      this.map,
      pieceImages,
      this.shadows,
      this.interactions,
      this.audio,
      this.toast,
      this.reporter,
      feedback,
      space,
      effects,
      this.occlusion,
      new ForestGround(this.map, ground),
      () => this.planting?.groundChanged(),
      this.remote.deeds,
      () => this.visitorBand(),
    )
    const planting = new ForestPlanting({
      scene: this,
      room,
      store: this.store,
      player: this.player,
      walker,
      collision: this.map.collision,
      effects,
      occlusion: this.occlusion,
      audio: this.audio,
      toast: this.toast,
      feedback,
      freeCells: () => this.work.freeCells,
      refusalOf: (cell, sown) => this.work.seedRefusal(cell, sown),
      chores: () => queue.chores,
      send: (cell, seedId) => this.work.plant(cell, seedId),
      refused: (refusal) => this.work.refused(refusal),
    })
    this.planting = planting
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
      area: MAP_ID.morro,
      dropWork: () => this.queue?.chores.clear(),
    })
    const queue: SceneChores = new SceneChores(this, {
      clearing: this.work,
      ground: planting,
      interactions: this.interactions,
      bubbles: this.bubbles,
      walker,
      player: this.player,
      store: this.store,
      audio: this.audio,
      feedback,
      others: this.remote,
      horses: this.horses,
    })
    this.queue = queue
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
      isBusy: () => this.leaving || this.levelUp.shownLevel !== null,
      putWorkDown: () => {
        this.work.update(0, true)
        planting.update(0, true)
      },
    })

    this.sign = new ForestSign(
      this,
      room,
      this.map,
      pieceImages,
      this.interactions,
      () => this.bag.buttonCorner,
      (id) => this.audio.play(id),
      this.store.doc,
    )

    const pinBand = () => ({ top: this.hud.bottom, bottom: this.bottomTop })
    const showPlace = (foot: Vec2) => () => {
      this.audio.play(SOUND.tap)
      walker.lookAt(foot.x, foot.y)
    }
    this.villagePin = undefined
    if (home) {
      const foot = this.footOfDoor(home)
      this.villagePin = new VillagePin(this, foot, [this.farmerPin], pinBand, showPlace(foot))
    }
    this.minePin = undefined
    const mine = this.map.doors.find((door) => door.targetMap === MAP_ID.mine)
    if (mine) {
      const foot = this.footOfDoor(mine)
      this.minePin = new MinePin(this, foot, [this.farmerPin, this.villagePin], pinBand, showPlace(foot))
    }
    this.pan = new CameraPan(
      this,
      (over) => !planting.isHolding && !this.startsOnUi(over),
      () => {
        walker.stopFollowing()
        this.bubbles.close()
      },
      walker,
      (over) => !this.bag.isOpen && !this.sign.sheet.isOpen && !this.hud.isMenuOpen && !this.startsOnUi(over),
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
      bagButton: () => this.bag.buttonCentre(),
      player: this.player,
      bubbles: this.bubbles,
      walkTo: (u, v) => this.walker?.walkTo(u, v) ?? false,
      otherPlayers: () => this.remote.names,
      lighting: () => this.lighting.state(),
      weather: () => this.weather.state(),
      bagCell: (index) => this.bag.cellCentre(index),
      bagTab: (index) => this.bag.tabCentre(index),
      forestRanking: () =>
        this.sign.sheet.isSettled
          ? { tab: this.sign.sheet.openTabIndex, names: this.sign.sheet.shownNames }
          : undefined,
      forestRankingTab: (index) => this.sign.sheet.tabCentre(index),
      queue: () => this.queue,
      forestFreeCells: () => [...this.work.freeCells],
      bagItem: (index) => this.bag.shownEntries()[index]?.itemId,
      forestSeedInHand: () => !!this.planting?.isHolding,
      seedDoneButton: () => this.planting?.doneButtonCentre,
      trailDoors: () =>
        this.map.doors.map((door) => {
          const centre = doorCentre(door)
          return { name: door.name, u: centre.x, v: centre.y }
        }),
    })
  }

  private visitorBand() {
    if (
      !this.arrived ||
      this.leaving ||
      !this.scene.isActive() ||
      !this.input.enabled ||
      this.hud.isMenuOpen ||
      this.bag.isOpen ||
      this.sign.sheet.isOpen ||
      this.gifts.giftPaper.isOpen ||
      this.bubbles.isOpen
    )
      return
    return { top: this.hud.bottom, bottom: this.bottomTop }
  }

  override update(_time: number, deltaMs: number): void {
    if (!this.room || !this.walker) return
    if (this.connection?.blocksPlay) return this.work.hideVisitor()
    try {
      this.step(deltaMs)
    } catch (error) {
      reportClientError(error)
    }
  }

  private step(deltaMs: number): void {
    const isEating = this.meals?.isEating ?? false
    this.work.update(deltaMs, isEating)
    this.planting?.update(deltaMs, isEating)
    this.queue?.update(isEating)
    this.walker!.update(deltaMs, isEating)
    this.farmerPin.update(this.time.now)
    this.villagePin?.update(this.time.now)
    this.minePin?.update(this.time.now)
    if (!this.horses?.movesFarmer) this.reporter.report(this.player.position, this.player.facing, this.player.isMoving)
    this.occlusion.update(deltaMs, this.player.sprite.x, this.player.sprite.y)
    this.farmerGhost.update(this.occlusion.hidingFarmer)
    this.remote.update()
    this.horses?.update(deltaMs)
    this.voice.update(performance.now(), deltaMs)
    this.queue?.pins.update()
    this.remote.updateNames()
    this.feet.length = 1
    this.feet[0] = this.player.sprite
    this.remote.appendFeet(this.feet)
    this.weather.update(deltaMs, this.store.now(), this.lighting.hour.minute, this.feet)
    this.lighting.update(this.store.now())
    this.water?.update(deltaMs, { ...this.lighting.hour, ...this.weather.overWater })
    this.weatherSounds.update(deltaMs, this.store.now(), this.lighting.hour.minute)
    this.hud.updateClock(this.lighting.hour, this.sky)
    this.shadows.update(this.lighting.hour.minute, this.lighting.hour)
    this.audio.playMusic(musicAt(FOREST_MUSIC, this.lighting.hour.minute))
    this.work.ambience(this.lighting.hour.minute)
  }

  /** The middle of a door on the ground, in world px. */
  private footOfDoor(door: MapDoor): Vec2 {
    const centre = doorCentre(door)
    return tileToWorld(centre.x, centre.y, vec2())
  }

  private startsOnUi(over: readonly Phaser.GameObjects.GameObject[]): boolean {
    return over.some(
      (o) =>
        this.bubbles.owns(o) ||
        this.hud.owns(o) ||
        this.bag.owns(o) ||
        this.sign.sheet.owns(o) ||
        this.gifts.owns(o) ||
        this.planting?.owns(o) === true ||
        this.farmerPin.owns(o) ||
        this.villagePin?.owns(o) === true ||
        this.minePin?.owns(o) === true,
    )
  }

  /** A tap opens bubbles where it landed, "walk" first; a drag that panned is not a tap. */
  private onTap(worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): void {
    if (this.meals?.isEating || this.pan.consumedGesture || this.startsOnUi(over)) return
    if (this.bag.isOpen) {
      this.bag.close()
      return
    }
    if (this.sign.sheet.isOpen) {
      this.sign.sheet.close()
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
    if (this.planting?.tap(tile)) return
    const numbered = this.queue?.taps.numberAt(worldX, worldY, over)
    if (numbered) {
      this.showBubbles(numbered)
      return
    }
    if (tile.x < 1 && !doorAt(this.map, tile)) return
    const target = this.interactions.at(tile, over)
    if (target) this.showBubbles(target)
  }

  private showBubbles(target: Interactable): void {
    const offered = this.queue?.taps.offered(target) ?? this.work.actions(target)
    this.tapped = offered
    const [seed, other] = treeSeedOptions(this.store.doc.inventory)
    // One kind of seed leaves nothing to pick: Plantar is that seed already, as on the farm.
    const plant = seed && !other ? { [ACTION.plantTree]: seed } : {}
    this.bubbles.show(offered, {}, { ...this.mineMouth.bubbleLook(offered.target, this.store.doc), ...plant })
    this.audio.play(SOUND.bubbles)
  }

  /** Plantar on a free place: at once, or with more than one kind of tree seed in the Bolsa a bubble for each. */
  private plantAt({ tile, seedId }: ChosenAction): void {
    const seeds = treeSeedOptions(this.store.doc.inventory)
    if (!seedId && seeds.length > 1 && this.tapped) {
      this.bubbles.showSeeds(this.tapped, seeds)
      this.audio.play(SOUND.bubbles)
      return
    }
    const chosen = seedId ?? seeds[0]?.seedId
    const cell = { u: Math.floor(tile.x), v: Math.floor(tile.y) }
    this.planting?.plantAt(cell, isTreeSeedId(chosen) ? chosen : TREE_SEED.id)
  }

  private openNearest(): void {
    if (this.planting?.isHolding || this.meals?.isEating) return
    const target = this.interactions.nearest(this.player.position)
    if (target) this.showBubbles(target)
  }

  private onAction(choice: ChosenAction) {
    const { action, target, tile, pieceId, choreId } = choice
    this.audio.play(SOUND.tap)
    if (this.reactions?.choose(choice) || this.horses?.choose(choice)) return
    if (action === ACTION.plantTree) this.plantAt(choice)
    else if (action === ACTION.dropChore) this.queue?.taps.drop(choreId)
    else if (pieceId !== undefined && isWildAction(action)) this.goClear(pieceId, action)
    else {
      this.queue?.chores.clear()
      if (action === ACTION.walk) this.walker?.walkTo(tile.x, tile.y)
      else if (action === ACTION.travel) this.goThrough(doorOfTarget(this.map, target))
      else if (action === ACTION.forestRanking) this.readSign()
    }
  }

  /** A tree or a stump to chop: at once, or after what he was told before. The view stays where the player taps. */
  private goClear(pieceId: number, action: WildAction): void {
    this.walker?.stopFollowing()
    this.queue?.chores.addWild(pieceId, action)
  }

  /** Where the interface at the bottom of the screen begins: what floats over the world keeps above it. */
  private get bottomTop(): number {
    return Math.min(this.voice.top, this.planting?.chipTop ?? Infinity)
  }

  /** The Bolsa, where the tree seeds are the only ones that can be planted on the hill. */
  private bagView(): BagView {
    const view = createBagView(this.store.doc, {
      equip: (id) => this.gear.equip(id),
      eat: (dish, quality) => this.meals?.eat(dish, quality),
      now: () => this.store.now(),
      whistle: whistleOf(() => this.horses),
    })
    return {
      ...view,
      actionOf: (entry) => {
        const { itemId, pendingLoot } = entry
        return isTreeSeedId(itemId) && !pendingLoot
          ? { label: SHOP_TEXT.plant, run: () => this.holdSeed(itemId) }
          : view.actionOf?.(entry)
      },
    }
  }

  private holdSeed(seedId: TreeSeedId): void {
    if (this.connection?.blocksPlay) return
    this.bag.close()
    this.bubbles.close()
    this.planting?.hold(seedId)
  }

  /** Walks up to the forest sign (#321), then asks for its ranking. */
  private readSign(): void {
    const sign = this.sign.piece
    if (!sign || !this.walker) return
    const arrive = () => {
      this.reporter.report(this.player.position, this.player.facing, false)
      this.bag.close()
      this.sign.read()
    }
    if (!this.walker.walkBeside(sign, arrive)) arrive()
  }

  private refuseAtMouth(): void {
    this.mineMouth.refuse(this.store.doc, this.toast, (id) => this.audio.play(id))
  }

  private goThrough(door: MapDoor | undefined) {
    const room = this.room
    if (!door || !room) return
    const centre = doorCentre(door)
    const goIn = () => {
      this.reporter.report(this.player.position, this.player.facing, false)
      void requestTravel(room, door.name).then((mapId) => {
        if (room !== this.room || !this.scene.isActive()) return
        if (!mapId) {
          if (!this.mineMouth.isMouthDoor(door.name)) return this.audio.play(SOUND.denied)
          return this.refuseAtMouth()
        }
        this.leaving = true
        fadeToMap(this, mapId)
      })
    }
    this.horses?.passDoor(door, () => this.walker?.walkTo(centre.x, centre.y, goIn))
  }
}
