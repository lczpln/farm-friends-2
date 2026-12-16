import {
  FARM_PIECE,
  DEFAULT_SPAWN,
  FARM_MAP_FILE,
  fieldZoneOrigin,
  GroundTileset,
  loadTiledMap,
  readGround,
  wildSpotsOf,
  worldToTile,
  type FarmMapFile,
  type GameMap,
  type Ground,
  type GroundTilesetData,
  type TiledMap,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import { FarmDebugView } from '../farm/FarmDebugView'
import { FarmWorldLook } from '../farm/FarmWorldLook'
import { FarmSites } from '../farm/FarmSites'
import { FarmTouch } from '../farm/FarmTouch'
import { FarmWorkFlow } from '../farm/FarmWorkFlow'
import { ScreenSpace } from '../farm/ScreenSpace'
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
import { FARM_REFRESH_MS } from '../constants/farm'
import { ACTION_KEYS } from '../constants/input'
import {} from '../constants/interaction'
import { SCENE_KEY } from '../constants/scenes'
import { PAPER_PANEL_KEY, VISIT_LABEL } from '../constants/ui'
import { DebugOverlay } from '../debug/DebugOverlay'
import { exposeDebugApi } from '../debug/debugApi'
import { reportClientError } from '../debug/errorReporter'
import { Player } from '../entities/Player'
import { CropLayer } from '../farm/CropLayer'
import { FarmPlots } from '../farm/FarmPlots'
import { FarmSoundscape } from '../farm/FarmSoundscape'
import { CameraPan } from '../input/CameraPan'
import { KeyboardDirection } from '../input/KeyboardDirection'
import { listenForTaps } from '../input/TapToWalk'
import { ActionBubbles } from '../interaction/ActionBubbles'
import {} from '../interaction/DoubleTap'
import type {} from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { SoilPainter } from '../interaction/SoilPainter'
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
import { ToolChip } from '../ui/hud/ToolChip'
import { WorkQueue } from '../work/WorkQueue'
import { WorkEffects } from '../farm/WorkEffects'
import { FishingSpot } from '../fishing/FishingSpot'
import {} from '../fishing/fishingStand'
import { StepDust } from '../farm/StepDust'
import {} from '../world/FarmerGhost'
import {} from '../world/OcclusionCutout'
import {} from '../world/OcclusionFade'
import {} from '../world/WorldLighting'
import {} from '../debug/debugFlags'
import {} from '../world/pieceOpacity'
import { EFFECT } from '../constants/effects'
import {} from '../ui/kit/feel'
import {} from '../constants/character'
import { GroundLayer } from '../world/GroundLayer'
import {} from '../world/GrassBends'
import {} from '../world/WaterLife'
import {} from '../world/AmbientLife'
import { createPieceLayer } from '../world/PieceLayer'
import { FarmClearing } from '../farm/FarmClearing'
import {} from '../constants/wilds'
import type {} from '../world/GroundShadows'
import {} from '../net/requestTravel'
import { sceneOfMap } from '../world/travel'
import { exposeWorldDebugApi } from '../debug/worldDebugApi'
import { WorldWalker } from '../world/WorldWalker'
import { showNameCard } from '../ui/NameCard'
import { worldBoundsOf, type WorldBounds } from '../world/worldBounds'
import type { FarmSceneData } from './entry/entryScreen'
import type { WildStagesView } from '../farm/FarmWilds'
import { releaseEntryArt } from './gameAssets'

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
  private look!: FarmWorldLook
  /** Fishing at the pond; only on one's own farm. */
  private fishing: FishingSpot | undefined
  /** The well's piece, which squashes when the can is filled. */
  private well: Phaser.GameObjects.Image | undefined
  private touch!: FarmTouch
  private sites!: FarmSites
  private workFlow!: FarmWorkFlow
  private space!: ScreenSpace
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
    this.space = new ScreenSpace(this, this.map, () => this.player.sprite)
    this.store = session.store
    this.ground = session.ground
    this.groundLayer = new GroundLayer(this, this.mapKey, this.ground, GROUND_TILESET_TEXTURE_KEY)
    const { images: pieceImages, shadows } = createPieceLayer(this, this.map, bounds)
    this.well = pieceImages.find((image) => image.name === FARM_PIECE.well)
    this.crops = new CropLayer(this)
    const crops = this.crops
    // The owner's doc lays their plots; a visitor's doc is their own farm's, so the room's plots draw this one.
    if (session.canWork) this.plots = new FarmPlots(session, this.groundLayer, crops, () => this.clearing?.sync())
    else if (this.room) this.visitorPlots = new VisitorPlots(this.room, this.ground, this.groundLayer, crops)
    this.workEffects = new WorkEffects(this)
    this.stepDust = new StepDust(this.ground, this.workEffects)
    this.look = new FarmWorldLook(this, this.map, this.ground, pieceImages, shadows)
    if (this.room) {
      this.remoteFarmers = new RemoteFarmers(this, this.room)
      this.danilo = new DaniloOnFarm(this, this.room, {
        play: (id, semitones) => this.audio.play(id, semitones),
        pay: (reis, from, afterMs) => this.feedback.emit('paid', { reis, from, afterMs }),
        payout: () => (session.canWork ? session.store.doc.shipping.lastPayout : null),
        readNote: () => session.run({ type: 'readNote' }),
        box: pieceImages.find((image) => image.name === FARM_PIECE.shippingBox),
        toScreen: (world) => this.space.toScreen(world),
        dust: (at) => {
          const tile = worldToTile(at.x, at.y, { x: 0, y: 0 })
          this.workEffects.playAtPoint(EFFECT.dust, tile.x, tile.y)
        },
        carryLights: (target, lights) => this.look.lighting.carryLights(target, lights),
      })
    }
    session.on('cellsChanged', (cells) => {
      for (const cell of cells) this.groundLayer.refresh(cell.u, cell.v)
      this.plots?.refresh()
      this.clearing?.sync()
    })
    session.on('paid', (reis) => this.danilo?.paid(reis))
    session.on('answered', (command, outcome) => this.workFlow.answered(command, outcome))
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
      (choice) => this.touch.onAction(choice),
      (choice) => this.touch.onBubblePress(choice),
    )

    this.player = new Player(this, spawn, this.map.collision, this.store.doc.look)
    this.look.addFarmer(this, this.player.sprite)

    if (!this.textures.exists(PAPER_PANEL_KEY)) createPaperPanelTexture(this, PAPER_PANEL_KEY)
    createWorkMarkTextures(this)
    this.work = new WorkQueue(this, this.player, this.map.collision, (job) => this.workFlow.perform(job))
    this.painter = new SoilPainter(
      (cell, action, seedId, fromDrag) => this.workFlow.markCell(cell, action, seedId, fromDrag),
      (cell) => this.workFlow.isFieldCell(cell),
    )
    this.chip = new ToolChip(this, () => this.touch.putToolAway())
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
      shakeLeavesLoose: (tree) => this.look.shakeLoose(tree),
      toScreen: (world) => this.space.toScreen(world),
      placed: (pieceId, foot) => this.interactions.moveFoot(pieceId, foot),
      refused: (refusal) => this.workFlow.refused(refusal),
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
      farmerFeet: () => this.space.toScreen(this.player.sprite),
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
      farmer: () => this.space.farmerOnScreen(),
      payoutFrom: () => this.space.payoutFrom(),
    })
    if (session.canWork) {
      this.fishing = new FishingSpot(this, session, this.toast, {
        landed: (result, from) => {
          this.feedback.emit('harvested', { itemId: result.itemId!, qty: 1, screenX: from.x, screenY: from.y })
        },
        play: (id) => this.audio.play(id),
        toScreen: (world) => this.space.toScreen(world),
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
    this.setUpActions(session)
    this.setUpTimers()
    this.refresh()

    new DebugOverlay(this, this.map)
    exposeDebugApi(this.game, this, this.player, this.bubbles)
    exposeWorldDebugApi(this.game, this, {
      player: this.player,
      bubbles: this.bubbles,
      walkTo: (u, v) => this.walkTo(u, v),
      otherPlayers: () => this.remoteFarmers?.names ?? [],
      lighting: () => this.look.lighting.state(),
    })
  }

  /** The farmer's work, places and touch handling, once everything they use is built. */
  private setUpActions(session: FarmSession): void {
    this.sites = new FarmSites({
      scene: this,
      map: this.map,
      session,
      player: this.player,
      audio: this.audio,
      feedback: this.feedback,
      effects: this.workEffects,
      space: this.space,
      bag: this.bag,
      bagViews: this.bagViews,
      well: this.well,
      fishing: this.fishing,
      walkTo: (u, v, onArrival) => this.walkTo(u, v, onArrival),
    })
    this.workFlow = new FarmWorkFlow({
      plots: this.plots,
      work: this.work,
      painter: this.painter,
      crops: this.crops,
      clearing: this.clearing,
      interactions: this.interactions,
      effects: this.workEffects,
      player: this.player,
      store: this.store,
      map: this.map,
      audio: this.audio,
      feedback: this.feedback,
      toast: this.toast,
      space: this.space,
      costTag: this.costTag,
    })
    this.touch = new FarmTouch({
      scene: this,
      map: this.map,
      session,
      room: this.room,
      store: this.store,
      player: this.player,
      audio: this.audio,
      feedback: this.feedback,
      plots: this.plots,
      crops: this.crops,
      interactions: this.interactions,
      bubbles: this.bubbles,
      painter: this.painter,
      work: this.work,
      walker: this.walker,
      pan: this.pan,
      clearing: this.clearing,
      fishing: this.fishing,
      sites: this.sites,
      workFlow: this.workFlow,
      chip: this.chip,
      costTag: this.costTag,
      hud: this.hud,
      bag: this.bag,
      farmerPin: this.farmerPin,
      levelUp: this.levelUp,
      takenOver: this.takenOver,
      danilo: () => this.danilo,
      playBlocked: () => this.playBlocked,
      walkTo: (u, v, onArrival) => this.walkTo(u, v, onArrival),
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
      (over) => !this.touch.startsOnUi(over) && !this.painter.paintsOnDrag,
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
      for (const name of ACTION_KEYS) this.input.keyboard.addKey(name).on('down', () => this.touch.onActionKey())
    }
    // Fishing takes a tap the moment the finger lands: the rhythm fight is about timing.
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (!this.playBlocked && this.fishing?.active) this.fishing.tap()
    })
    listenForTaps(this, (worldX, worldY, over) => this.touch.onTap(worldX, worldY, over))
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) =>
      this.touch.onPointerMove(pointer),
    )
    this.input.on(Phaser.Input.Events.POINTER_UP, () => this.touch.onPointerUp())
  }

  private setUpTimers(): void {
    this.time.addEvent({ delay: FARM_REFRESH_MS, loop: true, callback: () => this.refresh() })
    this.store.onChange(() => {
      this.clearing.sync()
      this.hud.updateEnergy(this.store.now())
      this.bag.refresh()
      // The can's water and the seeds left change as the farmer works.
      this.touch.refreshToolChip()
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

  /** The world cannot be played now: the connection is down or the farm is open elsewhere. */
  private get playBlocked(): boolean {
    return this.connection?.blocksPlay ?? false
  }

  /** What scripted checks read of the farm (`window.__ff2`). */
  readonly debugView = new FarmDebugView(() => ({
    map: this.map,
    ground: this.ground,
    store: this.store,
    session: this.session,
    connection: this.connection,
    remoteFarmers: this.remoteFarmers,
    plots: this.plots,
    crops: this.crops,
    player: this.player,
    fishing: this.fishing,
    effects: this.workEffects,
    work: this.work,
    touch: this.touch,
    painter: this.painter,
    farmerPin: this.farmerPin,
    chip: this.chip,
    takenOver: this.takenOver,
    toast: this.toast,
    bag: this.bag,
    costTag: this.costTag,
  }))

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
    const feet = [...(this.remoteFarmers?.feet() ?? []), ...this.daniloFeet()]
    this.look.update(deltaMs, this.player.sprite, feet, this.store.now())
    this.soundscape.updateHour(this.look.lighting.hour.minute)
    this.hud.updateClock(this.look.lighting.hour.minute)
  }
  private daniloFeet(): { x: number; y: number }[] {
    const foot = this.danilo?.foot()
    return foot ? [foot] : []
  }
}
