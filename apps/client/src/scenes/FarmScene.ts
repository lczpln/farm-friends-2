import {
  FARM_COMMAND,
  FARM_REFUSAL,
  WATERING_CAN_CHARGES,
  FARM_PIECE,
  isNearPiece,
  CROPS,
  DEFAULT_SPAWN,
  doorCentre,
  energyAt,
  FARM_MAP_FILE,
  fieldZoneOrigin,
  isNearWater,
  GroundTileset,
  loadTiledMap,
  GROUND_TERRAIN,
  readGround,
  tileToWorld,
  vec2,
  wildSpotsOf,
  worldToTile,
  type MapDoor,
  type MapPiece,
  type FarmMapFile,
  type CommandOutcome,
  type FarmCommand,
  type FarmRefusal,
  type GameMap,
  type Ground,
  type GroundTilesetData,
  type TiledMap,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import { CONNECTION_TEXT, RECONNECT_AFTER_MS } from '../constants/net'
import { devFarmRequest } from '../net/devFarmRequest'
import { Veil } from '../ui/kit/Veil'
import { TakenOverPanel } from '../ui/TakenOverPanel'
import type { FarmSession } from '../farm/FarmSession'
import { VisitorPlots } from '../farm/VisitorPlots'
import { ConnectionWatch } from '../net/ConnectionWatch'
import { joinFarmRoom } from '../net/joinRoom'
import { reloadIfOutdated } from '../net/outdatedClient'
import { ownFarmerName } from '../net/ownFarmerName'
import { OwnerFarmSession, VisitorFarmSession } from '../net/OnlineFarmSession'
import { RemoteFarmers } from '../net/RemoteFarmers'
import { DaniloOnFarm } from '../farm/DaniloOnFarm'
import { MapLoading } from '../ui/MapLoading'
import { GameAudio } from '../audio/GameAudio'
import { playButtonSounds } from '../ui/kit/buttonSounds'
import { ENTRY_MUSIC, SOUND } from '../constants/audio'
import { farmMapKey, GROUND_TILESET_INFO_KEY, GROUND_TILESET_TEXTURE_KEY } from '../constants/assets'
import { FARM_REFRESH_MS, WELL_SPLASH, WELL_USE } from '../constants/farm'
import { ACTION_KEYS, TAP_MAX_TRAVEL_ART_PX } from '../constants/input'
import {
  ACTION,
  ACTION_ICONS,
  DOUBLE_TAP_MS,
  MAX_SEED_BUBBLES,
  PAINT_ACTIONS,
  WORK_MARK_NO_ENERGY,
  ZONE_KIND,
  type ActionId,
} from '../constants/interaction'
import { SCENE_KEY } from '../constants/scenes'
import { TOUCH_FEEDBACK, LOW_ENERGY, PAPER_PANEL_KEY, VISIT_LABEL } from '../constants/ui'
import { DebugOverlay } from '../debug/DebugOverlay'
import { exposeDebugApi } from '../debug/debugApi'
import { reportClientError } from '../debug/errorReporter'
import { Player } from '../entities/Player'
import { CropLayer } from '../farm/CropLayer'
import { FarmPlots, type PlotOutcome } from '../farm/FarmPlots'
import { FarmSoundscape } from '../farm/FarmSoundscape'
import { CameraPan } from '../input/CameraPan'
import { KeyboardDirection } from '../input/KeyboardDirection'
import { listenForTaps } from '../input/TapToWalk'
import { ActionBubbles } from '../interaction/ActionBubbles'
import { DoubleTap } from '../interaction/DoubleTap'
import type { BubbleOption, ChosenAction, Interactable } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { SoilPainter, type Cell } from '../interaction/SoilPainter'
import { GameClock } from '../state/GameClock'
import type { PlayerStore } from '../state/PlayerStore'
import { BagPanel } from '../ui/BagPanel'
import { FlyingIcons } from '../ui/kit/FlyingIcons'
import { FloatingLabels } from '../ui/kit/FloatingLabels'
import { LevelUpCelebration } from '../ui/levelUp/LevelUpCelebration'
import { StarReveal } from '../ui/StarReveal'
import { Toast } from '../ui/kit/Toast'
import { GameFeedback } from '../state/GameFeedback'
import { FarmFeel } from '../farm/FarmFeel'
import { createFarmBagViews, type FarmBagViews } from '../farm/bagViews'
import { EnergyCostTag } from '../ui/EnergyCostTag'
import { FarmHud } from '../ui/FarmHud'
import { FarmerPin } from '../ui/FarmerPin'
import { createPaperPanelTexture } from '../ui/paperPanelTexture'
import { createWorkMarkTextures } from '../work/workMarkTextures'
import { ToolChip, type ToolLook } from '../ui/hud/ToolChip'
import { WorkQueue, type WorkJob } from '../work/WorkQueue'
import { WorkEffects } from '../farm/WorkEffects'
import { FishingSpot } from '../fishing/FishingSpot'
import { bobberSpot, fishingStand } from '../fishing/fishingStand'
import { StepDust } from '../farm/StepDust'
import { FarmerGhost } from '../world/FarmerGhost'
import { OcclusionCutout } from '../world/OcclusionCutout'
import { OcclusionFade } from '../world/OcclusionFade'
import { WorldLighting } from '../world/WorldLighting'
import { DEBUG_LIGHT_MINUTE } from '../debug/debugFlags'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { EFFECT, PIECE_SQUASH, WORK_LOOK } from '../constants/effects'
import { squashFeel } from '../ui/kit/feel'
import { FARMER_HEAD_ABOVE_FOOT } from '../constants/character'
import { GroundLayer } from '../world/GroundLayer'
import { GrassBends } from '../world/GrassBends'
import { WaterLife } from '../world/WaterLife'
import { AmbientLife } from '../world/AmbientLife'
import { createPieceLayer } from '../world/PieceLayer'
import { FarmClearing } from '../farm/FarmClearing'
import { isWildAction, WILD_TEXT, type WildAction } from '../constants/wilds'
import type { GroundShadows } from '../world/GroundShadows'
import { requestTravel } from '../net/requestTravel'
import { doorOfTarget, fadeToMap, sceneOfMap } from '../world/travel'
import { exposeWorldDebugApi } from '../debug/worldDebugApi'
import { WorldWalker } from '../world/WorldWalker'
import { showNameCard } from '../ui/NameCard'
import { litGroundOfMap, worldBoundsOf, type WorldBounds } from '../world/worldBounds'
import type { FarmSceneData } from './entry/entryScreen'
import type { WildStagesView } from '../farm/FarmWilds'
import { releaseEntryArt } from './gameAssets'

/** Refusals worth a "no" sound (the others only mean "nothing to do on this cell"). */
const REFUSALS_TO_SOUND: ReadonlySet<FarmRefusal> = new Set(['no-seed', 'can-empty', 'wild-in-the-way'])
/** Sound of each piece of plot work. */
const WORK_SOUND: Partial<Record<ActionId, string>> = {
  [ACTION.till]: SOUND.till,
  [ACTION.plant]: SOUND.plant,
  [ACTION.water]: SOUND.water,
  [ACTION.harvest]: SOUND.harvest,
}

/**
 * The player's farm: ground, pieces, crops, the walking farmer and their work, the HUD and the bag. Plays through a
 * FarmSession on the farm room: the server decides everything and the scene shows its prediction, with the other
 * players in the room walking around. There is no play without the server.
 */
export class FarmScene extends Phaser.Scene {
  private map!: GameMap
  /** The cache key of the farm map variant in play. */
  private mapKey = ''
  private ground!: Ground
  private groundLayer!: GroundLayer
  private player!: Player
  private store!: PlayerStore
  private session: FarmSession | undefined
  private room: Room | undefined
  private remoteFarmers: RemoteFarmers | undefined
  /** Danilo's midnight round, his lines and his note (on the farm room only). */
  private danilo: DaniloOnFarm | undefined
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
  private pan!: CameraPan
  /** The camera on whole art pixels (follow and pans), so the world never wobbles as it glides. */
  private painter!: SoilPainter
  private chip!: ToolChip
  private work!: WorkQueue
  private hud!: FarmHud
  private farmerPin!: FarmerPin
  private bag!: BagPanel
  private toast!: Toast
  private veil!: Veil
  private loading!: MapLoading
  private takenOver!: TakenOverPanel
  private levelUp!: LevelUpCelebration
  /** New on every load: Phaser restarts a scene on the same object, and a bus kept from the load before would still
   * drive that load's destroyed views (the game froze on the next blow after a reload, Lucas 2026-12-12). */
  private feedback!: GameFeedback
  private bagViews!: FarmBagViews
  private costTag!: EnergyCostTag
  private audio!: GameAudio
  private soundscape!: FarmSoundscape
  private stepDust!: StepDust
  private occlusion!: OcclusionFade
  private grass!: GrassBends
  private farmerGhost!: FarmerGhost
  private lighting!: WorldLighting
  private shadows!: GroundShadows
  private ambient!: AmbientLife
  /** Fishing at the pond; only on one's own farm. */
  private fishing: FishingSpot | undefined
  private doubleTap!: DoubleTap
  private lastTapped: Interactable | undefined
  private lowEnergyWarned = false
  /** One bar jolt, note and sound per zero-energy drag gesture (each refused cell still shakes its own mark). */
  private dragNoEnergyShown = false
  /** The well's piece, which squashes when the can is filled. */
  private well: Phaser.GameObjects.Image | undefined
  private readonly scratch = vec2()
  /** The last action chosen in the bubbles (scripted checks). */
  lastAction: ChosenAction | undefined
  /** Holds the simulation step still while scripted checks drag or cut the socket; pointer events still reach the scene. */
  frozen = false
  private entry: FarmSceneData = {}

  constructor() {
    super(SCENE_KEY.farm)
  }

  init(data: FarmSceneData): void {
    this.entry = data
  }

  create(): void {
    releaseEntryArt(this)
    this.feedback = new GameFeedback()
    this.doubleTap = new DoubleTap(DOUBLE_TAP_MS)
    this.lastTapped = undefined
    this.lowEnergyWarned = false
    this.frozen = false
    this.loading = new MapLoading(this)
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
    const request = devFarmRequest(window.location.search)
    const visit = request.visit ?? ''
    let session: FarmSession
    let room: Room
    try {
      const joined = await joinFarmRoom(request)
      // The server says the player is in the village (they left the game there): open it.
      if (joined.onMap) {
        this.scene.start(sceneOfMap(joined.onMap))
        return
      }
      loading.reached('joined')
      room = joined.room
      this.loadFarmMap(joined.farmMap ?? FARM_MAP_FILE.plain)
      const clock = new GameClock()
      const wilds = wildSpotsOf(this.map)
      session = visit
        ? await VisitorFarmSession.start(room, clock, this.ground, wilds)
        : await OwnerFarmSession.start(room, clock, this.ground, wilds, fieldZoneOrigin(this.map))
    } catch (error) {
      if (reloadIfOutdated(error, this, loading)) return
      console.error('[farm] could not join the farm room', error)
      loading.offline()
      this.time.delayedCall(RECONNECT_AFTER_MS, () => {
        loading.retrying()
        void this.connect()
      })
      return
    }
    if (!this.scene.isActive()) {
      session.close()
      return
    }
    loading.reached('doc')
    this.room = room
    const start = visit ? this.map.spawns.get(DEFAULT_SPAWN)! : session.store.doc.location
    this.build(session, worldBoundsOf(this.map), start)
    this.connection = new ConnectionWatch(
      this,
      room,
      { toast: this.toast, veil: this.veil, takenOver: this.takenOver },
      () => this.onConnectionLost(),
    )
    loading.built()
    await this.player.ready.catch((error: unknown) => console.error('[farm] the farmer could not be dressed', error))
    if (!this.scene.isActive()) return
    loading.finish(
      () => {
        if (this.entry.arrived) showNameCard(this, this.store.doc.farm.name)
        this.danilo?.allowNotes()
      },
      () => this.audio.play(SOUND.mapReady),
    )
  }

  /** The seat is gone for good (the server restarted, a long outage): load the farm again. */
  private onConnectionLost(): void {
    if (!this.scene.isActive()) return
    this.time.delayedCall(RECONNECT_AFTER_MS, () => this.scene.restart(this.entry))
  }

  /** Builds the farm once its session is ready. */
  private build(session: FarmSession, bounds: WorldBounds, spawn: Vec2): void {
    this.session = session
    this.store = session.store
    this.ground = session.ground
    this.groundLayer = new GroundLayer(this, this.mapKey, this.ground, GROUND_TILESET_TEXTURE_KEY)
    const { images: pieceImages, shadows } = createPieceLayer(this, this.map, bounds)
    this.well = pieceImages.find((image) => image.name === FARM_PIECE.well)
    this.shadows = shadows
    this.crops = new CropLayer(this)
    const crops = this.crops
    // The owner's doc lays their plots; a visitor's doc is their own farm's, so the room's plots draw this one.
    if (session.canWork) this.plots = new FarmPlots(session, this.groundLayer, crops, () => this.clearing?.sync())
    else if (this.room) this.visitorPlots = new VisitorPlots(this.room, this.ground, this.groundLayer, crops)
    this.workEffects = new WorkEffects(this)
    this.stepDust = new StepDust(this.ground, this.workEffects)
    const waterLife = new WaterLife(this, this.ground, GROUND_TERRAIN.water)
    this.occlusion = new OcclusionFade(pieceImages, pieceCoversPoint, new OcclusionCutout(this))
    this.grass = new GrassBends(this, pieceImages)
    this.lighting = new WorldLighting(this, litGroundOfMap(this.map), DEBUG_LIGHT_MINUTE)
    this.lighting.addPieceLights(pieceImages)
    this.ambient = new AmbientLife(this, pieceImages, waterLife.bank)
    if (this.room) {
      this.remoteFarmers = new RemoteFarmers(this, this.room)
      this.danilo = new DaniloOnFarm(this, this.room, {
        play: (id, semitones) => this.audio.play(id, semitones),
        pay: (reis, from, afterMs) => this.feedback.emit('paid', { reis, from, afterMs }),
        payout: () => (session.canWork ? session.store.doc.shipping.lastPayout : null),
        readNote: () => session.run({ type: 'readNote' }),
        box: pieceImages.find((image) => image.name === FARM_PIECE.shippingBox),
        toScreen: (world) => this.toScreen(world),
        dust: (at) => {
          const tile = worldToTile(at.x, at.y, { x: 0, y: 0 })
          this.workEffects.playAtPoint(EFFECT.dust, tile.x, tile.y)
        },
        carryLights: (target, lights) => this.lighting.carryLights(target, lights),
      })
    }
    session.on('cellsChanged', (cells) => {
      for (const cell of cells) this.groundLayer.refresh(cell.u, cell.v)
      this.plots?.refresh()
      this.clearing?.sync()
    })
    session.on('paid', (reis) => this.danilo?.paid(reis))
    session.on('answered', (command, outcome) => this.onAnswered(command, outcome))
    session.on('corrected', (position) => {
      this.work.clear()
      this.clearing?.stop()
      this.player.placeAt(position.x, position.y)
    })
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      session.close()
      this.session = undefined
      this.room = undefined
      this.remoteFarmers = undefined
      this.danilo?.destroy()
      this.danilo = undefined
      this.visitorPlots = undefined
      this.connection = undefined
    })
    this.interactions = new Interactions(this.map, pieceImages)
    this.bubbles = new ActionBubbles(
      this,
      (choice) => this.onAction(choice),
      (choice) => this.onBubblePress(choice),
    )

    this.player = new Player(this, spawn, this.map.collision, this.store.doc.look)
    this.lighting.carry(this.player.sprite)
    this.farmerGhost = new FarmerGhost(this, this.player.sprite)

    if (!this.textures.exists(PAPER_PANEL_KEY)) createPaperPanelTexture(this, PAPER_PANEL_KEY)
    createWorkMarkTextures(this)
    this.work = new WorkQueue(this, this.player, this.map.collision, (job) => this.performWork(job))
    this.painter = new SoilPainter(
      (cell, action, seedId, fromDrag) => this.markCell(cell, action, seedId, fromDrag),
      (cell) => this.isFieldCell(cell),
    )
    this.chip = new ToolChip(this, () => this.putToolAway())
    this.hud = new FarmHud(this, this.store, {
      playerName: () => ownFarmerName(this.room),
      play: (id, semitones) => this.audio.play(id, semitones),
      onMenuOpen: () => {
        this.bag.close()
        this.bubbles.close()
      },
    })
    this.costTag = new EnergyCostTag(this)
    this.audio = new GameAudio(this)
    this.bagViews = createFarmBagViews(session, (id) => this.audio.play(id))
    this.bag = new BagPanel(this, this.bagViews.bag, (id) => this.audio.play(id))
    this.toast = new Toast(this)
    this.veil = new Veil(this)
    this.clearing = new FarmClearing({
      scene: this,
      session,
      map: this.map,
      pieceImages,
      shadows,
      player: this.player,
      effects: this.workEffects,
      audio: this.audio,
      feedback: this.feedback,
      toast: this.toast,
      roomView: session.canWork ? undefined : (this.room?.state as WildStagesView | undefined),
      shakeLeavesLoose: (tree) => this.ambient.shakeLoose(tree),
      toScreen: (world) => this.toScreen(world),
      placed: (pieceId, foot) => this.interactions.moveFoot(pieceId, foot),
      added: (piece, image) => this.interactions.addPiece(piece, image),
      removed: (pieceId) => this.interactions.removePiece(pieceId),
      refused: (refusal) => this.onRefused(refusal),
    })
    // Playing here again takes a new seat, which ends the other tab's.
    this.takenOver = new TakenOverPanel(this, () => this.scene.restart(this.entry))
    if (session.visitedFarm !== null) {
      new Toast(this, VISIT_LABEL.top).hold(`${CONNECTION_TEXT.visiting} ${session.visitedFarm}`)
    }
    this.levelUp = new LevelUpCelebration(this, {
      hud: this.hud,
      bag: this.bag,
      audio: this.audio,
      farmerFeet: () => this.toScreen(this.player.sprite),
      hopFarmer: (look) => this.player.hop(look),
      raiseFarmer: (depth) => this.player.setRaised(depth),
    })
    new FarmFeel(this.feedback, {
      flying: new FlyingIcons(this),
      labels: new FloatingLabels(this),
      stars: new StarReveal(this),
      levelUp: this.levelUp,
      toast: this.toast,
      hud: this.hud,
      bag: this.bag,
      audio: this.audio,
      screen: () => ({ width: this.scale.width, height: this.scale.height }),
      farmer: () => this.farmerOnScreen(),
      payoutFrom: () => this.payoutFrom(),
    })
    if (session.canWork) {
      this.fishing = new FishingSpot(this, session, this.toast, {
        landed: (result, from) => {
          this.feedback.emit('harvested', { itemId: result.itemId!, qty: 1, screenX: from.x, screenY: from.y })
        },
        play: (id) => this.audio.play(id),
        toScreen: (world) => this.toScreen(world),
        noEnergy: () => this.feedback.emit('noEnergy', {}),
      })
    }
    this.soundscape = new FarmSoundscape(this, this.audio, this.ground, session.biome)
    this.audio.load(FarmSoundscape.soundIds(session.biome))
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.audio.stopAll())
    playButtonSounds(this, this.audio)
    this.audio.stopAcrossScenes(ENTRY_MUSIC)

    this.setUpInput()
    this.farmerPin = new FarmerPin(
      this,
      this.player.sprite,
      () => ({ top: this.hud.bottom, bottom: Math.min(this.bag.buttonTop, this.chip.top ?? Infinity) }),
      () => {
        this.audio.play(SOUND.tap)
        this.walker.recentre()
      },
    )
    this.setUpTimers()
    this.refresh()

    new DebugOverlay(this, this.map)
    exposeDebugApi(this.game, this, this.player, this.bubbles)
    exposeWorldDebugApi(this.game, this, {
      player: this.player,
      bubbles: this.bubbles,
      walkTo: (u, v) => this.walkTo(u, v),
      otherPlayers: () => this.remoteFarmers?.names ?? [],
      lighting: () => this.lighting.state(),
    })
  }

  private setUpInput(): void {
    const keyboard = this.input.keyboard ? new KeyboardDirection(this.input.keyboard) : undefined
    this.walker = new WorldWalker(this, this.player, this.map.collision, keyboard, () => {
      this.work.clear()
      this.clearing.stop()
      this.fishing?.cancel()
    })
    // No camera bounds: the player can walk to the map's edge and see the black world beyond it.
    this.walker.snapCamera()
    // A one-finger drag from a bubble, or with a tool in hand, paints tiles instead of panning (way 3).
    this.pan = new CameraPan(
      this,
      (over) => !this.startsOnUi(over) && !this.painter.paintsOnDrag,
      () => {
        this.walker.stopFollowing()
        this.bubbles.close()
      },
      (dx, dy) => this.walker.panBy(dx, dy),
    )
    const onResize = (size: Phaser.Structs.Size) => {
      this.cameras.main.setSize(size.width, size.height)
    }
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, onResize))
    if (this.input.keyboard) {
      for (const name of ACTION_KEYS) this.input.keyboard.addKey(name).on('down', () => this.onActionKey())
    }
    // Fishing takes a tap the moment the finger lands: the rhythm fight is about timing.
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (!this.playBlocked && this.fishing?.active) this.fishing.tap()
    })
    listenForTaps(this, (worldX, worldY, over) => this.onTap(worldX, worldY, over))
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => this.onPointerMove(pointer))
    this.input.on(Phaser.Input.Events.POINTER_UP, () => {
      this.dragNoEnergyShown = false
      this.painter.release()
      if (!this.painter.isHolding) this.costTag.hide()
    })
  }

  private setUpTimers(): void {
    this.time.addEvent({ delay: FARM_REFRESH_MS, loop: true, callback: () => this.refresh() })
    this.store.onChange(() => {
      this.clearing.sync()
      this.hud.updateEnergy(this.store.now())
      this.bag.refresh()
      // The can's water and the seeds left change as the farmer works.
      if (this.chip.isShown && this.lastAction) this.chip.show(this.toolLook(this.lastAction))
    })
  }

  /** Once a second: water runs out, crops move on, energy refills, the box is paid at midnight. */
  private refresh(): void {
    if (!this.session) return
    const now = this.store.now()
    this.visitorPlots?.refresh()
    this.plots?.refresh()
    this.clearing.sync()
    this.hud.updateEnergy(now)
  }

  // --- For scripted checks ------------------------------------------------------------------------------------------

  get playerStore(): PlayerStore {
    return this.store
  }

  get otherFarmerCount(): number {
    return this.remoteFarmers?.count ?? 0
  }

  /** 'up', 'reconnecting' or 'replaced' (scripted checks). */
  get connectionState(): string {
    return this.connection?.state ?? 'up'
  }

  takeOverButtonCentre(): { x: number; y: number } | null {
    return this.takenOver.buttonCentre()
  }

  /** The world cannot be played now: the connection is down or the farm is open elsewhere. */
  private get playBlocked(): boolean {
    return this.connection?.blocksPlay ?? false
  }

  get pendingCommandCount(): number {
    return this.session?.pendingCommands ?? 0
  }

  get notice(): Toast {
    return this.toast
  }

  get bagPanel(): BagPanel {
    return this.bag
  }

  get energyTag(): EnergyCostTag {
    return this.costTag
  }

  /** Whether the crop on a cell shows its thirst (scripted checks). */
  showsThirst(u: number, v: number): boolean {
    return this.crops.thirstyCells.includes(`${u},${v}`)
  }

  isRipe(u: number, v: number): boolean {
    return this.plots?.isRipe(u, v) ?? false
  }

  /** The ground at a cell. */
  soilAt(u: number, v: number): { terrain: string | undefined; wet: boolean } {
    return { terrain: this.ground.terrainOf(u, v), wet: this.ground.isWet(u, v) }
  }

  /** The work effects on show (debug checks). */
  get fishingDebug(): {
    state: string
    biome: string
    water: { u: number; v: number } | null
    bank: { u: number; v: number } | null
    msToTarget: number | null
    catchText: string | null
  } {
    // The water nearest the farmer (where a cast from here would land), and the bank to stand on for it.
    const into = bobberSpot(this.map, this.player.position)
    const bank = into ? fishingStand(this.map, into, this.player.position) : undefined
    return {
      state: this.fishing?.state ?? 'idle',
      biome: this.store.doc.farm.biome,
      water: into ? { u: into.x, v: into.y } : null,
      bank: bank ? { u: bank.x, v: bank.y } : null,
      msToTarget: this.fishing?.msToTarget() ?? null,
      catchText: this.fishing?.catchText ?? null,
    }
  }

  get workEffectsShown(): string[] {
    return this.workEffects.shown()
  }

  get pendingWork(): number {
    return this.work.pending.length
  }

  get toolInHand(): ActionId | undefined {
    return this.painter.isHolding ? this.painter.action : undefined
  }

  /** The farmer's pin's middle on the screen while the farmer is off it (scripted checks). */
  farmerPinCentre(): { x: number; y: number } | undefined {
    return this.farmerPin.centre()
  }

  doneButtonCentre(): { x: number; y: number } | undefined {
    return this.chip.doneButtonCentre()
  }

  /** Walks the player to a ground point (tiles) along a path around obstacles. A walk order drops pending work. */
  walkTo(u: number, v: number, onArrival?: () => void): boolean {
    this.work.clear()
    this.clearing.stop()
    return this.walker.walkTo(u, v, onArrival)
  }

  override update(_time: number, deltaMs: number): void {
    if (!this.session || this.frozen) return
    try {
      this.step(deltaMs)
    } catch (error) {
      reportClientError(error)
    }
  }

  private step(deltaMs: number): void {
    const paused = this.playBlocked
    this.work.update(deltaMs, paused)
    this.clearing.update(deltaMs, paused)
    this.fishing?.update(deltaMs, paused)
    this.walker.update(deltaMs, paused)
    this.farmerPin.update(this.time.now)
    this.session!.reportPosition(this.player.position, this.player.facing, this.player.isMoving)
    this.remoteFarmers?.update()
    this.danilo?.update()
    if (this.player.stepLanded) {
      const { x, y } = this.player.position
      this.soundscape.playStep(x, y)
      this.stepDust.puff(x, y)
    }
    this.crops.update(this.time.now, this.player.sprite.x, this.player.sprite.y)
    this.occlusion.update(deltaMs, this.player.sprite.x, this.player.sprite.y)
    this.farmerGhost.update(this.occlusion.hidingFarmer)
    this.grass.update([this.player.sprite, ...(this.remoteFarmers?.feet() ?? []), ...this.daniloFeet()])
    this.lighting.update(this.store.now())
    this.ambient.update(this.lighting.hour)
    this.soundscape.updateHour(this.lighting.hour.minute)
    this.hud.updateClock(this.lighting.hour.minute)
    this.shadows.update(this.lighting.hour.minute)
  }

  // --- Taps and bubbles ---------------------------------------------------------------------------------------------

  private startsOnUi(over: readonly Phaser.GameObjects.GameObject[]): boolean {
    return over.some(
      (o) =>
        this.bubbles.owns(o) ||
        this.chip.owns(o) ||
        this.hud.owns(o) ||
        this.bag.owns(o) ||
        this.farmerPin.owns(o) ||
        this.levelUp.owns(o) ||
        this.takenOver.owns(o) ||
        (this.danilo?.owns(o) ?? false),
    )
  }

  private daniloFeet(): { x: number; y: number }[] {
    const foot = this.danilo?.foot()
    return foot ? [foot] : []
  }

  /**
   * A tap never walks by itself: it opens bubbles where it landed, "walk" first (Lucas, 2026-12-05). A tap on a
   * bubble or the HUD is theirs; a drag that panned is not a tap. Two taps on a ripe plot harvest it.
   */
  private onTap(worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): void {
    if (this.fishing?.ownsTap(this.time.now)) return
    if (this.pan.consumedGesture || this.startsOnUi(over)) return
    if (this.playBlocked) return
    if (this.bag.isOpen) {
      this.bag.close()
      return
    }
    if (this.hud.isMenuOpen) {
      this.hud.closeMenu()
      return
    }
    const tile = worldToTile(worldX, worldY, this.scratch)
    const cell = cellOf(tile.x, tile.y)
    const painted = this.painter.tap(cell)
    if (painted === 'putDown') this.putToolAway()
    if (painted !== 'none') return
    if (this.doubleTap.tap(cell, this.time.now) && this.isRipe(cell.u, cell.v)) {
      this.bubbles.close()
      this.markCell(cell, ACTION.harvest)
      return
    }
    // A tap beside open bubbles only closes them (Lucas, 2026-12-10): the next tap opens new ones.
    if (this.bubbles.isOpen) {
      this.bubbles.close()
      return
    }
    const target = this.interactions.at(tile, over)
    const shown = this.shownTarget(target, cell)
    this.lastTapped = shown
    this.bubbles.show(shown)
    this.audio.play(SOUND.bubbles)
  }

  /** Filters a target's bubbles to what fits its cell (visitors only walk; plots only offer actions that fit). */
  private shownTarget(target: Interactable, cell: Cell): Interactable {
    if (!this.plots) return { ...target, actions: target.actions.filter((action) => action === ACTION.walk) }
    return target.target === `zone:${ZONE_KIND.plot}` ? this.plotTarget(target, cell.u, cell.v) : target
  }

  /** A plot's bubbles: the actions that fit its state, and the crop standing there outlined with the cell. */
  private plotTarget(target: Interactable, u: number, v: number): Interactable {
    const crop = this.crops.imageOn(u, v)
    return {
      ...target,
      actions: this.plots!.actionsAt(u, v, target.actions),
      outline: { ...target.outline, images: crop ? [crop] : [] },
    }
  }

  /** E or Space: a beat of the fight while fishing, else the bubbles of the nearest thing. */
  private onActionKey(): void {
    if (this.playBlocked) return
    if (this.fishing?.active) this.fishing.tap()
    else this.openNearest()
  }

  private openNearest(): void {
    if (this.playBlocked) return
    const target = this.interactions.nearest(this.player.position)
    if (!target) return
    const shown = this.shownTarget(target, cellOf(target.tile.x, target.tile.y))
    this.lastTapped = shown
    this.bubbles.show(shown)
    this.audio.play(SOUND.bubbles)
  }

  /** Painting actions, and planting once a seed is picked. "Plantar" itself opens the seed arc. */
  private isPaint(choice: ChosenAction): boolean {
    return PAINT_ACTIONS.has(choice.action) && (choice.action !== ACTION.plant || choice.seedId !== undefined)
  }

  private onAction(choice: ChosenAction): void {
    this.lastAction = choice
    if (this.isPaint(choice)) {
      // A tap on a paint bubble: its cell is marked and the tool comes out of the Bolsa into the hand until put away.
      this.painter.release()
      this.audio.play(this.painter.isHolding ? SOUND.toolTaken : SOUND.tap)
      if (this.painter.isHolding) this.chip.show(this.toolLook(choice))
      return
    }
    this.audio.play(SOUND.tap)
    this.putToolDown()
    if (choice.action === ACTION.plant) this.openSeedArc()
    else if (choice.action === ACTION.walk) this.walkTo(choice.tile.x, choice.tile.y)
    else if (choice.action === ACTION.drawWater) this.goToWell()
    else if (choice.action === ACTION.ship) this.walkTo(choice.tile.x, choice.tile.y, () => this.openShippingBox())
    else if (choice.action === ACTION.fish) this.goFishing(choice.tile)
    else if (isWildAction(choice.action) && choice.pieceId !== undefined) this.goClear(choice.pieceId, choice.action)
    else if (choice.action === ACTION.travel) this.goThrough(doorOfTarget(this.map, choice.target))
  }

  /** "Roçar" or "Cortar": the farmer walks to the piece and clears it (marked plot work waits). */
  private goClear(pieceId: number, action: WildAction): void {
    this.work.clear()
    this.walker.stopFollowing()
    this.clearing.order(pieceId, action)
  }

  /** The gate: the farmer walks into it, the room lets them through (server's call) and the village opens. */
  private goThrough(door: MapDoor | undefined): void {
    const room = this.room
    if (!door || !room) return
    const centre = doorCentre(door)
    this.walkTo(centre.x, centre.y, () => {
      // The room judges where the farmer stands: report the stop before asking.
      this.session?.reportPosition(this.player.position, this.player.facing, false)
      void requestTravel(room, door.name).then((mapId) => {
        if (!this.scene.isActive()) return
        if (mapId) fadeToMap(this, mapId)
        else this.audio.play(SOUND.denied)
      })
    })
  }

  /** The chip for the tool in hand: the can and its water, a seed and how many are left, or the hoe. */
  private toolLook(choice: ChosenAction): ToolLook {
    const doc = this.store.doc
    if (choice.action === ACTION.water) {
      const max = WATERING_CAN_CHARGES[doc.tools.tiers.regador] ?? WATERING_CAN_CHARGES[0]!
      return { iconId: ACTION_ICONS.water, water: { left: doc.tools.canCharges, max } }
    }
    if (choice.seedId) {
      const count = doc.inventory.find((s) => s.itemId === choice.seedId && s.quality === 0)?.qty ?? 0
      return { iconId: choice.seedId, count }
    }
    return { iconId: ACTION_ICONS[choice.action] }
  }

  /** A refusal worth a sound says no; a single hoe tap on already tilled soil also shakes its mark. */
  private onRefused(refusal: FarmRefusal, cell?: Cell, fromDrag = false): void {
    if (refusal === FARM_REFUSAL.cannotTill) {
      if (fromDrag) return
      this.audio.play(SOUND.denied)
      if (cell) this.work.refuse(cell)
      return
    }
    if (refusal === FARM_REFUSAL.noEnergy) {
      if (cell) this.work.refuse(cell, WORK_MARK_NO_ENERGY)
      if (fromDrag && this.dragNoEnergyShown) return
      if (fromDrag) this.dragNoEnergyShown = true
      this.feedback.emit('noEnergy', cell ? { cell } : {})
      return
    }
    if (REFUSALS_TO_SOUND.has(refusal)) this.audio.play(SOUND.denied)
    if (refusal === FARM_REFUSAL.canEmpty) this.feedback.emit('canRefused', {})
    if (refusal === FARM_REFUSAL.wildInTheWay) this.toast.show(WILD_TEXT.clearFirst, ACTION_ICONS.cut)
  }

  /** The planting arc: the newest seeds the bag holds, with their counts. */
  private openSeedArc(): void {
    const target = this.lastTapped
    if (!target) return
    const seeds: BubbleOption[] = []
    for (let i = CROPS.length - 1; i >= 0 && seeds.length < MAX_SEED_BUBBLES; i--) {
      const crop = CROPS[i]!
      const count = this.store.doc.inventory.find((s) => s.itemId === crop.seedId && s.quality === 0)?.qty ?? 0
      if (count > 0) seeds.push({ action: ACTION.plant, iconId: crop.seedId, seedId: crop.seedId, count })
    }
    if (seeds.length === 0) {
      this.audio.play(SOUND.denied)
      return
    }
    this.bubbles.showSeeds(target, seeds)
    this.audio.play(SOUND.bubbles)
  }

  private onBubblePress(choice: ChosenAction): void {
    if (!this.isPaint(choice)) return
    this.dragNoEnergyShown = false
    this.putToolDown()
    // The camera holds still while painting: the farmer starts working at once, and a camera that followed them
    // would slide the ground under the finger.
    this.walker.stopFollowing()
    this.painter.press(choice.action, cellOf(choice.tile.x, choice.tile.y), choice.seedId)
  }

  /** One finger down and travelling while painting: mark the cell under it. Two fingers pan instead. */
  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!pointer.isDown || !this.painter.paintsOnDrag || this.pan.consumedGesture) return
    if (Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY) <= TAP_MAX_TRAVEL_ART_PX) return
    this.bubbles.close()
    const world = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2
    const tile = worldToTile(world.x, world.y, this.scratch)
    this.painter.dragOver(cellOf(tile.x, tile.y))
    this.costTag.show(this.markedEnergy(), pointer.x, pointer.y)
  }

  // --- Work -----------------------------------------------------------------------------------------------------

  private markedEnergy(): number {
    const plots = this.plots
    return plots ? this.work.pending.reduce((sum, job) => sum + plots.energyOf(job.action), 0) : 0
  }

  /** Marks a cell for the farmer, where the action can be done there (in the field, by the farm rules). */
  private markCell(cell: Cell, action: ActionId, seedId?: string, fromDrag = false): boolean {
    if (!this.plots || !this.isFieldCell(cell)) return false
    const job: WorkJob = { u: cell.u, v: cell.v, action, seedId, fromDrag }
    const refusal = this.plots.check(job, this.work.pending)
    if (refusal) {
      this.onRefused(refusal, cell, fromDrag)
      return false
    }
    return this.work.add(job)
  }

  /** A cell the plot tools can ever work: in the field, with nothing built on it. */
  private isFieldCell(cell: Cell): boolean {
    return (
      this.interactions.cellInZone(cell.u, cell.v, ZONE_KIND.plot) &&
      !this.map.collision.isBlockedAt(cell.u + CELL_CENTRE, cell.v + CELL_CENTRE)
    )
  }

  /** The farmer reached a marked cell: apply the farm rule, then sound and HUD. Returns false when refused. */
  private performWork(job: WorkJob): boolean {
    if (!this.plots) return false
    // A ripe crop about to be pulled jumps from where it stood (its cell's image goes with the rule).
    if (job.action === ACTION.harvest && !this.plots.check(job, [])) this.crops.popAt(job.u, job.v)
    const outcome = this.plots.perform(job)
    const look = WORK_LOOK[job.action]
    if (look && !outcome.refusal) {
      if (look.arc) {
        const from = this.player.pointOf(look.arc.from)
        this.workEffects.throwOnto(look.arc, look.effect, from, this.player.sprite.depth, job.u, job.v)
      } else this.workEffects.playAt(look.effect, job.u, job.v)
    }
    this.afterWork(outcome, job)
    if (this.work.pending.length <= 1 && !this.painter.paintsOnDrag) this.costTag.hide()
    return !outcome.refusal
  }

  private afterWork(outcome: PlotOutcome, job: WorkJob): void {
    if (outcome.refusal) {
      this.onRefused(outcome.refusal, job, job.fromDrag)
      return
    }
    const sound = WORK_SOUND[outcome.action]
    if (sound) this.audio.playInRow(sound)
    const at = this.cellOnScreen(job.u, job.v)
    this.feedback.emit('worked', { energy: this.plots?.energyOf(outcome.action) ?? 0, screenX: at.x, screenY: at.y })
    if (outcome.action === ACTION.water && this.store.doc.tools.canCharges === 0) {
      const farmer = this.farmerOnScreen()
      this.feedback.emit('canEmptied', { screenX: farmer.x, screenY: farmer.headTop })
    }
    if (outcome.harvest) {
      this.feedback.emit('harvested', {
        itemId: outcome.harvest.itemId,
        qty: outcome.harvest.qty,
        screenX: at.x,
        screenY: at.y,
      })
    }
    const energy = energyAt(this.store.doc.energy, this.store.now())
    if (energy < LOW_ENERGY && !this.lowEnergyWarned) this.audio.play(SOUND.lowEnergy)
    this.lowEnergyWarned = energy < LOW_ENERGY
  }

  /**
   * The server applied one of this player's commands. A harvest's stars and a new Nível are its call (the prediction
   * rolls no dice), so they show now, over the plot, not when the farmer pulled the crop.
   */
  private onAnswered(command: FarmCommand, outcome: CommandOutcome): void {
    this.clearing.answered(command, outcome)
    const harvest = outcome.harvest
    if (command.type !== FARM_COMMAND.harvest || !harvest) return
    const at = this.cellOnScreen(command.u, command.v)
    this.feedback.emit('harvestJudged', { stars: harvest.quality, xp: harvest.xp, screenX: at.x, screenY: at.y })
    if (harvest.levelsGained > 0) {
      this.feedback.emit('levelUp', { from: harvest.level - harvest.levelsGained, to: harvest.level })
    }
  }

  /** The farmer's middle and the top of his head on the screen. */
  private farmerOnScreen(): { x: number; headTop: number } {
    const foot = this.toScreen(this.player.sprite)
    return { x: foot.x, headTop: foot.y - FARMER_HEAD_ABOVE_FOOT * this.cameras.main.zoom }
  }

  /** A cell's middle on the screen. */
  private cellOnScreen(u: number, v: number): { x: number; y: number } {
    return this.toScreen(tileToWorld(u + CELL_CENTRE, v + CELL_CENTRE, this.scratch))
  }

  /** Walks to the bank by the tapped water (tiles) and casts into it. */
  private goFishing(tapped: Vec2): void {
    if (!this.fishing) return
    const cast = () => {
      const bobber = bobberSpot(this.map, this.player.position)
      if (!bobber || !isNearWater(this.map, this.player.position)) return
      this.player.face(bobber.x, bobber.y)
      if (this.fishing?.cast(this.player.position, bobber)) this.audio.play(SOUND.drawWater)
      else this.audio.play(SOUND.denied)
    }
    if (isNearWater(this.map, this.player.position)) {
      cast()
      return
    }
    const stand = fishingStand(this.map, tapped, this.player.position)
    if (stand) this.walkTo(stand.x, stand.y, cast)
  }

  /** At the well: the can is filled. The farmer turns to it, the well squashes and splashes, and the can says so. */
  /** "Tirar água": the farmer walks to the well's use point, in front of it, and draws there. */
  private goToWell(): void {
    const well = this.wellPiece()
    if (!well) return
    this.walkTo(well.position.x + WELL_USE.du, well.position.y + WELL_USE.dv, () => this.drawWater())
  }

  private wellPiece(): MapPiece | undefined {
    return this.map.pieces.find((piece) => piece.piece === FARM_PIECE.well)
  }

  /** At the well: the server refills the can; the farmer faces the well, it squashes and splashes over the rim. */
  private drawWater(): void {
    const well = this.wellPiece()
    if (!well || !this.isNearPiece(FARM_PIECE.well)) return
    if (this.session?.run({ type: FARM_COMMAND.refill }).refusal) {
      this.audio.play(SOUND.denied)
      return
    }
    const { x, y } = well.position
    this.player.face(x, y)
    if (this.well) squashFeel(this, this.well, PIECE_SQUASH)
    const toward = WELL_USE.splashToward
    const farmer = this.player.position
    this.workEffects.spray(
      EFFECT.drop,
      x + (farmer.x - x) * toward,
      y + (farmer.y - y) * toward,
      WELL_USE.rimLift,
      WELL_SPLASH,
    )
    // Over the farmer's hat, where the harvest stars show: cause and effect together.
    const head = this.farmerOnScreen()
    this.feedback.emit('canFilled', { screenX: head.x, screenY: head.headTop - TOUCH_FEEDBACK.overHead })
  }

  /** At the box: the panel opens on what can go in it. */
  private openShippingBox(): void {
    if (!this.isNearPiece(FARM_PIECE.shippingBox)) return
    this.bag.open(this.bagViews.shipping)
  }

  private isNearPiece(pieceId: string): boolean {
    return isNearPiece(this.map, this.player.position, pieceId)
  }

  /** A world point on the screen (screen-fixed UI coordinates). */
  private toScreen(world: { x: number; y: number }): { x: number; y: number } {
    const view = this.cameras.main.worldView
    const zoom = this.cameras.main.zoom
    return { x: (world.x - view.x) * zoom, y: (world.y - view.y) * zoom }
  }

  /** Payout coins rise from the shipping box when it is on screen, else from the top middle of the screen. */
  private payoutFrom(): { x: number; y: number } {
    const box = this.map.pieces.find((p) => p.piece === FARM_PIECE.shippingBox)
    const top = { x: this.scale.width / 2, y: 0 }
    if (!box) return top
    const at = this.toScreen(tileToWorld(box.position.x, box.position.y, vec2()))
    const onScreen = at.x >= 0 && at.y >= 0 && at.x <= this.scale.width && at.y <= this.scale.height
    return onScreen ? at : top
  }

  private putToolDown(): void {
    this.painter.done()
    this.chip.hide()
    this.costTag.hide()
  }

  /** The player put the tool away (its check, or a tap where it can never work): the chip slides down with a sound. */
  private putToolAway(): void {
    this.painter.done()
    const tool = this.chip.putAway()
    this.costTag.hide()
    if (tool) this.feedback.emit('toolStowed', { iconId: tool.iconId, screenX: tool.x, screenY: tool.y })
  }
}

const CELL_CENTRE = 0.5
const cellOf = (u: number, v: number): Cell => ({ u: Math.floor(u), v: Math.floor(v) })
