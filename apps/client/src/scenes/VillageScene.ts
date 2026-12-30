import {
  VILLAGE_MSG,
  VILLAGE_NPC,
  isTioOnJob,
  placeClinic,
  brazilMinuteOfDay,
  isVillageOpen,
  danceSpot,
  danceUnlocked,
  equippedRodId,
  doorCentre,
  doorAt,
  MAP_ID,
  FARM_MSG,
  VILLAGE_NPCS,
  npcSpawn,
  VILLAGE_PIECE,
  GroundTileset,
  isDonationAmount,
  fishingBoardOf,
  forgeBoardOf,
  smeltsWaiting,
  orderBoardOf,
  loadTiledMap,
  readGround,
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
  type TiledMap,
  type Vec2,
  isRepairId,
  MAP_SPAWN,
  findPath,
  type VillageNpcId,
  type MapPiece,
  NPC_TALK_REACH_TILES,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import { FountainStory } from '../village/FountainStory'
import { BandstandDance } from '../village/BandstandDance'
import { VillageRestoration } from '../village/VillageRestoration'
import { GameAudio } from '../audio/GameAudio'
import { villageSoundIds } from '../audio/sceneSounds'
import { GROUND_TILESET_INFO_KEY, GROUND_TILESET_TEXTURE_KEY, VILLAGE_MAP_KEY } from '../constants/assets'
import { SOUND, VILLAGE_SOUNDS } from '../constants/audio'
import { PlaceSoundscape } from '../audio/PlaceSoundscape'
import { WeatherSounds } from '../audio/WeatherSounds'
import { FARM_REFRESH_MS } from '../constants/farm'
import { ACTION_KEYS } from '../constants/input'
import {
  ACTION,
  ACTION_LABELS,
  FISHING_BOARD_TARGET,
  FORGE_BOARD_TARGET,
  ORDER_BOARD_TARGET,
} from '../constants/interaction'
import { watchMapRoom, type ConnectionWatch } from '../net/watchMapRoom'
import { RECONNECT_AFTER_MS } from '../constants/net'
import { SCENE_KEY } from '../constants/scenes'
import { PAPER_PANEL_KEY } from '../constants/ui'
import { BUBBLE_ARC_RADIUS } from '../constants/interaction'
import {
  NPC_HOME_PIECE,
  NPC_TALK_OVER_BAG,
  NPC_TALK_STAND_TILES,
  NPC_TARGET_PREFIX,
  NPC_ACTIONS,
} from '../constants/village'
import { VILLAGE_NAME } from '../constants/worldFeel'
import { DebugOverlay } from '../debug/DebugOverlay'
import { reportClientError } from '../debug/errorReporter'
import { exposeWorldDebugApi } from '../debug/worldDebugApi'
import { Player } from '../entities/Player'
import { heldToolsKey } from '../entities/heldTools'
import { SHOP_TEXT } from '../constants/shop'
import { createBagView } from '../farm/bagViews'
import { SceneReactions } from '../reactions/SceneReactions'
import { mapMeals } from '../farm/mapMeals'
import type { MealTime } from '../farm/MealTime'
import { swallowInRoom } from '../farm/swallow'
import { GearSwitch } from '../fishing/GearSwitch'
import { SceneHorses, whistleOf } from '../horses/SceneHorses'
import { GuilhermeStable } from '../village/GuilhermeStable'
import { CameraPan } from '../input/CameraPan'
import { KeyboardDirection } from '../input/KeyboardDirection'
import { listenForTaps } from '../input/TapToWalk'
import { ActionBubbles } from '../interaction/ActionBubbles'
import { bindClinicDoor } from '../world/brejo/ClinicDoor'
import { DOOR_OPEN_MS } from '../constants/interiors'
import type { ChosenAction, Interactable } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { ClockSync } from '../net/ClockSync'
import { joinVillageRoom } from '../net/joinRoom'
import { reloadIfJoinRequiresEntry } from '../net/outdatedClient'
import { listenForFriends } from '../net/FriendNotices'
import { sendIfOpen } from '../net/sendIfOpen'
import { onRoomMessage } from '../net/onRoomMessage'
import { ownFarmerName } from '../net/ownFarmerName'
import { ownFarmer } from '../net/ownFarmer'
import { parseLook } from '../net/parseLook'
import { PositionReporter } from '../net/PositionReporter'
import { RemoteFarmers } from '../net/RemoteFarmers'
import { requestTravel } from '../net/requestTravel'
import { ForestPin } from '../village/ForestPin'
import { TrailPin } from '../village/TrailPin'
import { waitForDoc } from '../net/roomLoad'
import { GameClock } from '../state/GameClock'
import { PlayerStore } from '../state/PlayerStore'
import { BagPanel } from '../ui/BagPanel'
import { MapLoading, type MapSplash } from '../ui/MapLoading'
import { FarmHud } from '../ui/FarmHud'
import { FarmerPin } from '../ui/FarmerPin'
import { GiftFlow } from '../ui/friends/GiftFlow'
import { showPlaceSign } from '../ui/PlaceSign'
import { createPaperPanelTexture } from '../ui/paperPanelTexture'
import { GroundLayer } from '../world/GroundLayer'
import { FarmerGhost } from '../world/FarmerGhost'
import { OcclusionCutout } from '../world/OcclusionCutout'
import { OcclusionFade } from '../world/OcclusionFade'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { pieceNameOf } from '../world/pieceName'
import { GrassBends } from '../world/GrassBends'
import { createPieceLayer } from '../world/PieceLayer'
import type { GroundShadows } from '../world/GroundShadows'
import { doorOfTarget, fadeToMap, sceneOfMap } from '../world/travel'
import { litGroundOfMap, worldBoundsOf } from '../world/worldBounds'
import { WorldWalker } from '../world/WorldWalker'
import { AmbientLife } from '../world/AmbientLife'
import { FountainWater } from '../world/water/FountainWater'
import { WorldLighting } from '../world/WorldLighting'
import { Toast } from '../ui/kit/Toast'
import { FlyingIcons } from '../ui/kit/FlyingIcons'
import { DonationBox } from '../village/DonationBox'
import { LevelUpCelebration } from '../ui/levelUp/LevelUpCelebration'
import { OrderBoard } from '../village/OrderBoard'
import { CidaForge } from '../village/CidaForge'
import { TioCarpentry } from '../village/TioCarpentry'
import { CARPENTRY_FEEL } from '../constants/carpentry'
import { CHAMPIONSHIP_LOOK } from '../constants/championship'
import { ForgeBeat } from '../village/ForgeBeat'
import { SmeltWaiting } from '../village/SmeltWaiting'
import { FORGE_FEEL, FORGE_PIECE } from '../constants/forge'
import { addIcon } from '../ui/icons'
import { ANA_SHOP } from '../constants/anaShop'
import { AnaChampionship } from '../village/AnaChampionship'
import { AnaShop } from '../village/AnaShop'
import { FairStall } from '../village/FairStall'
import { StallTrade } from '../village/StallTrade'
import { PatriciaShop } from '../village/PatriciaShop'
import { LurdinhaStall } from '../village/LurdinhaStall'
import { NpcTalk } from '../village/NpcTalk'
import { type NpcTagContext, VillageNpcFigures } from '../village/VillageNpcFigures'
import { plaqueTexture } from '../village/HangingPlaque'
import { ClosedHomes } from '../village/ClosedHomes'
import { DEBUG_HOUR, DEBUG_SKY } from '../debug/debugFlags'
import { SkyWatch } from '../world/SkyWatch'
import { Weather } from '../world/Weather'
import { SceneVoice } from '../voice/SceneVoice'

/** What the room said on joining: the player's own doc and where they stand. */
interface Arrival {
  doc: DocMessage
  x: number
  y: number
  look: CharacterLook
}

/**
 * Vila do Sino (M4): one village for everyone, in copies of up to 30 players. Online only: the village room decides
 * where each player stands (it checks every step) and lets them out through the gate back to their farm. The HUD and
 * the bag come along from the farm.
 */
export class VillageScene extends Phaser.Scene {
  private map!: GameMap
  private connection?: ConnectionWatch
  private clinic!: ReturnType<typeof bindClinicDoor>
  private room: Room | undefined
  private sync: ClockSync | undefined
  private store!: PlayerStore
  private player!: Player
  private walker: WorldWalker | undefined
  private reporter!: PositionReporter
  private horses: SceneHorses | undefined
  private guilherme!: GuilhermeStable
  private remote!: RemoteFarmers
  private voice!: SceneVoice
  private interactions!: Interactions
  private bubbles!: ActionBubbles
  private pan!: CameraPan
  private hud!: FarmHud
  private farmerPin!: FarmerPin
  private forestPin: ForestPin | undefined
  private trailPin: TrailPin | undefined
  private bag!: BagPanel
  private gear!: GearSwitch
  private meals?: MealTime
  private reactions?: SceneReactions
  private gifts!: GiftFlow
  private occlusion!: OcclusionFade
  private grass!: GrassBends
  private readonly grassFeet: Vec2[] = []
  private farmerGhost!: FarmerGhost
  private lighting!: WorldLighting
  private fountainStory?: FountainStory
  private fountain: FountainWater | undefined
  /** The sky over the village's own cell (#304), heard from the moment the seat is taken. */
  private sky: SkyWatch | undefined
  private weather!: Weather
  private shadows!: GroundShadows
  private ambient!: AmbientLife
  private audio!: GameAudio
  private soundscape!: PlaceSoundscape
  private weatherSounds!: WeatherSounds
  /** Set once the room let the player through the gate: its closing is then expected. */
  private leaving = false
  private loading!: MapLoading
  private npcs!: VillageNpcFigures
  private readonly tagContext: NpcTagContext = {
    player: vec2(),
    talking: undefined,
    bubblesOpen: false,
    hudBottomWorldY: 0,
  }
  private readonly isUp = (npc: VillageNpcId) => this.npcs.isUp(npc)
  private closedHomes!: ClosedHomes
  private talk!: NpcTalk
  private fair?: FairStall
  private patricia!: PatriciaShop
  private stall!: LurdinhaStall
  private fishingShop!: AnaShop
  private championship!: AnaChampionship
  private dance?: BandstandDance
  private restoration!: VillageRestoration
  private donation!: DonationBox
  private forge!: CidaForge
  /** Tio Cedinho's carpentry (#273). */
  private carpentry!: TioCarpentry
  /** The boards by Ana’s and Cida’s doors take orders independently of shop hours. */
  private fishingLamp: Phaser.GameObjects.Image | undefined
  private fishingBoard: Phaser.GameObjects.Image | undefined
  private forgeBoard: Phaser.GameObjects.Image | undefined
  /** The chapel's donation box on the map (#174), where the farmer walks to give. */
  private donationPiece: MapPiece | undefined
  /** The order board on the mural (#194). */
  private orderBoard!: OrderBoard
  private levelUp!: LevelUpCelebration
  private orderBoardPiece: MapPiece | undefined
  private toast!: Toast
  /** The buildings the NPCs go into at night, by their image: a tap there answers while they sleep. */
  private readonly homes = new Map<Phaser.GameObjects.GameObject, VillageNpcId>()
  private readonly scratch = vec2()

  constructor() {
    super(SCENE_KEY.village)
  }

  create(data?: { splash?: MapSplash }): void {
    this.connection = undefined
    this.input.enabled = true
    this.leaving = false
    // Phaser restarts a scene on the same object: the last visit's buildings are gone.
    this.homes.clear()
    this.walker = undefined
    this.meals = undefined
    const tiled = this.cache.tilemap.get(VILLAGE_MAP_KEY).data as TiledMap
    this.map = loadTiledMap(tiled)
    const tileset = new GroundTileset(this.cache.json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData)
    const problems: string[] = []
    const ground = readGround(tiled, tileset, problems)
    if (problems.length > 0) throw new Error(`village ground:\n- ${problems.join('\n- ')}`)
    this.loading = new MapLoading(this, data?.splash)
    void this.connect(ground)
  }

  /** Joins the village room, then builds the village on what it says, behind the loading hen; without the server it tries again. */
  private async connect(ground: Ground): Promise<void> {
    const loading = this.loading
    let room: Room | undefined
    let sync: ClockSync | undefined
    let arrival: Arrival
    let clock: GameClock
    try {
      const joined = await joinVillageRoom()
      // The server says the player is not in the village (e.g. they went home through the gate in another tab).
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
      console.error('[village] could not join the village room', error)
      loading.offline()
      this.time.delayedCall(RECONNECT_AFTER_MS, () => {
        loading.retrying()
        void this.connect(ground)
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
    this.sync = sync
    sync.seed(arrival.doc.serverTime)
    this.store = new PlayerStore(arrival.doc.doc, clock)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      sync.stop()
      void room.leave()
      this.room = undefined
      this.sync = undefined
    })
    placeClinic(this.map)
    this.build(ground, arrival)
    // The shops and the villagers wait for answers that a dropped connection may have taken with it: come in again, at
    // the same spot.
    this.connection = watchMapRoom(this, room, this.toast, () => this.leaving || room !== this.room, true)
    this.clinic = bindClinicDoor(this, this.map, this.interactions)
    loading.built(this.connection)
    await this.player.waitForLook(loading)
    if (loading !== this.loading || !this.scene.isActive()) return
    loading.finish(
      () => {
        showPlaceSign(this, 'village', VILLAGE_NAME)
        this.hud.arrived()
        this.restoration.ready()
        this.fountainStory?.arrive()
      },
      () => this.audio.play(SOUND.mapReady),
    )
  }

  private build(ground: Ground, arrival: Arrival): void {
    const room = this.room!
    const road = this.map.doors.find((door) => door.targetMap === MAP_ID.trail)
    const forestRoad = this.map.doors.find((door) => door.targetMap === MAP_ID.morro)
    const groundLayer = new GroundLayer(this, VILLAGE_MAP_KEY, ground, GROUND_TILESET_TEXTURE_KEY, road, forestRoad)
    const { images: pieceImages, shadows } = createPieceLayer(this, this.map, worldBoundsOf(this.map))
    this.shadows = shadows
    this.lighting = new WorldLighting(this, litGroundOfMap(this.map, ground), DEBUG_HOUR)
    this.lighting.addPieceLights(pieceImages)
    this.fountain = FountainWater.in(this, pieceImages)
    this.ambient = new AmbientLife(this, pieceImages)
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
    this.grass = new GrassBends(this, pieceImages)
    this.weather = new Weather({
      scene: this,
      sky: this.sky!,
      pieces: pieceImages,
      lighting: this.lighting,
      ambient: this.ambient,
      ground: groundLayer,
    })
    this.farmerGhost = new FarmerGhost(this, this.player.sprite)
    this.remote = new RemoteFarmers(this, room, {
      audio: () => this.audio,
      ear: () => this.player.position,
    })
    this.remote.keepNamesOff(this.player)
    this.npcs = new VillageNpcFigures(
      this,
      room,
      this.map.spawns.get(npcSpawn('ana', 'posto')),
      (id) => this.audio.play(id),
      (id) => id === VILLAGE_NPC.cedinho && isTioOnJob(this.store.doc, this.store.now()) && !this.carpentry.keepsTio,
    )
    this.remote.keepNamesOff(this.npcs)
    this.closedHomes = new ClosedHomes(this, this.map)
    this.markHomes(pieceImages)
    this.reporter = new PositionReporter(room)
    onRoomMessage<CorrectMessage>(room, FARM_MSG.correct, (at) => {
      this.reporter.corrected(at)
      this.walker?.putBack(at)
    })
    this.interactions = new Interactions(this.map, pieceImages)
    // Village trees and rocks are scenery, just like those along the trail.
    for (const piece of this.map.pieces) if (wildSheetOf(piece.piece)) this.interactions.removePiece(piece.id)
    this.addForgeBoard(pieceImages)
    const board = fishingBoardOf(this.map)
    this.fishingBoard = board ? pieceImages[this.map.pieces.indexOf(board)] : undefined
    this.fishingLamp = undefined
    if (board && this.fishingBoard) {
      this.interactions.addPiece(board, this.fishingBoard, FISHING_BOARD_TARGET)
      const { bracket, boardMark } = ANA_SHOP
      const { x, y } = this.fishingBoard.getCenter()
      const arm = addIcon(this, Math.round(x + bracket.x), Math.round(y + bracket.y), bracket.icon).setDepth(
        this.fishingBoard.depth,
      )
      const badge = addIcon(this, arm.x + boardMark.x, arm.y + boardMark.y, boardMark.icon)
        .setDepth(arm.depth)
        .setInteractive({ pixelPerfect: true })
      this.fishingLamp = badge
      this.lighting.addLight(badge.x, badge.y, 'pufferLamp')
    }
    this.bubbles = new ActionBubbles(this, {
      onChoose: (choice) => this.onAction(choice),
      // Bubbles stay below the HUD (critic 2026-12-11: one landed on the clock).
      topInset: () => this.hud.bottom,
    })
    this.audio = new GameAudio(this)
    this.soundscape = new PlaceSoundscape(this, this.audio, VILLAGE_SOUNDS)
    this.weatherSounds = new WeatherSounds(this, this.audio, this.sky!)
    this.weather.onLightning((distance) => this.weatherSounds.thunder(distance))
    this.audio.load([...villageSoundIds(), SOUND.doorOpen])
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
      causos: {
        player: this.player,
        blocked: () =>
          this.fountainStory?.showing ||
          this.talk.isOpen ||
          this.bag.isOpen ||
          this.restoration.showing ||
          this.orderBoard.isOpen ||
          this.championship.sheet.isOpen ||
          this.donation.isOpen,
      },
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
    // A gift (#195) changes the doc outside the village's own answers: the room sends it again.
    const updateDoc = (doc: DocMessage['doc']) => {
      Object.assign(this.store.doc, doc)
      if (this.dance && !danceUnlocked(this.store.doc)) {
        this.dance.destroy()
        this.dance = undefined
      }
      this.store.changed()
    }
    onRoomMessage<DocMessage>(room, FARM_MSG.doc, ({ doc }) => updateDoc(doc))
    this.talk = new NpcTalk(
      this,
      room,
      this.toast,
      (id, semitones, gain) => this.audio.play(id, semitones, gain),
      () => this.store.doc.look.body,
      () => this.voice.top - NPC_TALK_OVER_BAG,
      (doc) => this.fishingShop.firstCan(doc, this.npcHeadOnScreen('ana')),
      (doc) => {
        updateDoc(doc)
        return () => this.showDance()
      },
    )
    const shop = {
      scene: this,
      room,
      store: this.store,
      bag: this.bag,
      hud: this.hud,
      toast: this.toast,
      audio: this.audio,
    }
    const trade = new StallTrade(shop)
    this.stall = new LurdinhaStall(trade)
    this.patricia = new PatriciaShop(trade, this.talk)
    void this.patricia.load()
    this.guilherme = new GuilhermeStable({
      shop,
      talk: this.talk,
      flying: new FlyingIcons(this),
      head: () => this.npcHeadOnScreen('guilherme'),
      offSaddle: (run) => (this.horses ? this.horses.offSaddle(run) : run()),
    })
    const fairIndex = this.map.pieces.findIndex((piece) => piece.piece === VILLAGE_PIECE.fair)
    const fairImage = pieceImages[fairIndex]
    this.fair = fairImage ? new FairStall(shop, fairImage, this.map.pieces[fairIndex]!) : undefined
    this.fishingShop = new AnaShop({
      ...shop,
      cheer: () => this.npcs.cheerAna(),
      frame: (order) => (order ? this.frameBoard(this.fishingBoard) : this.frameNpc('ana', ANA_SHOP.fromTop)),
      unframe: () => this.walker?.recentre(),
    })
    this.championship = new AnaChampionship({
      scene: this,
      room,
      toast: this.toast,
      play: (id) => this.audio.play(id),
      now: () => this.store.now(),
      corner: () => this.bag.buttonCorner,
    })
    const forgePiece = pieceImages.find((image) => pieceNameOf(image) === FORGE_PIECE)
    const forgeBeat = forgePiece ? new ForgeBeat(this, forgePiece) : undefined
    this.forge = new CidaForge({
      hud: this.hud,
      scene: this,
      room,
      store: this.store,
      bag: this.bag,
      toast: this.toast,
      audio: this.audio,
      flying: new FlyingIcons(this),
      cidaHead: () => this.npcHeadOnScreen('cida'),
      cidaSprite: () => this.npcs.figureOf('cida')?.sprite,
      beat: () => forgeBeat?.play(),
      frameCida: () => this.frameNpc('cida', FORGE_FEEL.cidaFromTop),
      unframe: () => this.walker?.recentre(),
      boardOnScreen: () => this.forgeBoardOnScreen(),
      frameBoard: () => this.frameBoard(this.forgeBoard),
      fireOnScreen: () => (forgeBeat ? this.worldToScreen(forgeBeat.fireAt()) : undefined),
      melt: () => forgeBeat?.melt(),
    })
    if (forgeBeat) {
      new SmeltWaiting(
        this,
        () => forgeBeat.fireAt(),
        () => smeltsWaiting(this.store.doc)[0]?.itemId,
      )
    }
    this.carpentry = new TioCarpentry({
      hud: this.hud,
      scene: this,
      room,
      store: this.store,
      bag: this.bag,
      audio: this.audio,
      flying: new FlyingIcons(this),
      talk: this.talk,
      coinsOnScreen: () => this.hud.coinCentre(),
      frameTio: () => this.frameNpc('cedinho', CARPENTRY_FEEL.tioFromTop),
      unframe: () => this.walker?.recentre(),
      pathOut: () => this.pathOutOfVillage('cedinho'),
      sendTioAway: (path) =>
        this.npcs.sendAway('cedinho', path, CARPENTRY_FEEL.leaveTilesPerSecond, CARPENTRY_FEEL.fadeMs, () => undefined),
    })
    this.donation = this.createDonationBox(pieceImages)
    this.levelUp = this.createLevelUp()
    this.orderBoard = this.createOrderBoard(pieceImages)
    this.time.addEvent({
      delay: FARM_REFRESH_MS,
      loop: true,
      callback: () => {
        const now = this.store.now()
        this.hud.updateEnergy(now)
        this.hud.updateTheftNews(now)
        this.carpentry.refresh(now)
        this.meals?.refresh()
      },
    })

    const keyboard = this.input.keyboard ? new KeyboardDirection(this.input.keyboard) : undefined
    this.walker = new WorldWalker(this, this.player, this.map.collision, keyboard)
    this.walker.snapCamera()
    this.horses = new SceneHorses(this, {
      room,
      store: this.store,
      player: this.player,
      others: this.remote,
      walker: this.walker,
      interactions: this.interactions,
      terrain: ground,
      ground: () => ({ grid: this.map.collision }),
      report: () => this.reporter.tell(this.player.position, this.player.facing),
      audio: this.audio,
      bag: this.bag,
      map: this.map,
      area: MAP_ID.village,
      stable: this.map.spawns.get(npcSpawn('guilherme', 'casa')),
      isByVillager: () => this.npcs.isBySomebody(this.player.position),
    })
    const fountain = this.map.pieces.findIndex((piece) => piece.piece === VILLAGE_PIECE.fountain)
    this.fountainStory =
      fountain < 0
        ? undefined
        : new FountainStory({
            scene: this,
            room,
            store: this.store,
            walker: this.walker,
            audio: this.audio,
            piece: this.map.pieces[fountain]!,
            image: pieceImages[fountain]!,
            band: () => {
              if (
                this.leaving ||
                !this.input.enabled ||
                this.restoration.showing ||
                this.hud.isMenuOpen ||
                this.bag.isOpen ||
                this.orderBoard.isOpen ||
                this.championship.sheet.isOpen ||
                this.donation.isOpen ||
                this.talk.isOpen ||
                this.gifts.giftPaper.isOpen ||
                this.bubbles.isOpen
              )
                return
              return { top: this.hud.bottom, bottom: this.voice.top }
            },
          })
    const walker = this.walker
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
      isBusy: () =>
        this.leaving ||
        this.talk.isOpen ||
        this.restoration.showing ||
        !!this.fountainStory?.showing ||
        this.levelUp.shownLevel !== null,
    })
    this.dance = undefined
    this.showDance()
    this.restoration = new VillageRestoration({
      scene: this,
      room,
      map: this.map,
      images: pieceImages,
      shadows,
      lighting: this.lighting,
      walker,
      audio: this.audio,
      toast: this.toast,
      donation: this.donation,
    })
    const pinBand = () => ({ top: this.hud.bottom, bottom: this.voice.top })
    this.farmerPin = new FarmerPin(this, this.player.sprite, pinBand, () => {
      this.audio.play(SOUND.tap)
      walker.recentre()
    })
    const showRoadEnd = (foot: Vec2) => () => {
      this.audio.play(SOUND.tap)
      walker.lookAtRoadEnd(foot)
    }
    this.forestPin = undefined
    if (forestRoad) {
      const foot = roadEndFoot(forestRoad)
      this.forestPin = new ForestPin(this, foot, this.farmerPin, pinBand, showRoadEnd(foot))
    }
    this.trailPin = undefined
    if (road) {
      const foot = roadEndFoot(road)
      this.trailPin = new TrailPin(this, foot, [this.farmerPin, this.forestPin], pinBand, showRoadEnd(foot))
    }
    this.pan = new CameraPan(
      this,
      (over) => !this.restoration.showing && !this.fountainStory?.showing && !this.startsOnUi(over),
      () => {
        this.walker?.stopFollowing()
        this.bubbles.close()
      },
      this.walker!,
      (over) =>
        !this.restoration.showing &&
        !this.fountainStory?.showing &&
        !this.bag.isOpen &&
        !this.hud.isMenuOpen &&
        !this.startsOnUi(over) &&
        !this.talk.isOpen &&
        !this.donation.isOpen &&
        !this.championship.sheet.isOpen &&
        !this.orderBoard.isOpen,
    )
    const onResize = (size: Phaser.Structs.Size) => {
      this.cameras.main.setSize(size.width, size.height)
    }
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
      npcs: () => this.npcs.drawn(),
      lighting: () => this.lighting.state(),
      weather: () => this.weather.state(),
      donationButton: (amount) => (isDonationAmount(amount) ? this.donation.buttonCentre(amount) : undefined),
      goldenBookButton: () => this.donation.bookButtonCentre(),
      orderDeliverButton: (index) => this.orderBoard.deliverCentre(index),
      forgeButton: () => this.forge.buttonCentre(),
      decoration: (target) => this.carpentry.decorationPoint(target),
      fishingGear: () => ({ rod: equippedRodId(this.store.doc), bait: this.store.doc.fishing.bait }),
      bagItem: (index) => this.bag.shownEntries()[index]?.itemId,
      bagButton: () => this.bag.buttonCentre(),
      repairButton: (repair) => (isRepairId(repair) ? this.carpentry.plankCentre(repair) : undefined),
      reis: () => this.store.doc.wallet.reis,
      npcLine: () => {
        const npc = this.talk.speaking
        const line = this.talk.saying
        return npc && line ? { npc, line } : undefined
      },
      bagCell: (index) => this.bag.cellCentre(index),
      bagTab: (index) => this.bag.tabCentre(index),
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

  /** The invitation and Cedinho's reply lead here until the player has seen the bow. */
  private showDance(): void {
    if (this.dance || this.talk.isOpen || !danceUnlocked(this.store.doc)) return
    const spot = danceSpot(this.map)
    if (spot)
      this.dance = new BandstandDance(this, spot, this.audio, () => {
        this.dance = undefined
        if (this.room && danceUnlocked(this.store.doc)) sendIfOpen(this.room, VILLAGE_MSG.sawBow)
      })
  }

  private step(deltaMs: number): void {
    this.walker!.update(deltaMs, this.restoration.showing || this.fountainStory?.showing || this.meals?.isEating)
    this.farmerPin.update(this.time.now)
    const hidesRoads = this.restoration.showing || this.talk.isOpen || this.fountainStory?.showing
    this.forestPin?.update(this.time.now, hidesRoads)
    this.trailPin?.update(this.time.now, hidesRoads)
    if (!this.horses?.movesFarmer) this.reporter.report(this.player.position, this.player.facing, this.player.isMoving)
    this.remote.update()
    this.horses?.update(deltaMs)
    this.voice.update(performance.now(), deltaMs)
    this.tagContext.player = this.player.position
    this.tagContext.talking = this.talk.speaking
    this.tagContext.bubblesOpen = this.bubbles.isOpen
    this.tagContext.hudBottomWorldY = this.cameras.main.worldView.y + this.hud.bottom / this.cameras.main.zoom
    this.npcs.update(deltaMs, this.tagContext)
    this.remote.updateNames()
    this.closedHomes.update(this.isUp)
    const open = this.clinicOpen()
    this.clinic.update(open)
    if (!open && !this.leaving && this.clinic.selected) this.bubbles.close()
    this.fair?.update()
    this.donation.update()
    this.dance?.update(
      this.player.position,
      !hidesRoads &&
        !this.meals?.isEating &&
        !this.player.isMoving &&
        !this.bag.isOpen &&
        !this.donation.isOpen &&
        !this.orderBoard.isOpen &&
        !this.hud.isMenuOpen &&
        !this.bubbles.isOpen,
      deltaMs,
    )
    this.occlusion.update(deltaMs, this.player.sprite.x, this.player.sprite.y)
    this.farmerGhost.update(this.occlusion.hidingFarmer)
    const feet = this.grassFeet
    feet.length = 1
    feet[0] = this.player.sprite
    this.remote.appendFeet(feet)
    this.npcs.appendFeet(feet)
    this.grass.update(feet)
    this.weather.update(deltaMs, this.store.now(), this.lighting.hour.minute, feet)
    this.lighting.update(this.store.now())
    this.fountainStory?.update(deltaMs, this.lighting.hour.minute, this.sky?.reading?.rainMm ?? 0, this.player.position)
    this.fountain?.update(deltaMs, { ...this.lighting.hour, ...this.weather.overWater })
    this.ambient.update(this.lighting.hour, deltaMs)
    this.soundscape.updateHour(this.lighting.hour.minute)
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
        this.forestPin?.owns(o) === true ||
        this.trailPin?.owns(o) === true ||
        this.talk.owns(o) ||
        this.donation.owns(o) ||
        this.orderBoard.owns(o) ||
        this.championship.sheet.owns(o) ||
        this.levelUp.owns(o),
    )
  }

  /** A tap opens bubbles where it landed, "walk" first; a drag that panned is not a tap. */
  private onTap(worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): void {
    if (
      this.restoration.showing ||
      this.fountainStory?.showing ||
      this.meals?.isEating ||
      this.pan.consumedGesture ||
      this.startsOnUi(over) ||
      this.talk.isOpen
    )
      return
    if (this.bag.isOpen) {
      this.bag.close()
      return
    }
    if (this.donation.isOpen) {
      this.donation.close()
      return
    }
    if (this.championship.sheet.isOpen) {
      this.championship.sheet.close()
      return
    }
    if (this.orderBoard.isOpen) {
      this.orderBoard.close()
      return
    }
    if (this.hud.isMenuOpen) {
      this.hud.closeMenu()
      return
    }
    // A tap beside open bubbles only closes them (Lucas, 2026-12-10): the next tap opens new ones.
    if (this.bubbles.isOpen) {
      this.bubbles.close()
      return
    }
    const tile = worldToTile(worldX, worldY, this.scratch)
    if ((tile.y >= this.map.heightTiles - 1 || tile.x >= this.map.widthTiles - 1) && !doorAt(this.map, tile)) return
    const npc = this.npcs.npcAmong(over)
    if (npc) {
      this.bubbles.show(
        this.npcTarget(npc, tile),
        {},
        {
          [ACTION.forecast]: { caption: { text: ACTION_LABELS.forecast, above: true } },
          [ACTION.tip]: {
            caption: { text: ACTION_LABELS.tip, ...(this.championship.isOn ? CHAMPIONSHIP_LOOK.tipCaption : {}) },
          },
          [ACTION.fishingShop]: { caption: { text: ACTION_LABELS[ACTION.fishingShop] } },
        },
      )
      this.audio.play(SOUND.bubbles)
      return
    }
    if (this.fountainStory?.tap(worldX, worldY, (piece, arrive) => this.goToPiece(piece, arrive))) return
    this.answerIfAsleep(over)
    const lamp = this.fishingLamp && over.includes(this.fishingLamp)
    const target =
      this.fair && over.includes(this.fair.icon)
        ? this.interactions.onPiece(this.fair.piece.id)
        : this.interactions.at(tile, lamp && this.fishingBoard ? [this.fishingBoard] : over)
    if (!target || this.answerIfClinicClosed(target)) return
    this.bubbles.show(
      this.clinic.present(target),
      {},
      { [ACTION.fishingOrder]: { caption: { text: ACTION_LABELS[ACTION.fishingOrder] } } },
    )
    this.audio.play(SOUND.bubbles)
  }

  /** An NPC's bubbles: walk there, talk and any actions specific to that villager. */
  private npcTarget(npc: VillageNpcId, tile: { x: number; y: number }): Interactable {
    const top = this.npcs.figureOf(npc)!.sprite.getTopCenter()
    const actions = [ACTION.walk, ...(NPC_ACTIONS[npc] ?? [ACTION.talk])].filter(
      (action) => action !== ACTION.championship || this.championship.isOn,
    )
    return {
      target: `${NPC_TARGET_PREFIX}${npc}`,
      anchor: vec2(top.x, top.y + BUBBLE_ARC_RADIUS),
      tile: vec2(tile.x, tile.y),
      actions,
      outline: { images: [this.npcs.figureOf(npc)!.sprite] },
    }
  }

  /** Glides the view so an NPC's head stands `fromTop` of the way down the screen (above a trade's papers). */
  private frameNpc(npc: VillageNpcId, fromTop: number): void {
    const sprite = this.npcs.figureOf(npc)?.sprite
    if (!sprite || !this.walker) return
    const camera = this.cameras.main
    const head = sprite.getTopCenter()
    this.walker.lookAt(head.x, head.y + (0.5 - fromTop) * (camera.height / camera.zoom))
  }

  /** An NPC's walk out of the village, towards the farm gate (tiles), from where they stand. */
  private pathOutOfVillage(npc: VillageNpcId): Vec2[] {
    const from = this.npcs.positionOf(npc)
    const gate = this.map.spawns.get(MAP_SPAWN.villageFromFarm)
    return from && gate ? findPath(this.map.collision, from, gate) : []
  }

  /** Screen coordinates of an NPC's head (for flying trade icons and coins). */
  private npcHeadOnScreen(npc: VillageNpcId): { x: number; y: number } | undefined {
    const figure = this.npcs.figureOf(npc)
    if (!figure) return undefined
    const top = figure.sprite.getTopCenter()
    const cam = this.cameras.main
    return { x: (top.x - cam.worldView.x) * cam.zoom, y: (top.y - cam.worldView.y) * cam.zoom }
  }

  /** The NPCs' buildings take taps, so a closed door at night answers. */
  private markHomes(pieceImages: readonly Phaser.GameObjects.Image[]): void {
    this.map.pieces.forEach((piece, index) => {
      const npc = NPC_HOME_PIECE[piece.piece]
      const image = pieceImages[index]
      if (!npc || !image) return
      image.setInteractive({ pixelPerfect: true })
      this.homes.set(image, npc)
      if (npc === 'ana') {
        const sign = ANA_SHOP.lessons
        this.add
          .image(Math.round(image.x + sign.x), Math.round(image.y + sign.y), plaqueTexture(this, 'lessons'))
          .setOrigin(0.5, 0)
          .setDepth(image.depth)
      }
    })
  }

  /** A tap on the home of an NPC who is in for the night: "z z z" from the tapped spot, and when they open. */
  private answerIfAsleep(over: readonly Phaser.GameObjects.GameObject[]): void {
    const npc = over.map((gameObject) => this.homes.get(gameObject)).find((id) => id !== undefined)
    if (!npc || this.npcs.isUp(npc)) return
    this.closedHomes.snore(npc)
    this.talk.asleep()
  }

  private clinicOpen(): boolean {
    return isVillageOpen(brazilMinuteOfDay(this.store.now()))
  }

  private answerIfClinicClosed(target: Interactable): boolean {
    if (!this.clinic.matches(target) || this.clinicOpen()) return false
    this.talk.asleep()
    return true
  }

  private openNearest(): void {
    if (this.restoration.showing || this.meals?.isEating) return
    const target = this.interactions.nearest(this.player.position)
    if (!target || this.answerIfClinicClosed(target)) return
    this.bubbles.show(this.clinic.present(target))
    this.audio.play(SOUND.bubbles)
  }

  private onAction(choice: ChosenAction): void {
    this.audio.play(SOUND.tap)
    if (this.reactions?.choose(choice) || this.horses?.choose(choice)) return
    const npc = choice.target.startsWith(NPC_TARGET_PREFIX) ? choice.target.slice(NPC_TARGET_PREFIX.length) : ''
    if (npc in VILLAGE_NPCS) this.goToNpc(npc as VillageNpcId, choice.action)
    else if (choice.action === ACTION.enter) this.goThrough(this.clinic.door)
    else if (choice.action === ACTION.walk) this.walker?.walkTo(choice.tile.x, choice.tile.y)
    else if (choice.action === ACTION.travel) this.goThrough(doorOfTarget(this.map, choice.target))
    else if (choice.action === ACTION.donate) this.goToPiece(this.donationPiece, () => this.donation.open())
    else if (choice.action === ACTION.orders) this.goToPiece(this.orderBoardPiece, () => this.orderBoard.open())
    else if (choice.action === ACTION.fair) this.goToPiece(this.fair?.piece, () => this.fair?.open())
    else if (choice.action === ACTION.fishingOrder)
      this.goToPiece(fishingBoardOf(this.map), () => this.fishingShop.open(true))
    else if (choice.action === ACTION.forgeOrder) this.goToPiece(forgeBoardOf(this.map), () => this.forge.open('order'))
  }

  /** Walks up beside an NPC (the nearest place to talk to them from), then runs the chosen action. */
  private goToNpc(npc: VillageNpcId, action: ChosenAction['action']): void {
    const at = this.npcs.positionOf(npc)
    if (!at || !this.walker) return
    const arrive = () => {
      if (action === ACTION.walk) return
      // The room judges the reach from where the player stands: report the stop before asking.
      this.reporter.report(this.player.position, this.player.facing, false)
      if (action === ACTION.talk) this.talk.ask({ npc })
      else if (action === ACTION.forecast) this.talk.ask({ npc, forecast: true })
      else if (action === ACTION.tip) this.talk.ask({ npc, tip: true })
      else if (action === ACTION.fishingShop) this.fishingShop.open()
      else if (action === ACTION.championship) this.championship.ask()
      else if (action === ACTION.animalShop) this.patricia.open()
      else if (action === ACTION.stallSell) this.stall.openSell()
      else if (action === ACTION.stallSeeds) this.stall.openSeeds()
      else if (action === ACTION.forge) this.forge.open()
      else if (action === ACTION.repairs) this.carpentry.open()
      else if (action === ACTION.stable) this.guilherme.open()
    }
    if (action === ACTION.stable) void this.guilherme.load()
    const place = { position: at, reach: NPC_TALK_REACH_TILES, gap: NPC_TALK_STAND_TILES }
    if (!this.walker.walkBeside(place, arrive)) arrive()
  }

  /** The chapel's donation box (#174): its paper, fed by the room; the box image rattles on a gift. */
  private createDonationBox(pieceImages: readonly Phaser.GameObjects.Image[]): DonationBox {
    const index = this.map.pieces.findIndex((piece) => piece.piece === VILLAGE_PIECE.donationBox)
    this.donationPiece = this.map.pieces[index]
    const room = this.room!
    return new DonationBox({
      scene: this,
      room,
      store: this.store,
      hud: this.hud,
      toast: this.toast,
      audio: this.audio,
      image: pieceImages[index],
      deeds: this.remote.deeds,
      villageDonated: () => (room.state as { donated?: number }).donated ?? 0,
    })
  }

  /** An order's XP may fill the Nível here: the same show as on the farm. */
  private createLevelUp(): LevelUpCelebration {
    return new LevelUpCelebration(this, {
      now: () => this.store.now(),
      hud: this.hud,
      bag: this.bag,
      audio: this.audio,
      farmerFeet: () => this.worldToScreen(this.player.sprite),
      hopFarmer: (look) => this.player.hop(look),
      raiseFarmer: (depth) => this.player.setRaised(depth),
      garden: () => undefined,
      isFarmerCovered: () => this.orderBoard.isOpen,
    })
  }

  /** The order board on the mural (#194), fed by the room. */
  private createOrderBoard(pieceImages: readonly Phaser.GameObjects.Image[]): OrderBoard {
    // The village's own mural takes the orders bubble; the one at the forge door is the forge's (#171).
    const board = orderBoardOf(this.map)
    const index = board ? this.map.pieces.indexOf(board) : -1
    this.orderBoardPiece = board
    const image = pieceImages[index]
    if (board && image) this.interactions.addPiece(board, image, ORDER_BOARD_TARGET)
    return new OrderBoard({
      scene: this,
      room: this.room!,
      store: this.store,
      hud: this.hud,
      bag: this.bag,
      audio: this.audio,
      levelUp: this.levelUp,
    })
  }

  /**
   * Walks up beside a village piece (the donation box, the mural), then opens it: the room judges the reach from where
   * the farmer stops, so the stop is reported first.
   */
  private goToPiece(piece: MapPiece | undefined, open: () => void): void {
    if (!piece || !this.walker) return
    const arrive = () => {
      this.reporter.report(this.player.position, this.player.facing, false)
      open()
    }
    if (!this.walker.walkBeside(piece, arrive)) arrive()
  }

  /** The board at Dona Cida's door (#171) takes taps for night orders; the village's own mural stays as it is. */
  private addForgeBoard(pieceImages: readonly Phaser.GameObjects.Image[]): void {
    const board = forgeBoardOf(this.map)
    const image = board ? pieceImages[this.map.pieces.indexOf(board)] : undefined
    if (!board || !image) return
    this.forgeBoard = image
    this.interactions.addPiece(board, image, FORGE_BOARD_TARGET)
  }

  /** The board's middle on the screen, where an order's coins and bars go. */
  private forgeBoardOnScreen(): { x: number; y: number } | undefined {
    const board = this.forgeBoard
    return board ? this.worldToScreen(board.getCenter()) : undefined
  }

  private worldToScreen(point: { x: number; y: number }): { x: number; y: number } {
    const cam = this.cameras.main
    return { x: (point.x - cam.worldView.x) * cam.zoom, y: (point.y - cam.worldView.y) * cam.zoom }
  }

  /** Glides the view so the board's top stands where Dona Cida's head does when she forges. */
  private frameBoard(board: Phaser.GameObjects.Image | undefined): void {
    if (!board || !this.walker) return
    const camera = this.cameras.main
    const top = board.getTopCenter()
    this.walker.lookAt(top.x, top.y + (0.5 - FORGE_FEEL.cidaFromTop) * (camera.height / camera.zoom))
  }

  /** The gate home: walk into it, the room lets the player through, the farm opens. */
  private goThrough(door: MapDoor | undefined): void {
    const room = this.room
    if (!door || !room || !this.walker) return
    const centre = doorCentre(door)
    const goIn = () => {
      if (door === this.clinic.door && !this.clinicOpen()) return this.talk.asleep()
      // The room judges where the player stands: report the stop before asking.
      this.reporter.report(this.player.position, this.player.facing, false)
      void requestTravel(room, door.name).then((mapId) => {
        if (!this.scene.isActive()) return
        if (!mapId) return this.audio.play(SOUND.denied)
        this.leaving = true
        if (door === this.clinic.door) {
          this.input.enabled = false
          this.clinic.open()
          this.audio.play(SOUND.doorOpen)
          this.time.delayedCall(DOOR_OPEN_MS, () => fadeToMap(this, mapId))
        } else fadeToMap(this, mapId)
      })
    }
    this.horses?.passDoor(door, () => this.walker?.walkTo(centre.x, centre.y, goIn))
  }
}

/** The end of a road out of the village, where one goes through (world px). */
function roadEndFoot(road: MapDoor): Vec2 {
  const end = doorCentre(road)
  return tileToWorld(end.x, end.y, vec2())
}
