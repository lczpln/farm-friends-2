import { machineCountdown } from '../edit/machineActions'
import { NOTHING_OVERHEAD } from '../chores/pinPose'
import { SceneChores } from '../chores/SceneChores'
import { SceneHorses, whistleOf } from '../horses/SceneHorses'

import { GateInvitation } from '../farm/GateInvitation'
import { Werewolf } from '../farm/Werewolf'
import { Nursery } from '../farm/Nursery'
import { Oven } from '../farm/Oven'
import { DogNameSheet } from '../farm/DogNameSheet'
import { MealTime } from '../farm/MealTime'
import { swallowInSession } from '../farm/swallow'
import { Monjolo } from '../farm/Monjolo'
import { Workbench } from '../farm/Workbench'
import { FarmDecorations } from '../farm/FarmDecorations'
import { FarmInterior } from '../farm/FarmInterior'
import { GateWorkSign } from '../farm/GateWorkSign'
import { stand } from '../edit/MoveView'
import { sendIfOpen } from '../net/sendIfOpen'
import { onRoomMessage } from '../net/onRoomMessage'
import { FRIENDS_TEXT } from '../constants/friends'
import { syncDecorations, syncBuildSite } from '../edit/DecorationLayer'
import { SHOP_TEXT } from '../constants/shop'
import { BAG_FULL_NOTE, COIN_ICON, FEEL } from '../constants/ui'
import { MovePiece } from '../edit/MovePiece'
import {
  type AreaCell,
  BUILD_ID,
  gardenFencePieces,
  isFenceItem,
  SECOND_BICA_ID,
  gardenSizeFor,
  SECOND_GARDEN_SIGN_ID,
  gardenPiece,
  type GardenId,
  type FieldOrigin,
  PIECE_REACH_TILES,
  REPAIRS,
  FARM_MSG,
  invitationReady,
  type BicaRun,
  FARM_COMMAND,
  FARM_REFUSAL,
  isMachineId,
  type MachineId,
  canPlaceHere,
  MAP_ID,
  FARM_PIECE,
  needsFishingLesson,
  ZONE_KIND,
  DEFAULT_SPAWN,
  MAP_SPAWN,
  FOOTPRINT_HALF_SIZE_TILES,
  visitorEntry,
  isLineClear,
  doorCentre,
  FARM_MAP_FILE,
  fieldZoneOrigin,
  GARDEN_START,
  GROUND_TERRAIN,
  type FarmRoomView,
  type Build,
  type FarmerView,
  tileToWorld,
  vec2,
  isBuildingFrame,
  plannedPrice,
  WORKBENCH_FRAME,
  GroundTileset,
  loadTiledMap,
  readGround,
  wildSpotsOf,
  gardenBica,
  gardenFences,
  gardenOrigin,
  moveFieldZone,
  removeStarterSoil,
  withLayout,
  isMovablePiece,
  RARE_ID,
  REPAIR_ID,
  isHouseRenovation,
  parseFarmLayout,
  type FarmLayout,
  worldToTile,
  type FarmMapFile,
  type GameMap,
  type Ground,
  type GroundTilesetData,
  type TiledMap,
  type Vec2,
  isBridgeOpen,
  parseRepairsView,
  repairsView,
  type RepairsView,
  type UsePlace,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import { FarmDebugView } from '../farm/FarmDebugView'
import { dressFarm } from '../farm/farmBiome'
import { FarmWorldLook } from '../farm/FarmWorldLook'
import { FarmMailbox } from '../farm/FarmMailbox'
import { ChestGrowth } from '../farm/ChestGrowth'
import { FarmChest } from '../farm/FarmChest'
import { HouseWork } from '../farm/HouseWork'
import { RepairPieces } from '../farm/RepairPieces'
import { SITE, WorkSite } from '../farm/WorkSite'
import { TagNote } from '../ui/kit/TagNote'
import { ownFarmerName } from '../net/ownFarmerName'
import { PorchJar } from '../jar/PorchJar'
import { FarmUi } from '../farm/FarmUi'
import { FarmSites } from '../farm/FarmSites'
import { SeedCrate } from '../farm/SeedCrate'
import { GardenGate, type GardenSource } from '../farm/GardenGate'
import { FarmThefts } from '../farm/FarmThefts'
import { LuckErrands } from '../farm/LuckErrands'
import { watchLuckIndoors } from '../farm/luckNews'
import { PowderThrow } from '../farm/PowderThrow'
import { luckCounts } from '../ui/luck/luckCounts'
import { TheftErrands } from '../farm/TheftErrands'
import { theftCounts } from '../ui/theft/theftCounts'
import { FarmFence } from '../farm/fence/FarmFence'
import { FarmInput } from '../farm/FarmInput'
import { FarmTouch } from '../farm/FarmTouch'
import { DEPTH } from '../constants/depth'
import { TreeSeedRefusal } from '../farm/TreeSeedRefusal'
import { FarmWorkFlow } from '../farm/FarmWorkFlow'
import { ScreenSpace } from '../farm/ScreenSpace'
import { RECONNECT_AFTER_MS } from '../constants/net'
import { devFarmRequest } from '../net/devFarmRequest'
import { playGateArrival, playGateSwing } from '../farm/GateArrival'
import type { FarmSession } from '../farm/FarmSession'
import { OthersOnFarm } from '../farm/OthersOnFarm'
import { VisitorPlots } from '../farm/VisitorPlots'
import { ConnectionWatch } from '../net/ConnectionWatch'
import { joinFarmRoom } from '../net/joinRoom'
import { reloadIfJoinRequiresEntry } from '../net/outdatedClient'
import { OwnerFarmSession, VisitorFarmSession } from '../net/OnlineFarmSession'
import { farmCyclesOf, RemoteFarmers } from '../net/RemoteFarmers'
import { DaniloOnFarm } from '../farm/DaniloOnFarm'
import { CedinhoTour, SKIP_TOUR_COMMAND } from '../farm/CedinhoTour'
import { MapLoading } from '../ui/MapLoading'
import { playButtonSounds } from '../ui/kit/buttonSounds'
import { ENTRY_MUSIC, FARM_MUSIC, SOUND } from '../constants/audio'
import { LUCK_ICON } from '../constants/luck'
import { farmMapKey, GROUND_TILESET_INFO_KEY, GROUND_TILESET_TEXTURE_KEY } from '../constants/assets'
import { NEST_NOTICE } from '../constants/edit'
import { FARM_REFRESH_MS } from '../constants/farm'
import { WET_SWEEP_MS } from '../constants/weather'
import {} from '../constants/input'
import { SCENE_KEY } from '../constants/scenes'
import { PAPER_PANEL_KEY } from '../constants/ui'
import { DebugOverlay } from '../debug/DebugOverlay'
import { exposeDebugApi } from '../debug/debugApi'
import { reportClientError } from '../debug/errorReporter'
import { Player } from '../entities/Player'
import { heldToolsKey } from '../entities/heldTools'
import { CropLayer } from '../farm/CropLayer'
import { FarmPlots } from '../farm/FarmPlots'
import { WaterOutlines } from '../farm/WaterOutlines'
import { FarmSoundscape } from '../farm/FarmSoundscape'
import type { CameraPan } from '../input/CameraPan'
import {} from '../input/KeyboardDirection'
import {} from '../input/TapToWalk'
import { ActionBubbles } from '../interaction/ActionBubbles'
import { Interactions } from '../interaction/Interactions'
import { SoilPainter } from '../interaction/SoilPainter'
import { TOOL_AREAS } from '../farm/ToolAreas'
import { AreaControl } from '../farm/AreaControl'
import { GameClock } from '../state/GameClock'
import type { PlayerStore } from '../state/PlayerStore'
import { GameFeedback } from '../state/GameFeedback'
import { FarmerPin } from '../ui/FarmerPin'
import { createPaperPanelTexture } from '../ui/paperPanelTexture'
import { WorkQueue } from '../work/WorkQueue'
import { WorkEffects } from '../farm/WorkEffects'
import { FigureComings } from '../net/FigureComings'
import { XpTally } from '../farm/XpTally'
import { NPC_TALK_OVER_BAG } from '../constants/village'
import { OthersFishing } from '../fishing/OthersFishing'
import { FishingLesson } from '../fishing/FishingLesson'
import { FISHING_STATE, FishingSpot, type FishingState } from '../fishing/FishingSpot'
import { CHARACTER_CYCLE } from '../constants/character'
import { CHEST } from '../constants/chest'
import { ROD } from '../constants/fishing'
import { StepDust } from '../farm/StepDust'
import { EFFECT } from '../constants/effects'
import { ACTION, GARDEN_SIGN_TARGET } from '../constants/interaction'
import { bridgeRise } from '../world/bridgeDeck'
import { GroundLayer } from '../world/GroundLayer'
import { SkyWatch } from '../world/SkyWatch'
import { DEBUG_SKY } from '../debug/debugFlags'
import { bicaView } from '../village/CarpentrySheet'
import { REVEAL_MS, revealOf, SCAFFOLD, scaffoldFoot } from '../constants/carpentry'
import { addPieceImage, createPieceLayer } from '../world/PieceLayer'
import { farmPieceArtFrame } from '../world/pieceName'
import type { GroundShadows } from '../world/GroundShadows'
import { FarmClearing } from '../farm/FarmClearing'
import { sceneOfMap } from '../world/travel'
import { exposeWorldDebugApi } from '../debug/worldDebugApi'
import type { WorldWalker } from '../world/WorldWalker'
import { showFarmSign } from '../ui/PlaceSign'
import { worldBoundsOf, type WorldBounds } from '../world/worldBounds'
import type { FarmSceneData } from './entry/entryScreen'
import type { WildStagesView } from '../farm/FarmWilds'
import { releaseEntryArt } from './gameAssets'
import { SceneVoice } from '../voice/SceneVoice'

/**
 * The player's farm: ground, pieces, crops, the walking farmer and their work, the HUD and the bag. Plays through a
 * FarmSession on the farm room: the server decides everything and the scene shows its prediction, with the other
 * players in the room walking around. There is no play without the server.
 */
export class FarmScene extends Phaser.Scene {
  private invitation?: GateInvitation
  private werewolf?: Werewolf
  private interior?: FarmInterior
  get changingPose() {
    return !!this.interior?.changingPose
  }

  get currentArea() {
    return this.interior?.busy ? null : (this.interior?.area ?? MAP_ID.farm)
  }
  private map!: GameMap
  /** The cache key of the farm map variant in play. */
  private mapKey = ''
  private ground!: Ground
  private groundLayer!: GroundLayer
  private player!: Player
  private store!: PlayerStore
  private session: FarmSession | undefined
  /** The garden's fence and the sign by its gate, where the fence's steps are paid (#139). */
  private secondGate?: GardenGate
  /** The decoration fence the owner lays (Lucas 2026-12-28). */
  private fence!: FarmFence
  private secondGarden: FarmLayout['secondGarden']
  private gardenGate: GardenGate | undefined
  private room: Room | undefined
  /** The sky over the farm, as the room tells it (#304); heard from the moment the seat is taken. */
  private sky: SkyWatch | undefined
  private readonly grassFeet: Vec2[] = []
  private decorations?: FarmDecorations
  private remoteFarmers: RemoteFarmers | undefined
  private voice: SceneVoice | undefined
  /** Friends taking from ripe plots (#191), on the farm room only. */
  private thefts: FarmThefts | undefined
  /** Danilo's midnight round, his lines and his note (on the farm room only). */
  private danilo: DaniloOnFarm | undefined
  /** Tio Cedinho's first-day tour (#137), on the owner's farm only. */
  private tour: CedinhoTour | undefined
  /** The mailbox and its letters (#289), on the owner's farm only: visitors see it with its flag down. */
  private mailbox: FarmMailbox | undefined
  /** The jar on the porch with the hours away (#206); a visitor sees it empty. */
  private jar: PorchJar | undefined
  /** The owner's Baú beside the house (#410). */
  private chest: FarmChest | undefined
  private chestGrowth: ChestGrowth | undefined
  private repairPieces: RepairPieces | undefined
  private visitorPlots: VisitorPlots | undefined
  private connection: ConnectionWatch | undefined
  /** The owner's plots (a visitor's farm is drawn by visitorPlots). */
  private plots: FarmPlots | undefined
  private crops!: CropLayer
  private workEffects!: WorkEffects
  private clearing!: FarmClearing
  private interactions!: Interactions
  private bubbles!: ActionBubbles
  private walker!: WorldWalker
  private mover: MovePiece | undefined
  private syncEdit?: () => void
  private waitingAtGate = false
  private pan!: CameraPan
  /** The camera on whole art pixels (follow and pans), so the world never wobbles as it glides. */
  private painter!: SoilPainter
  /** The work area of the hoe and the can on the owner's farm (#401): its pick on the chip and its outline. */
  private areaControl: AreaControl | undefined
  private work!: WorkQueue
  /** Everything the farmer was told to do, one thing after another, its numbers over the farm and its taps. */
  private queue: SceneChores | undefined
  private horses!: SceneHorses
  private farmerPin!: FarmerPin
  private loading!: MapLoading
  /** New on every load: Phaser restarts a scene on the same object, and a bus kept from the load before would still
   * drive that load's destroyed views (the game froze on the next blow after a reload, Lucas 2026-12-12). */
  private feedback!: GameFeedback
  private soundscape!: FarmSoundscape
  private stepDust!: StepDust
  private look!: FarmWorldLook
  /** Fishing at the pond; only on one's own farm. */
  private fishing: FishingSpot | undefined
  private othersFishing: OthersFishing | undefined
  /** The well's piece, which squashes when the can is filled. */
  private well: Phaser.GameObjects.Image | undefined
  private ui!: FarmUi
  private farmInput!: FarmInput
  private dogNameSheet?: DogNameSheet
  private monjolo?: Monjolo
  private nursery?: Nursery
  private oven?: Oven
  private meals?: MealTime
  private bench?: Workbench
  private touch!: FarmTouch
  private sites!: FarmSites
  private workFlow!: FarmWorkFlow
  private space!: ScreenSpace
  /** Holds the simulation step still while scripted checks drag or cut the socket; pointer events still reach the scene. */
  frozen = false
  /** The loading has left and the farm is in play (a visitor's walk in through the gate has begun). */
  mapIn = false
  private entry: FarmSceneData = {}

  constructor() {
    super(SCENE_KEY.farm)
  }

  init(data: FarmSceneData): void {
    this.entry = data
    this.forgetLastRun()
  }

  /**
   * Phaser restarts a scene on the same object, so whatever the last run built only for the owner (their plots, the
   * smelt news, the work area) would outlive it and answer on a friend's farm (#439). Every field that create() sets
   * conditionally is cleared here.
   */
  private forgetLastRun(): void {
    this.mover = undefined
    this.syncEdit = undefined
    this.dogNameSheet = undefined
    this.monjolo = undefined
    this.nursery = undefined
    this.oven = undefined
    this.bench = undefined
    this.waitingAtGate = false
    this.invitation = undefined
    this.werewolf = undefined
    this.interior = undefined
    this.session = undefined
    this.secondGate = undefined
    this.secondGarden = undefined
    this.gardenGate = undefined
    this.room = undefined
    this.decorations = undefined
    this.remoteFarmers = undefined
    this.voice = undefined
    this.thefts = undefined
    this.danilo = undefined
    this.tour = undefined
    this.mailbox = undefined
    this.jar = undefined
    this.chest = undefined
    this.chestGrowth = undefined
    this.visitorPlots = undefined
    this.connection = undefined
    this.plots = undefined
    this.areaControl = undefined
    this.queue = undefined
    this.fishing = undefined
    this.othersFishing = undefined
    this.well = undefined
  }

  create(): void {
    releaseEntryArt(this)
    this.feedback = new GameFeedback()
    this.frozen = false
    this.mapIn = false
    this.loading = new MapLoading(this, this.entry.splash)
    this.loading.enteringFarm()
    void this.connect()
  }

  /** Reads a farm map variant (loaded at boot) and its ground: the server says which one the farm is played on. */
  private loadFarmMap(file: FarmMapFile): void {
    this.mapKey = farmMapKey(file)
    const tiled = this.cache.tilemap.get(this.mapKey).data as TiledMap
    this.map = loadTiledMap(tiled)
    const groundTileset = new GroundTileset(this.cache.json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData)
    const problems: string[] = []
    this.ground = readGround(tiled, groundTileset, problems)
    if (problems.length > 0) throw new Error(`farm ground (${file}):\n- ${problems.join('\n- ')}`)
  }

  /**
   * Takes a seat in the farm room (one's own, or a dev visit), then builds the farm on what it says, behind the loading
   * hen; without the server it says so under her bar and tries again.
   */
  private async connect(): Promise<void> {
    const loading = this.loading
    // The gate on the trail names the farm; otherwise one's own (or a dev build's `?visitar=`).
    const request = this.entry.visit ? { visit: this.entry.visit } : devFarmRequest(window.location.search)
    let visit = request.visit ?? ''
    let resumed = false
    let session: FarmSession
    let room: Room
    try {
      const joined = await joinFarmRoom(request)
      // The server says the player is in the village (they left the game there): open it.
      if (joined.onMap) {
        this.scene.start(sceneOfMap(joined.onMap), { splash: loading.splash })
        return
      }
      loading.reached('joined')
      visit = joined.resumeVisit ?? visit
      resumed = joined.resumeVisit !== undefined
      room = joined.room
      this.sky = new SkyWatch(room, DEBUG_SKY)
      this.loadFarmMap(joined.farmMap ?? FARM_MAP_FILE.plain)
      const clock = new GameClock()
      const wilds = wildSpotsOf(this.map)
      session = visit
        ? await VisitorFarmSession.start(room, clock, this.ground, wilds)
        : await OwnerFarmSession.start(room, clock, this.ground, wilds, fieldZoneOrigin(this.map))
    } catch (error) {
      if (reloadIfJoinRequiresEntry(error, this, loading)) return
      console.error('[farm] could not join the farm room', error)
      loading.offline()
      this.time.delayedCall(RECONNECT_AFTER_MS, () => {
        loading.retrying()
        void this.connect()
      })
      return
    }
    if (loading !== this.loading || !this.scene.isActive()) {
      session.close()
      return
    }
    loading.reached('doc')
    this.room = room
    // Pieces stand where the owner put them (#257): every part built below reads the laid-out map.
    // The scene updates its own pieces on landing. The rules still use the untouched map as drawn.
    const layout = layoutOfFarm(session, room)
    if (visit) removeStarterSoil(session.ground, layout)
    this.secondGarden = layout.secondGarden
    const laid = withLayout(this.map, layout)
    this.map = { ...laid, pieces: laid.pieces.map((piece) => ({ ...piece })) }
    // The server says where a visitor stands: just inside the farm's gate, or where they left the game on this farm.
    const start = visit ? (session.store.doc.steal.visit ?? this.visitorStart()) : session.store.doc.location
    this.build(session, worldBoundsOf(this.map), start)
    this.connection = new ConnectionWatch(
      this,
      room,
      { toast: this.ui.toast, veil: this.ui.veil, takenOver: this.ui.takenOver },
      () => this.onConnectionLost(),
    )
    loading.built(this.connection)
    await this.player.waitForLook(loading)
    if (loading !== this.loading || !this.scene.isActive()) return
    loading.finish(
      () => {
        // Only announce the destination after its room and map are ready.
        if (session.visitedFarm !== null || this.entry.arrived)
          showFarmSign(this, session, visit ? this.store.doc.steal.visit?.area : this.store.doc.location.mapId)
        if (visit && !resumed && !this.waitingAtGate) this.comeInThroughGate()
        this.mapIn = true
        this.danilo?.allowNotes((reis) => this.ui.hud.previewPayment(reis))
        this.ui.hud.arrived()
      },
      () => this.ui.audio.play(SOUND.mapReady),
    )
  }

  /** A visitor walks onto a friend's farm through its gate, which opens with its sound (#168). */
  private comeInThroughGate(): void {
    // The first door is the farm gate leading to the trail.
    const door = this.map.doors[0]
    if (!door) return
    playGateArrival({
      scene: this,
      gates: this.interactions.gatesOf(door.name),
      door,
      entrance: this.farmEntrance(),
      play: (id) => this.ui.audio.play(id),
      walkTo: (u, v) => this.walkTo(u, v),
    })
  }

  /** The farm's entrance, where a farmer back from the village appears (a map without it: its start). */
  private farmEntrance(): Vec2 {
    return this.map.spawns.get(MAP_SPAWN.farmFromVillage) ?? this.map.spawns.get(DEFAULT_SPAWN)!
  }

  /** Where a visitor appears, as the server seats them: just inside the gate, on the way to the entrance (#168). */
  private visitorStart(): Vec2 {
    return visitorEntry(
      this.farmEntrance(),
      this.map.doors[0],
      (point) => !this.map.collision.isSquareBlocked(point.x, point.y, FOOTPRINT_HALF_SIZE_TILES),
    )
  }

  /** The seat is gone for good (the server restarted, a long outage): load the farm again. */
  private onConnectionLost(): void {
    if (!this.scene.isActive()) return
    this.scene.restart({ ...this.entry, arrived: false, splash: true })
  }

  /** Builds the farm once its session is ready. */
  private build(session: FarmSession, bounds: WorldBounds, spawn: Vec2): void {
    this.session = session
    this.space = new ScreenSpace(this, this.map, () => this.player.sprite)
    this.store = session.store
    this.ground = session.ground
    this.groundLayer = new GroundLayer(this, this.mapKey, this.ground, GROUND_TILESET_TEXTURE_KEY)
    const { images: pieceImages, shadows } = createPieceLayer(this, this.map, bounds, farmPieceArtFrame)
    dressFarm(this, session.biome, this.ground, this.groundLayer, pieceImages)
    this.well = pieceImages.find((image) => image.name === FARM_PIECE.well)
    this.crops = new CropLayer(this)
    const crops = this.crops
    // The owner's doc lays their plots; a visitor's doc is their own farm's, so the room's plots draw this one.
    if (session.canWork) {
      const outlines = new WaterOutlines(this)
      this.plots = new FarmPlots(session, this.groundLayer, crops, outlines, () => this.clearing?.sync())
    } else if (this.room) {
      const holds = (cell: AreaCell) => this.remoteFarmers?.deeds.holdsCell(cell) ?? false
      this.visitorPlots = new VisitorPlots(this.room, this.ground, this.groundLayer, crops, holds)
    }
    this.workEffects = new WorkEffects(this)
    this.stepDust = new StepDust(this.ground, this.workEffects)
    this.look = new FarmWorldLook(
      this,
      this.map,
      this.groundLayer,
      pieceImages,
      shadows,
      this.sky!,
      () => this.fishing?.float ?? this.othersFishing?.float,
    )
    this.look.setBlooms(() => crops.standing())
    if (this.room) {
      const comings = new FigureComings(this, (u, v, scale) => this.workEffects.playAtPoint(EFFECT.dust, u, v, scale))
      this.remoteFarmers = new RemoteFarmers(this, this.room, {
        audio: () => this.ui.audio,
        ear: () => this.player.position,
        isWatching: () => this.mapIn,
        comings,
        cyclesOf: farmCyclesOf(this.hasWater),
        gestureOf: (id) => this.thefts?.gestureOf(id) ?? this.othersFishing?.gestureOf(id),
      })
      this.danilo = new DaniloOnFarm(this, this.room, {
        boxBottom: () => Math.min(this.cornerTop, this.ui.chip.top ?? Infinity) - NPC_TALK_OVER_BAG,
        play: (id, semitones, gain) => this.ui.audio.play(id, semitones, gain),
        pay: (reis, from, afterMs) => this.feedback.emit('paid', { reis, from, afterMs }),
        payout: () => (session.canWork ? session.store.doc.shipping.lastPayout : null),
        readNote: () => session.run({ type: 'readNote' }),
        theftLines: () => (session.canWork ? session.store.doc.steal.robbed : []),
        luckLines: () => (session.canWork ? session.store.doc.luck.whileAway : []),
        isOutdoors: () => this.currentArea === MAP_ID.farm,
        readThefts: () => session.run({ type: 'readThefts' }),
        box: pieceImages.find((image) => image.name === FARM_PIECE.shippingBox),
        toScreen: (world) => this.space.toScreen(world),
        dust: (at) => {
          const tile = worldToTile(at.x, at.y, { x: 0, y: 0 })
          this.workEffects.playAtPoint(EFFECT.dust, tile.x, tile.y)
        },
        carryLights: (target, lights) => this.look.lighting.carryLights(target, lights),
      })
    }
    session.on('cellsChanged', (cells, byWeather) => {
      // Rain reaching the farm darkens the plots one by one (#304); everything else is redrawn at once.
      if (byWeather) this.groundLayer.sweep(cells, WET_SWEEP_MS)
      else for (const cell of cells) this.groundLayer.refresh(cell.u, cell.v)
      this.plots?.refresh()
      this.clearing?.sync()
    })
    session.on('paid', (reis) => this.danilo?.paid(reis))
    if (session.canWork)
      watchLuckIndoors(session.store, (text) => {
        this.ui.hud.notify(this.ui.toast, text, LUCK_ICON)
        this.ui.audio.play(SOUND.notification)
      })
    session.on('nested', () => this.ui.toast.show(NEST_NOTICE, RARE_ID.nest))
    session.on('answered', (command, outcome) => this.workFlow.answered(command, outcome))
    session.on('corrected', (position) => {
      // The garden's fence is about to carry the farmer there: the hop shows it.
      if (this.gardenGate?.movesFarmer || this.secondGate?.movesFarmer) return
      this.queue?.chores.clear()
      this.walker.putBack(position)
    })
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      session.close()
      this.danilo?.destroy()
      this.forgetLastRun()
    })
    // A visitor's gate leads home to their own farm (#168); the owner's to the village.
    this.interactions = new Interactions(
      this.map,
      pieceImages,
      (door) => (door.interior ? ACTION.enter : session.canWork ? ACTION.travel : ACTION.goHome),
      0,
      session.canWork,
    )
    this.bubbles = new ActionBubbles(this, {
      onChoose: (choice) => this.touch.onAction(choice),
      onPress: (choice) => this.touch.onBubblePress(choice),
      topInset: () => this.ui.hud.bottom,
      onRefuse: (choice) => {
        this.touch.onBubbleRefused(choice)
        if (this.hasVisitor() && (choice.action === ACTION.move || choice.action === ACTION.storeDecoration))
          this.ui.toast.show(FRIENDS_TEXT.hasVisitor)
      },
    })

    this.player = new Player(this, spawn, this.map.collision, this.store.doc.look, this.store.doc.tools.tiers)
    this.store.watch(
      (doc) => heldToolsKey(doc.tools.tiers),
      () => this.player.wearTools(this.store.doc.tools.tiers),
    )
    const rise = bridgeRise(this.map)
    this.player.groundRise = (u, v) => (this.currentArea === MAP_ID.farm ? rise(u, v) : 0)
    if (this.remoteFarmers) {
      this.remoteFarmers.groundRise = rise
      this.remoteFarmers.keepNamesOff(this.player)
      if (this.danilo) this.remoteFarmers.keepNamesOff(this.danilo)
    }
    this.look.addFarmer(this, this.player.sprite)

    if (!this.textures.exists(PAPER_PANEL_KEY)) createPaperPanelTexture(this, PAPER_PANEL_KEY)
    this.work = new WorkQueue(this, this.player, this.map.collision, (job) => this.workFlow.perform(job))
    this.painter = new SoilPainter(
      (cell, action, seedId, fromDrag, axis) => this.workFlow.markCell(cell, action, seedId, fromDrag, axis),
      (cell, action) => this.workFlow.worksCell(cell, action),
    )
    this.ui = new FarmUi(this, {
      interiorBusy: () => !!this.interior?.busy || !!this.interior?.inside,
      fishingBusy: () => !!this.fishing?.ownsTap || !!this.thefts?.dog?.story.busy,
      session,
      store: this.store,
      room: this.room,
      feedback: this.feedback,
      space: this.space,
      player: this.player,
      bubbles: this.bubbles,
      targets: () => this.queue?.targets ?? [],
      putToolAway: () => this.touch.putToolAway(),
      whistle: whistleOf(() => this.horses),
      eat: (dish, quality) => this.meals?.eat(dish, quality),
      areaTap: () => this.areaControl?.cycle(),
      areaHold: (x, top) => this.areaControl?.openFan(x, top),
      holdSeed: (id) => this.touch.holdSeed(id),
      placeAction: (id) => {
        const label = SHOP_TEXT.place
        if (!this.currentArea || !canPlaceHere(this.currentArea, id) || this.interior?.resting)
          return { label, disabled: true, locked: true }
        if (isFenceItem(id))
          return {
            label,
            run: () => {
              this.touch.putToolAway()
              this.stopForEditing()
              this.touch.holdFence(id)
            },
          }
        if (this.hasVisitor())
          return { label, disabled: true, locked: true, onDisabled: () => this.ui.toast.show(FRIENDS_TEXT.hasVisitor) }
        return {
          label,
          run: (_, point) => {
            this.ui.bag.close()
            this.touch.putToolAway()
            this.stopForEditing()
            this.mover?.place(id, point)
          },
        }
      },
      holdRod: () => this.touch.takeRod(),
      restart: () => this.onConnectionLost(),
      garden: () => this.gardenGate,
    })
    const { hud, bag, toast, audio } = this.ui
    if (this.room && this.remoteFarmers) {
      this.voice = new SceneVoice(this, { room: this.room, farmers: this.remoteFarmers, hud, bag, toast, audio })
    }
    this.fence = this.makeFence(session, shadows)
    this.clearing = new FarmClearing({
      fence: () => {
        const fence = this.gardenGate?.footprints() ?? []
        // The server reserves every run as soon as the order is confirmed, even under the scaffold.
        if (this.secondGate) fence.push(...this.secondGate.footprints())
        else if (this.secondGarden)
          fence.push(
            ...gardenFencePieces(this.secondGarden, this.secondGarden.size ?? GARDEN_START).map((run) => run.footprint),
          )
        fence.push(...this.fence.footprints())
        return fence
      },
      secondLevel: () => this.secondGarden?.bica ?? 0,
      bridgeOpen: () => isBridgeOpen(this.repairsNow().levels),
      bicaLevel: () => this.repairsNow().levels.bica ?? 0,
      scene: this,
      session,
      map: this.map,
      pieceImages,
      shadows,
      player: this.player,
      effects: this.workEffects,
      audio: this.ui.audio,
      feedback: this.feedback,
      toast: this.ui.toast,
      roomView: session.canWork ? undefined : (this.room?.state as WildStagesView | undefined),
      deeds: this.remoteFarmers?.deeds,
      shakeLeavesLoose: (tree) => this.look.shakeLoose(tree),
      falling: (tree) => this.look.occlusion.falling(tree),
      toScreen: (world) => this.space.toScreen(world),
      placed: (pieceId, foot) => this.interactions.moveFoot(pieceId, foot),
      added: (piece, image) => this.interactions.addPiece(piece, image),
      redrawn: (image) => this.look.occlusion.redrawn(image),
      removed: (pieceId, image) => {
        this.interactions.removePiece(pieceId)
        this.look.occlusion.remove(image)
      },
      refused: (refusal) => this.workFlow.refused(refusal),
    })
    this.gardenGate = this.makeGardenGate(session, shadows)
    this.ui.audio.load([SOUND.buildDone, SOUND.bica, ...Object.values(CHEST.sounds)])
    if (this.room) {
      const stop = onRoomMessage<BicaRun>(this.room, FARM_MSG.bica, ({ rows, secondRows }) => {
        if (this.currentArea !== MAP_ID.farm || !this.mapIn) return
        if (rows.length > (secondRows?.length ?? 0)) this.repairPieces?.playBicaWater('first')
        if (secondRows?.length) this.repairPieces?.playBicaWater('second')
        this.ui.audio.play(SOUND.bica)
        this.groundLayer.waterRows(rows, (u, v) => this.workEffects.playAt(EFFECT.splash, u, v))
      })
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, stop)
    }
    const houseWork = new HouseWork({
      scene: this,
      map: this.map,
      images: pieceImages,
      gate: this.visitorStart(),
      shadows,
      tappable: (piece, image, target) =>
        this.interactions.addPiece(piece, image, target, session.canWork && isMovablePiece(piece)),
      untappable: (piece) => this.interactions.removePiece(piece.id),
    })
    this.repairPieces = new RepairPieces({
      house: houseWork,
      secondLevel: () => this.secondGarden?.bica ?? 0,
      openBica: (garden) => this.openBica(session, garden),
      estufaCount: () => {
        if (session.canWork) return Object.values(this.store.doc.estufa ?? {}).filter((tile) => tile.crop).length
        let count = 0
        this.room?.state.estufaPlots?.forEach((plot: { cropId: string }) => {
          if (plot.cropId) count++
        })
        return count
      },
      site: this.room
        ? new WorkSite({
            scene: this,
            room: this.room,
            map: this.map,
            walker: () => this.walker,
            gate: this.visitorStart(),
            exit: this.map.doors[0] ? doorCentre(this.map.doors[0]) : this.farmEntrance(),
            houseSite: () => houseWork.site,
            crossGate: () => {
              const door = this.map.doors[0]
              if (door)
                playGateSwing({
                  scene: this,
                  gates: this.interactions.gatesOf(door.name),
                  play: (id) => this.ui.audio.play(id),
                })
            },
            carryLights: (target, lights) => this.look.lighting.carryLights(target, lights),
            ready: () => this.mapIn && !this.interior?.inside && !this.interior?.busy && !this.mover?.active,
            delivery: () => (session.canWork ? session.store.doc.buildDeliveries?.[0] : undefined),
            closeBubbles: () => this.bubbles.close(),
            lastBlow: (job: Build) => {
              this.ui.audio.play(SOUND.fenceKnock)
              this.workEffects.shake(2, 140)
              const clouds = isHouseRenovation(job.what) ? houseWork.dust : [job.place!]
              for (const { x, y } of clouds) this.workEffects.playAtPoint(EFFECT.constructionDust, x, y, 2)
            },
            reveal: (job: Build) => {
              const at = job.place!
              const isHouse = isHouseRenovation(job.what)
              const look = revealOf(job.what)
              const index = this.map.pieces.findIndex(({ piece, position }) =>
                isHouse
                  ? piece === FARM_PIECE.house
                  : position.x === at.x && position.y === at.y && isBuildingFrame(piece),
              )
              this.ui.audio.play(SOUND.buildDone)
              this.cameras.main.flashEffect.alpha = look.flash
              this.cameras.main.flash(330, 255, 213, 137)
              this.workEffects.playAtPoint(EFFECT.sparkle, at.x, at.y, 1.4)
              const image = pieceImages[index]
              if (image) {
                image.setScale(look.from)
                this.tweens.add({
                  targets: image,
                  scaleX: 1,
                  scaleY: 1,
                  duration: REVEAL_MS,
                  ease: 'Back.easeOut',
                })
              }
              if (session.canWork) session.run({ type: 'readBuild', startedAt: job.startedAt })
            },
            visitor: !session.canWork,
            playerId: this.store.doc.id,
            now: () => this.store.now(),
            say: (text, iconId) => this.ui.toast.show(text, iconId),
            impact: (at) => {
              this.ui.audio.play(SOUND.fenceKnock)
              this.workEffects.playAtPoint(EFFECT.chips, at.x, at.y)
              this.workEffects.playAtPoint(EFFECT.dust, at.x, at.y)
            },
            approach: (at, arrived) => {
              const started = this.walkBeside({ position: at, gap: SITE.stand }, () => {
                session.reportPosition(this.player.position, this.player.facing, false)
                arrived()
              })
              if (!started) this.ui.toast.show('Chegue mais perto da obra.')
            },
          })
        : undefined,
      map: this.map,
      pieceImages,
      shadows,
      view: () => this.repairsNow(),
      inHand: () => !!this.mover?.holdsWork,
      tappable: (piece, image, target) =>
        this.interactions.addPiece(piece, image, target, session.canWork && isMovablePiece(piece)),
      reblock: () => this.clearing.reblockGround(),
      reader: () => (session.canWork ? { owner: true, nivel: this.store.doc.progress.level } : { owner: false }),
      note: new TagNote(this, () => this.ui.hud.bottom),
      toScreen: (world) => this.space.toScreen(world),
    })
    const oven = this.repairPieces.imageOf(REPAIR_ID.forno)
    if (oven)
      this.oven = new Oven(
        { scene: this, session, ui: this.ui, space: this.space, feedback: this.feedback },
        oven,
        this.map.pieces[pieceImages.indexOf(oven)]!.id,
        this.look.lighting,
        () => this.repairsNow().oven,
      )
    const nursery = this.repairPieces.imageOf(REPAIR_ID.viveiro)
    if (nursery)
      this.nursery = new Nursery(
        this,
        session,
        this.ui,
        this.space,
        nursery,
        this.map.pieces[pieceImages.indexOf(nursery)]!.id,
        () => this.repairsNow().nursery,
        () => this.feedback.emit('bagFull', { toast: true }),
      )
    const mill = this.repairPieces.imageOf(REPAIR_ID.monjolo)
    if (mill) this.monjolo = new Monjolo(this, session, this.ui, this.space, mill, () => this.repairsNow().mill)
    const doghouse = this.repairPieces.imageOf(REPAIR_ID.casinha)
    this.thefts = this.room
      ? new FarmThefts({
          area: () => this.currentArea,
          roomScale: () => this.interior?.visitorView?.scale ?? 1,
          keepNamesOffBar: (bounds, id) => this.remoteFarmers?.keepNamesOffBar(bounds, id),
          localGesture: (gesture) => this.player.setTheft(gesture),
          doghouse,
          story: {
            home: pieceImages.find((image) => image.name === FARM_PIECE.house),
            store: session.store,
            collision: () => this.map.collision,
            walker: () => this.walker,
          },
          doghouseGround: () => doghouse && this.mover?.groundUnder(doghouse),
          position: () => this.player.position,
          walk: (x, y) => this.walkTo(x, y),
          walking: () => this.player.isWalkingPath,
          clear: (a, b) => this.isStepClear(a, b),
          stop: () => {
            this.walker.cancelArrival()
            this.player.stopPath()
          },
          blocked: () =>
            this.playBlocked ||
            (this.currentArea !== MAP_ID.farm && !this.interior?.visitorView) ||
            !!this.fishing?.ownsTap,
          scene: this,
          room: this.room,
          owner: session.canWork,
          crops,
          audio: this.ui.audio,
          toast: this.ui.toast,
          feedback: this.feedback,
          dropRest: () => this.queue?.chores.clear(),
          barShown: () => this.queue?.pins.standAgain(),
          toScreen: (world) => this.space.toScreen(world),
          footOf: (sessionId) =>
            sessionId === this.room?.sessionId ? this.player.sprite : this.remoteFarmers?.footOf(sessionId),
        })
      : undefined
    this.tour = session.canWork ? this.makeTour(session, pieceImages) : undefined
    this.jar = this.makePorchJar(session, pieceImages)
    if (session.canWork) {
      const mailbox = new FarmMailbox({
        scene: this,
        session,
        store: this.store,
        image: pieceImages.find((image) => image.name === FARM_PIECE.mailbox),
        bag: this.ui.bag,
        toScreen: (world) => this.space.toScreen(world),
        bagFull: (screenX, screenY) => this.feedback.emit('bagFull', { screenX, screenY }),
        playerName: () => ownFarmerName(this.room),
        play: (id) => this.ui.audio.play(id),
      })
      this.mailbox = mailbox
      const chestImage = pieceImages.find((image) => image.name === FARM_PIECE.chest)
      const chest = new FarmChest({
        scene: this,
        session,
        bag: this.ui.bag,
        toast: this.ui.toast,
        flying: this.ui.flying,
        image: chestImage,
        play: (id, semitones) => this.ui.audio.play(id, semitones),
      })
      this.chest = chest
      if (chestImage) {
        this.chestGrowth = new ChestGrowth({
          scene: this,
          session,
          hud: this.ui.hud,
          flying: this.ui.flying,
          effects: this.workEffects,
          toast: this.ui.toast,
          image: chestImage,
          toScreen: (world) => this.space.toScreen(world),
          play: (id, semitones) => this.ui.audio.play(id, semitones),
          raiseLid: () => chest.raiseLid(),
        })
      }
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        mailbox.destroy()
      })
    }
    // The fence blocks the ground only once the scene holds the gate (the blockers ask it for the footprints).
    this.clearing.reblockGround()
    // A visitor fishes a friend's water too (#405), on their own doc.
    const lesson =
      needsFishingLesson(this.store.doc) && this.hasWater
        ? new FishingLesson(
            this,
            this.store.doc.look.body,
            () => this.cornerTop,
            (id, pitch, gain) => this.ui.audio.play(id, pitch, gain),
          )
        : undefined
    this.ui.audio.load([SOUND.bobberSplash])
    this.fishing = new FishingSpot(this, session, this.ui.toast, {
      lesson,
      closePanels: () => {
        this.ui.bag.close()
        this.ui.hud.closeMenu()
      },
      spent: (energy, at) => this.feedback.emit('worked', { energy, screenX: at.x, screenY: at.y }),
      hooked: () => this.room && sendIfOpen(this.room, FARM_MSG.hooked),
      rodReady: () => this.touch.holdRod(),
      landed: (itemId, from) => {
        this.feedback.emit('harvested', { itemId, qty: 1, screenX: from.x, screenY: from.y })
      },
      play: (id, pitch) => this.ui.audio.play(id, pitch),
      toScreen: (world) => this.space.toScreen(world),
      noEnergy: () => this.feedback.emit('noEnergy', {}),
      bagFull: () => {
        const farmer = this.space.farmerOnScreen()
        this.feedback.emit('bagFull', { screenX: farmer.x, screenY: farmer.headTop })
      },
      xp: new XpTally(this.feedback),
      angler: {
        pose: (state) => this.poseAngler(state),
        rodTip: () => this.player.pointOf(ROD.tipPoint),
      },
    })
    if (this.room && this.remoteFarmers && this.hasWater) {
      this.othersFishing = new OthersFishing({
        scene: this,
        room: this.room,
        remote: this.remoteFarmers,
        now: () => this.store.now(),
        ear: () => this.player.position,
        toScreen: (world) => this.space.toScreen(world),
        play: (id, semitones, gain) => this.ui.audio.play(id, semitones, gain),
      })
      this.remoteFarmers.keepNamesOff(this.othersFishing)
    }
    const house = this.map.pieces.find((piece) => piece.piece === FARM_PIECE.house)
    this.soundscape = new FarmSoundscape(this, this.ui.audio, this.ground, session.biome, {
      weather: this.look.weather,
      sky: this.sky!,
      roofTiles: () =>
        house
          ? Math.hypot(this.player.position.x - house.position.x, this.player.position.y - house.position.y)
          : Infinity,
    })
    this.ui.audio.load(FarmSoundscape.soundIds(session.biome))
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.ui.audio.stopAll())
    playButtonSounds(this, this.ui.audio)
    this.ui.audio.stopAcrossScenes(ENTRY_MUSIC)
    this.ui.audio.takeOverMusic(Object.values(FARM_MUSIC))

    this.farmInput = new FarmInput({
      scene: this,
      map: this.map,
      player: this.player,
      bubbles: this.bubbles,
      painter: this.painter,
      touch: () => this.touch,
      fishing: () => this.fishing,
      blocked: () => this.playBlocked,
      viewFree: () => this.gardenBusy,
      canZoom: () =>
        (!this.playBlocked || !!this.mover?.active) &&
        !this.decorations?.watching &&
        !this.fishing?.ownsTap &&
        !this.ui.bag.isOpen &&
        !this.ui.hud.isMenuOpen,
      onWalkStart: () => {
        this.thefts?.chase.cancel()
        this.queue?.chores.clear()
        this.fishing?.cancel()
      },
    })
    this.walker = this.farmInput.walker
    this.pan = this.farmInput.pan
    this.farmerPin = new FarmerPin(
      this,
      this.player.sprite,
      () => ({
        top: this.ui.hud.bottom,
        bottom: Math.min(this.cornerTop, this.ui.chip.top ?? Infinity),
      }),
      () => {
        this.ui.audio.play(SOUND.tap)
        this.walker.recentre()
      },
    )
    this.interior = new FarmInterior(
      this,
      this.room!,
      session,
      this.map,
      this.player,
      this.walker,
      this.bubbles,
      this.ui.audio,
      this.look.lighting,
      new DebugOverlay(this, this.map),
      (message) => this.ui.toast.show(message),
      (x, y, arrive) => this.walkTo(x, y, arrive),
      (place, use) => this.walkBeside(place, use),
      this.ui,
      this.space,
      this.feedback,
      pieceImages,
      this.workEffects,
      this.remoteFarmers?.deeds,
    )
    if (!session.canWork) this.showOwnerAtWork(this.interior)
    this.decorations = new FarmDecorations(
      this,
      this.room!,
      this.map,
      pieceImages,
      this.ui.audio,
      this.look.lighting,
      this.player,
      this.remoteFarmers,
      this.sky!,
      session.store.doc,
      () => this.interior!.placedViews(),
    )
    this.interior.onPlaced = () => this.decorations?.refresh()
    this.horses = this.makeHorses(session, this.room!)
    this.meals = this.makeMealTime(session)
    this.setUpActions(session)
    this.setUpEditing(session, pieceImages, shadows)
    if (session.canWork && this.room) {
      this.werewolf = new Werewolf(this, this.room, this.map, pieceImages, this.clearing.wilds, this.ui.audio)
    }
    this.setUpTimers()
    this.refresh()

    exposeDebugApi(this.game, this, this.player, this.bubbles)
    exposeWorldDebugApi(this.game, this, {
      bagPanel: this.ui.bag,
      player: this.player,
      bubbles: this.bubbles,
      walkTo: (u, v) => this.walkTo(u, v),
      queue: () => this.queue,
      otherPlayers: () => this.remoteFarmers?.names ?? [],
      lighting: () => this.look.lighting.state(),
      weather: () => this.look.weather.state(),
    })
  }

  private hasVisitor() {
    return ((this.room?.state as { farmers?: Map<string, unknown> })?.farmers?.size ?? 0) > 1
  }

  private returnMachine(id: MachineId, world: { x: number; y: number }) {
    const land = () => {
      this.ui.audio.play(SOUND.toolStowed)
      this.ui.bag.pulseButton(false)
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) land()
    else this.ui.flying.fly(id, this.space.toScreen(world), () => this.ui.bag.buttonCentre(), 1, land)
  }

  private stopForEditing() {
    this.queue?.chores.clear()
    this.walker.halt()
    this.bubbles.close()
  }

  /** Keep the owner and late arrivals on the same layout while the farm is being rearranged. */
  private setUpEditing(session: FarmSession, pieceImages: Phaser.GameObjects.Image[], shadows: GroundShadows): void {
    const room = this.room!
    const syncGarden = (layout: FarmLayout, landing = false) => {
      const original = session.wilds.map && fieldZoneOrigin(session.wilds.map)
      const current = fieldZoneOrigin(this.map)
      if (!original || !current) return
      const origin = gardenOrigin(layout, original)
      if (!landing && current.u === origin.u && current.v === origin.v) return
      const raw = session.wilds.map!
      const bica = gardenBica(raw, original, origin)
      if (bica) {
        const index = this.map.pieces.findIndex((p) => p.id === bica.id)
        const piece = this.map.pieces[index]
        if (piece) {
          Object.assign(piece, layout.moved[bica.id] ? bica : raw.pieces.find((p) => p.id === bica.id))
          const image = pieceImages[index]!
          stand(image.setVisible(true), piece, shadows)
          moved(index)
        }
      }
      moveFieldZone(this.map, origin)
      this.gardenGate?.moveTo(origin)
      this.visitorPlots?.relocate()
    }
    const view = () => room.state as FarmRoomView & { farmers: Map<string, FarmerView> }
    const hasVisitor = () => this.hasVisitor()
    let blocked = hasVisitor()
    const door = this.map.doors[0]
    const sign = new GateWorkSign(this, door ? this.interactions.gatesOf(door.name) : [])
    const moved = (index: number) => {
      const piece = this.map.pieces[index]!
      if (piece.piece === FARM_PIECE.house) this.interior?.moved(piece.position)
      this.look.occlusion.moved(pieceImages[index]!)
      this.interactions.moveFoot(piece.id, piece.position)
      this.clearing.reblockGround()
    }
    if (session.canWork) {
      session.on('answered', (command, outcome) => {
        if (command.type !== FARM_COMMAND.bica) return
        if (outcome.refusal) return
        this.ui.hud.showChange(-REPAIRS.bica[command.level - 1]!.reis)
        this.ui.audio.play(SOUND.buy)
      })
      session.on('refused', (_, command) => {
        if (command?.type === FARM_COMMAND.bica) this.ui.toast.show('Confira o espaço e os materiais da bica')
      })
      room.onDrop(() => this.mover?.denied())
      onRoomMessage(room, FARM_MSG.editDenied, () => {
        this.mover?.denied()
        this.ui.toast.show(FRIENDS_TEXT.hasVisitor)
      })
      session.on('answered', (command, outcome) => {
        if (command.type !== 'construir' || !command.position || outcome.refusal) return
        const cost = plannedPrice(command.what)
        if (!cost) return
        const from = this.ui.hud.coinCentre()
        const at = tileToWorld(command.position.x, command.position.y, vec2())
        this.ui.hud.showChange(-cost)
        this.ui.flying.fly(
          COIN_ICON,
          from,
          () => this.space.toScreen(at),
          FEEL.maxCoinsFlying,
          () => this.ui.audio.playInRow(SOUND.coin),
        )
      })
      this.mover = new MovePiece(this, {
        interior: () => (this.interior?.inside ? this.interior : undefined),
        facing: () => this.player.facing,
        returnMachine: (id, point) => this.returnMachine(id, point),
        session,
        map: this.map,
        images: pieceImages,
        shadows,
        audio: this.ui.audio,
        toast: this.ui.toast,
        effects: this.workEffects,
        pan: this.pan,
        walker: this.walker,
        occupants: function* () {
          for (const farmer of view().farmers.values()) {
            if (!farmer.owner) yield farmer
          }
        },
        uncover: (id, x, y) => this.thefts?.dog?.story.uncover(id, x, y) ?? false,
        lift: (id) => {
          if (!hasVisitor()) return sendIfOpen(room, FARM_MSG.beginEdit, id)
          this.ui.toast.show(FRIENDS_TEXT.hasVisitor)
          return false
        },
        cancel: () => sendIfOpen(room, FARM_MSG.cancelEdit),
        liftGarden: (piece) => {
          this.player.setRaised(DEPTH.bubbles + 1)
          const foot = tileToWorld(piece.position.x, piece.position.y, vec2())
          const group = this.add.container(foot.x, foot.y)
          const restore = this.groundLayer.liftGarden(group, piece)
          const second = piece.id === SECOND_GARDEN_SIGN_ID
          const gate = (second ? this.secondGate : this.gardenGate)!
          const level = second ? (this.secondGarden?.bica ?? 0) : (this.repairPieces?.bicaLevel ?? 0)
          gate.showBicaRange(level, group)
          const images = [...gate.lift(), ...this.crops.lift(piece)]
          const bica = this.repairPieces?.imageOf('bica', second ? SECOND_BICA_ID : undefined)
          const target =
            session.wilds.map &&
            session.fieldOrigin &&
            gardenBica(
              session.wilds.map,
              session.fieldOrigin,
              second ? this.secondGarden! : gardenOrigin(session.store.doc.layout, session.fieldOrigin),
              level,
              second ? 'second' : 'first',
            )
          if (target && bica) {
            bica.setVisible(false)
            shadows.replace(target.id, null)
            const point = tileToWorld(target.position.x, target.position.y, vec2())
            group.add(
              this.add
                .image(point.x - foot.x, point.y - foot.y, bica.texture, bica.frame.name)
                .setOrigin(bica.originX, bica.originY),
            )
          }
          for (const image of images.sort((a, b) => a.depth - b.depth)) {
            group.add(
              this.add
                .image(image.x - foot.x, image.y - foot.y, image.texture, image.frame.name)
                .setScale(image.scaleX, image.scaleY)
                .setOrigin(image.originX, image.originY),
            )
          }
          return {
            group,
            bica: target,
            land: () => {
              this.player.setRaised(undefined)
              restore()
              this.crops.land()
              this.plots?.refresh()
              if (second) syncSecond(session.store.doc.layout, true)
              else syncGarden(session.store.doc.layout, true)
            },
          }
        },
        landed: (piece) => moved(this.map.pieces.indexOf(piece)),
        workLanded: () => this.repairPieces?.sync(),
      })
    }
    let scaffold: Phaser.GameObjects.Image | undefined
    const syncSecond = (layout: FarmLayout, landing = false) => {
      const extra = layout.secondGarden
      const raw = session.wilds.map
      if (!extra || !raw) return
      const before = this.secondGarden
      const relocating = landing || before?.u !== extra.u || before.v !== extra.v
      const resized = before?.size?.cols !== extra.size?.cols || before?.size?.rows !== extra.size?.rows
      if (!relocating && !resized && this.secondGate && before.bica === extra.bica) return
      this.secondGarden = { ...extra }
      const laid = withLayout(raw, layout)
      const next = laid.pieces.find((p) => p.id === SECOND_BICA_ID)
      if (!next) return
      this.map.zones = laid.zones
      let index = this.map.pieces.findIndex((p) => p.id === SECOND_BICA_ID)
      if (index < 0) {
        index = this.map.pieces.push(next) - 1
        const image = addPieceImage(this, next)
        pieceImages.push(image)
        this.look.occlusion.add(image)
        this.repairPieces?.register(next, image, 'bica')
      }
      const piece = this.map.pieces[index]!
      Object.assign(piece, next)
      const image = pieceImages[index]!
      stand(image.setVisible(!extra.building), piece, shadows)
      moved(index)
      if (extra.building) {
        shadows.replace(piece.id, null)
        if (!scaffold) {
          const site = gardenPiece(extra, GARDEN_START, 'second')
          const at = scaffoldFoot(site.position, BUILD_ID.secondGarden)
          scaffold = addPieceImage(this, site, SCAFFOLD[BUILD_ID.secondGarden]).setPosition(at.x, at.y)
          this.interactions.addPiece(site, scaffold, GARDEN_SIGN_TARGET)
        }
        return
      }
      scaffold?.destroy()
      scaffold = undefined
      // A size change is animated by GardenGate. Only a real move re-lays it immediately.
      if (!this.secondGate) this.secondGate = this.makeGardenGate(session, shadows, extra)
      else if (relocating) this.secondGate.moveTo(extra)
      this.clearing.reblockGround()
      this.visitorPlots?.relocate()
      this.repairPieces?.sync()
    }
    let siteJob: string | undefined
    let siteLayout: string | undefined
    let offered = false
    let layout = view().layout
    const sync = (next: FarmLayout) => {
      syncGarden(next)
      if (
        syncDecorations(
          this,
          this.map,
          pieceImages,
          next,
          shadows,
          this.look.occlusion,
          this.interactions,
          session.canWork,
        )
      ) {
        this.decorations?.refresh()
        this.clearing.reblockGround()
      }
    }
    this.syncEdit = () => {
      const state = view()
      if (session.canWork) {
        const plan = session.store.doc.buildPlan
        if (!offered && plan && this.mapIn && !this.playBlocked && !this.interior?.inside && !session.pendingCommands) {
          offered = true
          this.mover?.build(plan)
        }
        if (blocked !== hasVisitor()) {
          blocked = hasVisitor()
          this.ui.bag.refresh()
        }
        if (this.bubbles.isOpen) {
          const timer = machineCountdown(session.store.doc, this.bubbles.selectedPiece, session.store.now())
          this.bubbles.setActionLocked(ACTION.move, blocked || !!timer, timer)
          this.bubbles.setActionLocked(ACTION.storeDecoration, blocked || !!timer, timer)
        }
        if (layout !== state.layout && !this.mover?.active && !session.pendingCommands) {
          layout = state.layout
          sync(parseFarmLayout(layout))
          this.repairPieces?.relocate()
          if (this.interior?.inside) this.interior.syncPlaced()
        }
      } else if (layout !== state.layout && session.wilds.map) {
        // The waiting visitor built this map before the owner confirmed the move.
        layout = state.layout
        const nextLayout = parseFarmLayout(layout)
        sync(nextLayout)
        this.fence.show(nextLayout.fence)
        const current = withLayout(session.wilds.map, nextLayout)
        current.pieces.forEach((next, index) => {
          const piece = this.map.pieces[index]
          if (
            !piece ||
            piece.id !== next.id ||
            (piece.position.x === next.position.x && piece.position.y === next.position.y)
          )
            return
          Object.assign(piece, next)
          stand(pieceImages[index]!, piece, shadows)
          moved(index)
        })
        this.repairPieces?.relocate()
      }
      if (siteJob !== state.job) this.repairPieces?.sync()
      const hold =
        this.repairPieces?.site?.scaffold ?? (session.canWork ? session.store.doc.buildDeliveries?.[0] : undefined)
      const visibleJob = hold ? JSON.stringify(hold) : state.job
      if (siteJob !== visibleJob || siteLayout !== layout) {
        siteJob = visibleJob
        siteLayout = layout
        const current = layoutOfFarm(session, room)
        const extra = current.secondGarden
        // Keep the scaffold up until the builder strikes, including a job finished while offline.
        if (extra && hold?.what === BUILD_ID.secondGarden)
          syncSecond({ ...current, secondGarden: { ...extra, building: true } })
        else syncSecond(current)
        syncBuildSite(this.map, pieceImages, visibleJob, shadows, this.look.occlusion)
        this.look.buildingLights.sync(pieceImages)
        if (session.canWork && !this.bench) {
          const bench = pieceImages.find((i) => i.name === WORKBENCH_FRAME)
          if (bench) this.bench = new Workbench(this, session, this.ui, this.space, bench)
        }
        // Retire the progress bar and builder in the very frame the scaffold comes down.
        this.repairPieces?.sync()
      }
      if (state.arrumando && !this.mover?.tiesToGate) sign.show()
      else sign.hide()
      const waiting = !session.canWork && state.arrumando
      const released = this.waitingAtGate && !waiting
      this.waitingAtGate = waiting
      if (released && this.mapIn) this.comeInThroughGate()
    }
    this.syncEdit()
  }

  /** The decoration fence: the owner's from the doc, so it answers at once, a visitor's from the room. */
  private makeFence(session: FarmSession, shadows: GroundShadows): FarmFence {
    const { toast, audio, costTag, bag, flying } = this.ui
    const fence = new FarmFence({
      scene: this,
      session,
      shadows,
      interactions: this.interactions,
      standing: (this.room ? layoutOfFarm(session, this.room) : session.store.doc.layout).fence ?? [],
      effects: this.workEffects,
      audio,
      toast,
      costTag,
      bag,
      flying,
      feedback: this.feedback,
      space: this.space,
      ear: () => this.player.position,
      countChanged: () => this.touch.refreshToolChip(),
      moved: () => this.clearing.reblockGround(),
    })
    if (session.canWork) {
      const stop = session.store.watch(
        ({ layout }) => JSON.stringify(layout.fence ?? []),
        () => fence.show(session.store.doc.layout.fence),
      )
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, stop)
    }
    return fence
  }

  private makeQueue(): SceneChores {
    return new SceneChores(this, {
      clearing: this.clearing,
      ground: {
        plots: this.work,
        markedEnergy: () => this.workFlow.markedEnergy(),
        isPainting: () => this.painter.paintsOnDrag && this.input.activePointer.isDown,
      },
      interactions: this.interactions,
      bubbles: this.bubbles,
      walker: this.walker,
      player: this.player,
      store: this.store,
      audio: this.ui.audio,
      feedback: this.feedback,
      others: this.remoteFarmers,
      getUp: () => this.decorations?.stand(),
      overhead: () => this.thefts?.overhead ?? NOTHING_OVERHEAD,
      horses: this.horses,
    })
  }

  /** Eating a dish from the Bolsa, seen on the farm and in its rooms. */
  private makeMealTime(session: FarmSession): MealTime {
    return new MealTime({
      scene: this,
      swallow: swallowInSession(session),
      store: this.store,
      player: this.player,
      walker: this.walker,
      ui: this.ui,
      toScreen: (world) => this.space.toScreen(world),
      canShow: () =>
        !this.playBlocked &&
        !this.interior?.resting &&
        !this.player.isMounting &&
        !this.thefts?.isTaking &&
        this.ui.levelUp.shownLevel === null,
      onTheirFeet: (run) => {
        this.decorations?.stand()
        this.horses.offSaddle(run)
      },
      putWorkDown: () => {
        this.work.update(0, true)
        this.clearing.update(0, true)
      },
    })
  }

  /** The owner's horse in the yard (#888); a friend's waits outside the gate. */
  private makeHorses(session: FarmSession, room: Room): SceneHorses {
    return new SceneHorses(this, {
      room,
      store: this.store,
      player: this.player,
      others: this.remoteFarmers,
      walker: this.walker,
      interactions: this.interactions,
      terrain: this.ground,
      ground: () => ({
        grid: this.map.collision,
        gardens: gardenFences(this.store.doc, session.fieldOrigin),
      }),
      report: () => session.tellPosition(this.player.position, this.player.facing),
      audio: this.ui.audio,
      bag: this.ui.bag,
      map: this.map,
      area: MAP_ID.farm,
      isVisit: !session.canWork,
      dropWork: () => this.queue?.chores.clear(),
      isOutdoors: () => !this.interior?.inside,
    })
  }

  /** What a visitor is told to take joins the queue too; an owner takes nothing from themselves. */
  private makeTheftErrands(session: FarmSession, { chores, taps }: SceneChores): TheftErrands | undefined {
    const { thefts, room } = this
    if (session.canWork || !thefts || !room) return undefined
    return new TheftErrands({
      thefts,
      chores,
      taps,
      farm: () => room.state as FarmRoomView,
      store: this.store,
      session,
      player: this.player,
      walker: this.walker,
      isClear: (from, to) => this.isStepClear(from, to),
      toast: this.ui.toast,
    })
  }

  /** The good luck powder a visitor throws on a friend's plants (#359). */
  private makeLuckErrands(session: FarmSession, { chores, taps }: SceneChores): LuckErrands | undefined {
    if (session.canWork || !this.room) return undefined
    return new LuckErrands({
      scene: this,
      room: this.room,
      chores,
      taps,
      store: this.store,
      session,
      player: this.player,
      walker: this.walker,
      effects: this.workEffects,
      powder: new PowderThrow(this),
      audio: this.ui.audio,
      toast: this.ui.toast,
      feedback: this.feedback,
    })
  }

  /** The farmer's work, places and touch handling, once everything they use is built. */
  private setUpActions(session: FarmSession): void {
    this.queue = this.makeQueue()
    const { chores, taps } = this.queue
    const theftErrands = this.makeTheftErrands(session, this.queue)
    if (this.interior) this.interior.coop.theftErrands = theftErrands
    this.sites = new FarmSites({
      scene: this,
      map: this.map,
      interactions: this.interactions,
      session,
      player: this.player,
      chores,
      audio: this.ui.audio,
      feedback: this.feedback,
      effects: this.workEffects,
      space: this.space,
      bag: this.ui.bag,
      bagViews: this.ui.bagViews,
      well: this.well,
      fishing: this.fishing,
      seedCrate: session.canWork ? this.makeSeedCrate(session) : undefined,
      chest: () => this.chest,
      chestGrowth: () => this.chestGrowth,
      walkTo: (u, v, onArrival) => this.walkTo(u, v, onArrival),
      onFoot: (place, run) => this.horses.onFoot(place, run),
    })
    this.workFlow = new FarmWorkFlow({
      scene: this,
      plots: this.plots,
      work: this.work,
      chores,
      crops: this.crops,
      clearing: this.clearing,
      interactions: this.interactions,
      effects: this.workEffects,
      player: this.player,
      store: this.store,
      map: this.map,
      audio: this.ui.audio,
      feedback: this.feedback,
      toast: this.ui.toast,
      space: this.space,
      pulseGardenSign: (cell) => {
        const first = this.gardenGate
        const second = this.secondGate
        if (cell && second && first && second.distanceTo(cell) < first.distanceTo(cell)) second.pulse()
        else first?.pulse()
      },
      treeRefusal: new TreeSeedRefusal(this, this.ui.toast, this.ui.audio),
      areas: TOOL_AREAS,
    })
    this.areaControl = this.plots
      ? new AreaControl({
          scene: this,
          areas: TOOL_AREAS,
          store: this.store,
          audio: this.ui.audio,
          painter: this.painter,
          player: this.player,
          plots: this.plots,
          work: this.work,
          workFlow: this.workFlow,
          costTag: this.ui.costTag,
          refreshChip: () => this.touch.refreshToolChip(),
        })
      : undefined
    const returning = new Map<number, { frame: MachineId; point: { x: number; y: number } }>()
    session.on('answered', (command, outcome) => {
      if (command.type !== 'guardar') return
      const flight = returning.get(command.placed)
      returning.delete(command.placed)
      if (flight && !outcome.refusal) this.returnMachine(flight.frame, flight.point)
    })
    session.on('refused', (refusal, command) => {
      returning.clear()
      if (refusal === FARM_REFUSAL.locked && command?.type === FARM_COMMAND.plant) {
        this.workFlow.refused(FARM_REFUSAL.locked, { u: command.u, v: command.v }, false, command.seedId)
      }
    })
    this.touch = new FarmTouch({
      nursery: () => this.nursery,
      dogNameOwns: (o) => !!this.dogNameSheet?.owns(o),
      nameDog: () => {
        this.dogNameSheet ??= new DogNameSheet(this, session, this.ui)
        this.dogNameSheet.show()
      },
      monjolo: () => this.monjolo,
      oven: () => this.oven,
      bench: () => this.bench,
      fence: () => this.fence,
      decorate: (id) => {
        this.bubbles.close()
        this.decorations?.use(id, (place, use) => this.walkBeside(place, use))
      },
      finishLookout: () => this.decorations?.hurry() ?? false,
      interior: this.interior,
      scene: this,
      map: this.map,
      session,
      room: this.room,
      store: this.store,
      player: this.player,
      audio: this.ui.audio,
      feedback: this.feedback,
      plots: this.plots,
      crops: this.crops,
      interactions: this.interactions,
      bubbles: this.bubbles,
      painter: this.painter,
      work: this.work,
      walker: this.walker,
      pan: this.pan,
      gardenGate: (id) => (id === SECOND_BICA_ID || id === SECOND_GARDEN_SIGN_ID ? this.secondGate : this.gardenGate),
      chestGrowth: () => this.chestGrowth,
      thefts: () => this.thefts,
      theftErrands,
      luckErrands: this.makeLuckErrands(session, this.queue),
      chores,
      choreTaps: taps,
      fishing: this.fishing,
      sites: this.sites,
      workFlow: this.workFlow,
      chip: this.ui.chip,
      costTag: this.ui.costTag,
      hud: this.ui.hud,
      bag: this.ui.bag,
      gifts: this.ui.gifts,
      farmerPin: this.farmerPin,
      levelUp: this.ui.levelUp,
      takenOver: this.ui.takenOver,
      toast: this.ui.toast,
      danilo: () => this.danilo,
      tour: () => this.tour,
      area: () => this.areaControl,
      mailbox: () => this.mailbox,
      jar: () => this.jar,
      repairs: () => this.repairPieces,
      storeDecoration: (placed) => {
        if (!this.session?.canWork || !this.currentArea) return
        this.stopForEditing()
        if (this.hasVisitor()) {
          this.ui.toast.show(FRIENDS_TEXT.hasVisitor)
          return
        }
        const entry = this.session.store.doc.layout.placed.find((p) => p.id === placed)
        const { refusal } = this.session.run({ type: 'guardar', placed })
        if (refusal === FARM_REFUSAL.bagFull) this.ui.toast.show(BAG_FULL_NOTE.text)
        if (!refusal && entry && isMachineId(entry.frame)) {
          const scale = this.interior?.roomScale ?? 1
          const pt = tileToWorld(entry.position.x, entry.position.y, vec2())
          returning.set(placed, { frame: entry.frame, point: vec2(pt.x * scale, pt.y * scale) })
        } else this.ui.audio.play(refusal ? SOUND.denied : SOUND.toolStowed)
      },
      move: (id) => {
        this.stopForEditing()
        this.mover?.start(id)
      },
      playBlocked: () => this.playBlocked,
      walkTo: (u, v, onArrival) => this.walkTo(u, v, onArrival),
      walkBeside: (place, use) => this.walkBeside(place, use),
      horses: this.horses,
    })
  }

  /** The farm's repairs (#272): the owner's from the doc, a visitor's from the room. */
  private repairsNow(): RepairsView {
    if (this.session?.canWork) return repairsView(this.store.doc, this.store.now())
    return parseRepairsView((this.room?.state as Partial<FarmRoomView> | undefined)?.repairs)
  }

  private openBica(session: FarmSession, garden: GardenId) {
    const piece = this.map.pieces.find(
      (p) => p.piece === 'bica_quebrada' && (p.id === SECOND_BICA_ID) === (garden === 'second'),
    )
    if (!piece || !session.canWork) return
    const { bag, toast, audio } = this.ui
    const show = () => {
      session.reportPosition(this.player.position, this.player.facing, false)
      bag.open([
        bicaView(
          session.store.doc,
          garden,
          () => session.store.now(),
          (row) => {
            if (Object.values(row.short).some(Boolean)) {
              audio.play(SOUND.denied)
              toast.show(row.short.reis ? 'Faltam réis' : 'Faltam materiais')
              return
            }
            const result = session.run({ type: FARM_COMMAND.bica, garden, level: row.level })
            bag.close()
            if (result.refusal) {
              audio.play(SOUND.denied)
              toast.show(
                result.refusal === FARM_REFUSAL.spotTaken ? 'Libere espaço para a bica' : 'Confira a obra da bica',
              )
            }
          },
        ),
      ])
    }
    if (
      Math.hypot(this.player.position.x - piece.position.x, this.player.position.y - piece.position.y) <=
      PIECE_REACH_TILES
    )
      return show()
    if (!this.walkBeside({ position: piece.position, reach: PIECE_REACH_TILES, gap: SITE.stand }, show))
      toast.show('Chegue mais perto da bica.')
  }

  /** The garden's fence and its gate's sign (#139): the owner's from the doc, a visitor's from the room. */
  private makeGardenGate(session: FarmSession, shadows: GroundShadows, second?: FieldOrigin): GardenGate | undefined {
    const origin = second ? { u: second.u, v: second.v } : fieldZoneOrigin(this.map)
    if (!origin) return undefined
    const roomView = this.room?.state as Partial<FarmRoomView> | undefined
    const garden = second ? 'second' : 'first'
    const source: GardenSource = session.canWork
      ? { size: () => gardenSizeFor(this.store.doc, garden) }
      : second
        ? { size: () => this.secondGarden?.size ?? GARDEN_START }
        : {
            size: () => ({
              cols: roomView?.gardenCols || GARDEN_START.cols,
              rows: roomView?.gardenRows || GARDEN_START.rows,
            }),
          }
    return new GardenGate({
      garden,
      scene: this,
      origin,
      shadows,
      player: this.player,
      audio: this.ui.audio,
      effects: this.workEffects,
      space: this.space,
      source,
      reblock: () => this.clearing.reblockGround(),
      collision: () => this.map.collision,
      panned: () => this.pan.consumedGesture,
      tappable: {
        add: (piece, image) => this.interactions.addPiece(piece, image, GARDEN_SIGN_TARGET, session.canWork),
        moved: (pieceId, foot) => this.interactions.moveFoot(pieceId, foot),
      },
      owner: session.canWork
        ? {
            session,
            store: this.store,
            hud: this.ui.hud,
            flying: this.ui.flying,
            toast: this.ui.toast,
            walkBeside: (place, use) => this.walkBeside(place, use),
            lookAt: (x, y, ms) => this.walker.lookAt(x, y, ms),
            recentre: () => this.walker.recentre(),
            viewFollows: () => this.walker.viewFollows,
          }
        : undefined,
    })
  }

  /** Tio Cedinho's first-day tour (#137): it steps aside while a sheet, a menu, a show or Danilo holds the screen. */
  private makeTour(session: FarmSession, pieceImages: readonly Phaser.GameObjects.Image[]): CedinhoTour | undefined {
    const fieldOrigin = fieldZoneOrigin(this.map)
    if (!fieldOrigin) return undefined
    // Ana only teaches the first cast. Keep Cedinho quiet through later casts and between them, too.
    const fishing = () => this.fishing?.ownsTap || this.touch.rodHeld
    return new CedinhoTour({
      scene: this,
      store: this.store,
      fieldOrigin,
      isTilled: (u, v) => this.ground.terrainOf(u, v) === GROUND_TERRAIN.tilled,
      piece: (name) => {
        const foot = this.map.pieces.find((piece) => piece.piece === name)?.position
        const image = pieceImages.find((candidate) => candidate.name === name)
        return foot && image ? { foot, image } : undefined
      },
      farmerFoot: () => this.player.sprite,
      hudBottomRowTop: () => Math.min(this.cornerTop, this.ui.chip.top ?? Infinity),
      skip: () => session.run(SKIP_TOUR_COMMAND),
      play: (id, semitones, gain) => {
        if (!fishing()) this.ui.audio.play(id, semitones, gain)
      },
      quiet: () => this.screenHeld || fishing() || (this.jar?.takesStage ?? false),
      view: {
        lookAt: (x, y, ms) => this.walker.lookAt(x, y, ms),
        recentre: () => this.walker.recentre(),
        viewFollows: () => this.walker.viewFollows,
        farmerBusy: () =>
          this.playBlocked ||
          this.currentArea !== MAP_ID.farm ||
          this.player.isMoving ||
          (this.queue?.chores.isBusy ?? false),
      },
    })
  }

  /** The jar on the porch (#206): it opens once its owner is out in the yard with nothing else going on. */
  private makePorchJar(session: FarmSession, pieceImages: readonly Phaser.GameObjects.Image[]): PorchJar | undefined {
    const house = pieceImages.find((image) => image.name === FARM_PIECE.house)
    if (!house) return undefined
    const { lighting } = this.look
    if (!session.canWork) return new PorchJar({ scene: this, house, lighting })
    return new PorchJar({
      scene: this,
      house,
      lighting,
      owner: {
        session,
        hud: this.ui.hud,
        audio: this.ui.audio,
        player: this.player,
        space: this.space,
        outdoors: () => this.currentArea === MAP_ID.farm,
        quiet: () =>
          this.mapIn && !this.screenHeld && !this.playBlocked && !this.mailbox?.isOpen && !this.fishing?.ownsTap,
      },
    })
  }

  private get gardenBusy() {
    return !!(this.gardenGate?.busy || this.secondGate?.busy)
  }

  /** An edit, a sheet, the menu, bubbles, a show or Danilo's lines hold the screen. */
  private get screenHeld(): boolean {
    return (
      !!this.mover?.active ||
      this.bubbles.isOpen ||
      this.ui.bag.isOpen ||
      this.ui.hud.isMenuOpen ||
      this.ui.levelUp.shownLevel !== null ||
      this.gardenBusy ||
      (this.danilo?.speaking ?? false)
    )
  }

  /** The seed crate's sheet and its feel (#135). */
  private makeSeedCrate(session: FarmSession): SeedCrate {
    return new SeedCrate({
      scene: this,
      session,
      bag: this.ui.bag,
      hud: this.ui.hud,
      toast: this.ui.toast,
      audio: this.ui.audio,
    })
  }

  private setUpTimers(): void {
    this.time.addEvent({ delay: FARM_REFRESH_MS, loop: true, callback: () => this.refresh() })
    this.store.onChange(() => {
      this.clearing.sync()
      this.ui.hud.updateEnergy(this.store.now())
      if (!this.ui.bag.showingBag) this.ui.bag.refresh()
      // The can's water and the seeds left change as the farmer works.
      this.touch.refreshToolChip()
      this.touch.refreshOpenSeedArc()
      this.tour?.refresh()
      this.repairPieces?.sync()
    })
  }

  /** A friend's farm shows what its owner does on it. */
  private showOwnerAtWork(interior: FarmInterior): void {
    const deeds = this.remoteFarmers?.deeds
    if (!deeds) return
    new OthersOnFarm({
      scene: this,
      deeds,
      effects: this.workEffects,
      audio: this.ui.audio,
      popCrop: ({ u, v }) => (interior.estufa ?? this.crops).popAt(u, v),
      refreshPlots: () => (interior.estufa ? interior.estufa.sync() : this.visitorPlots?.refresh()),
      animals: () => interior.coop.room,
      imageOf: (pieceId) => interior.imageOf(pieceId),
    })
  }

  /** Once a second: water runs out, crops move on, energy refills, the box is paid at midnight. */
  private refresh(): void {
    if (!this.session) return
    const now = this.store.now()
    if (!this.invitation && this.session.canWork && this.room && invitationReady(this.store.doc, now))
      this.invitation = new GateInvitation(this, this.farmEntrance(), this.room, this.store.doc)
    this.visitorPlots?.refresh()
    this.plots?.refresh()
    this.clearing.sync()
    // A growing fence can put its sign under a tree crown. Let a nearby farmer see it.
    for (const gate of [this.gardenGate, this.secondGate]) {
      if (!gate?.fence.sign.visible) continue
      const { u, v } = gate.fence.signFoot
      if (Math.hypot(this.player.position.x - u, this.player.position.y - v) > PIECE_REACH_TILES) continue
      const { x, y } = gate.signCentre()
      this.look.occlusion.reveal(x, y, 2 * FARM_REFRESH_MS, true)
    }
    this.ui.hud.updateEnergy(now)
    this.meals?.refresh()
    this.tour?.refresh(now)
    // A visitor sees a repair Tio finished on the owner's farm (the room's view).
    this.repairPieces?.sync()
  }

  /** Pause normal play while disconnected or a farm edit is in progress. */
  private get playBlocked(): boolean {
    return (
      this.meals?.isEating ||
      this.thefts?.dog?.story.busy ||
      this.dogNameSheet?.busy ||
      this.invitation?.isOpen ||
      this.bench?.open ||
      this.interior?.busy ||
      this.interior?.coop.milking ||
      this.repairPieces?.site?.busy ||
      this.waitingAtGate ||
      !!this.mover?.active ||
      (this.connection?.blocksPlay ?? false) ||
      this.gardenBusy
    )
  }

  /** The top of the buttons at the screen's bottom right: boxes and pins stay above it. */
  private get cornerTop(): number {
    return this.voice?.top ?? this.ui.bag.buttonTop
  }

  /** What scripted checks read of the farm (`window.__ff2`). */
  readonly debugView = new FarmDebugView(() => ({
    mover: this.mover,
    map: this.map,
    ground: this.ground,
    store: this.store,
    session: this.session,
    connection: this.connection,
    remoteFarmers: this.remoteFarmers,
    voice: this.voice,
    plots: this.plots,
    crops: this.crops,
    player: this.player,
    fishing: this.fishing,
    effects: this.workEffects,
    work: this.work,
    touch: this.touch,
    painter: this.painter,
    farmerPin: this.farmerPin,
    chip: this.ui.chip,
    takenOver: this.ui.takenOver,
    toast: this.ui.toast,
    bag: this.ui.bag,
    hud: this.ui.hud,
    gifts: this.ui.gifts,
    costTag: this.ui.costTag,
    labels: this.ui.labels,
    secondGate: this.secondGate,
    gardenGate: this.gardenGate,
    tour: this.tour,
    area: this.areaControl,
    mailbox: this.mailbox,
    jar: this.jar,
  }))

  /** Walks the player to a ground point (tiles) along a path around obstacles. A walk order drops pending work. */
  walkTo(u: number, v: number, onArrival?: () => void): boolean {
    this.dropWork()
    return this.walker.walkTo(u, v, onArrival)
  }

  /** Walks the player to the nearest place beside something and uses it there. It drops pending work, as any walk. */
  private walkBeside(place: UsePlace, use: () => void): boolean {
    this.dropWork()
    return this.walker.walkBeside(place, use)
  }

  /** Whether a straight step between two ground points (tiles) meets nothing, in the yard or in the room he is in. */
  private isStepClear(from: Vec2, to: Vec2): boolean {
    return isLineClear((this.interior?.roomMap ?? this.map).collision, from, to)
  }

  private dropWork(): void {
    this.decorations?.stand()
    this.queue?.chores.clear()
  }

  /** On a friend's farm, the good luck powder the player threw there today (#359). */
  private showLuck(): void {
    const { doc } = this.store
    const ownerId = this.session && !this.session.canWork ? doc.steal.visit?.ownerId : undefined
    const received = (this.room?.state as FarmRoomView | undefined)?.luckReceived ?? 0
    this.ui.hud.setLuck(ownerId === undefined ? null : luckCounts(doc, ownerId, received, this.store.now()))
  }

  /** The day's theft counts for this farm, on the HUD's tag (#651). */
  private showThefts(): void {
    const state = this.room?.state as FarmRoomView | undefined
    const visited =
      this.session && !this.session.canWork
        ? { suffered: state?.theftsSuffered ?? 0, ceiling: state?.theftCeiling ?? 0 }
        : null
    this.ui.hud.setThefts(theftCounts(this.store.doc, this.store.now(), visited))
  }

  override update(_time: number, deltaMs: number): void {
    if (!this.session || this.frozen) return
    try {
      this.step(deltaMs)
    } catch (error) {
      reportClientError(error)
    }
  }

  /** Whether this farm has water to fish in. */
  private get hasWater(): boolean {
    return this.map.zones.some((zone) => zone.kind === ZONE_KIND.water)
  }

  /** The farmer with the rod (#420): casts, holds it out, hauls while a fish fights, puts it away. */
  private poseAngler(state: FishingState): void {
    const player = this.player
    if (state === FISHING_STATE.casting) {
      this.ui.chip.hide()
      player.startWorkThen(CHARACTER_CYCLE.cast, CHARACTER_CYCLE.fish)
    } else if (state === FISHING_STATE.fighting) player.loopWork(CHARACTER_CYCLE.reel)
    else if (state === FISHING_STATE.reeling) player.loopWork(CHARACTER_CYCLE.fish)
    else if (state === FISHING_STATE.idle) player.endWork()
  }

  private step(deltaMs: number): void {
    this.repairPieces?.site?.update(deltaMs, this.currentArea === MAP_ID.farm)
    this.syncEdit?.()
    this.oven?.update(!!this.mover?.active || this.currentArea !== MAP_ID.farm, this.bubbles.selectedPiece)
    this.nursery?.update(!!this.mover?.active || this.currentArea !== MAP_ID.farm, this.bubbles.selectedPiece)
    this.monjolo?.update(!!this.mover?.active || this.currentArea !== MAP_ID.farm)
    this.bench?.update(!!this.mover?.active || this.currentArea !== MAP_ID.farm)
    this.mover?.update(deltaMs, this.connection?.blocksPlay ?? false)
    const paused = this.playBlocked
    this.work.update(deltaMs, paused)
    if (!paused) this.touch.putSpentAway()
    this.clearing.update(deltaMs, paused)
    this.queue?.update(paused)
    this.fishing?.update(deltaMs, paused)
    this.walker.update(deltaMs, paused || !!this.interior?.resting)
    this.interior?.update()
    this.farmerPin.update(
      this.time.now,
      this.gardenGate?.guidesView || this.secondGate?.guidesView || this.tour?.guidesView || this.interior?.guidesView,
    )
    if (
      !this.interior?.busy &&
      !this.gardenGate?.movesFarmer &&
      !this.secondGate?.movesFarmer &&
      !this.horses.movesFarmer
    )
      this.session!.reportPosition(this.player.position, this.player.facing, this.player.isMoving)
    this.remoteFarmers?.update(performance.now(), this.mover?.building, this.interior?.visitorView)
    this.horses.update(deltaMs)
    this.othersFishing?.update()
    this.voice?.update(performance.now(), deltaMs)
    this.decorations?.update(deltaMs, this.store.now(), this.currentArea !== MAP_ID.farm, !!this.mover?.active)
    this.thefts?.update()
    this.showThefts()
    this.showLuck()
    this.danilo?.update()
    this.queue?.pins.update()
    this.remoteFarmers?.updateNames()
    this.jar?.update()
    this.gardenGate?.update()
    this.secondGate?.update()
    // Coming home, what the porch jar has to show comes first (#206).
    if (this.mapIn && !this.jar?.takesStage) this.tour?.start()
    this.tour?.update(deltaMs)
    if (this.player.stepLanded && !this.player.riding) {
      const { x, y } = this.player.position
      this.soundscape.playStep(x, y)
      this.stepDust.puff(x, y)
    }
    this.crops.update(this.time.now, this.player.sprite.x, this.player.sprite.y)
    this.crops.sway()
    this.plots?.holdCan(this.painter.isHolding && this.painter.action === ACTION.water)
    const feet = this.grassFeet
    feet.length = 1
    feet[0] = this.player.sprite
    this.remoteFarmers?.appendFeet(feet)
    const danilo = this.danilo?.foot()
    if (danilo) feet.push(danilo)
    this.fence.gates.update(this.time.now, feet, this.player.position)
    this.decorations?.greet(deltaMs, feet)
    this.look.update(deltaMs, this.player.sprite, feet, this.store.now())
    this.soundscape.update(deltaMs, this.store.now(), this.look.lighting.hour.minute)
    if (
      this.mapIn &&
      this.currentArea === MAP_ID.farm &&
      !this.playBlocked &&
      !this.screenHeld &&
      !this.mailbox?.isOpen &&
      !this.tour?.step &&
      !document.hidden &&
      !this.fishing?.ownsTap &&
      !this.jar?.takesStage &&
      !this.player.isMoving
    )
      this.invitation?.update(this.player.position, this.ui.toast, this.ui.audio)
    this.werewolf?.update(
      this.store.now(),
      this.store.doc,
      feet,
      deltaMs,
      this.mapIn &&
        this.currentArea === MAP_ID.farm &&
        !document.hidden &&
        !this.playBlocked &&
        !this.screenHeld &&
        !this.mailbox?.isOpen &&
        !this.fishing?.ownsTap &&
        !this.jar?.takesStage &&
        !this.tour?.step &&
        !this.store.doc.energy.sleep,
    )
    this.ui.hud.updateClock(this.look.lighting.hour, this.sky)
  }
}

/** The farm's layout (#257): the owner's from their doc, a visitor's from the room the owner keeps. */
function layoutOfFarm(session: FarmSession, room: Room): FarmLayout {
  if (session.canWork) return session.store.doc.layout
  return parseFarmLayout((room.state as Partial<FarmRoomView> | undefined)?.layout)
}
