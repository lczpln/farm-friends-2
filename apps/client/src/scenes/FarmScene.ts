import type { Room } from '@colyseus/sdk'
import { BUILD_ID, type BicaRun, type Build, DEFAULT_SPAWN, FARM_COMMAND, FARM_MAP_FILE, FARM_MSG, FARM_PIECE, FARM_REFUSAL, FOOTPRINT_HALF_SIZE_TILES, type FarmLayout, type FarmRoomView, type FarmerView, type FieldOrigin, GARDEN_START, GROUND_TERRAIN, type GardenId, type HorseGround, MAP_ID, MAP_SPAWN, type MachineId, PIECE_REACH_TILES, PLACED_PIECE_FIRST_ID, RARE_ID, REPAIRS, REPAIR_ID, type RepairsView, SECOND_BICA_ID, SECOND_GARDEN_SIGN_ID, type UsePlace, type Vec2, WORKBENCH_FRAME, type WildSpots, canPlaceHere, doorCentre, fieldZoneOrigin, gardenBica, gardenFencePieces, gardenFences, gardenOrigin, gardenPiece, gardenSizeFor, invitationReady, isBridgeOpen, isBuildingFrame, isDecorationId, isFenceItem, isHouseRenovation, isLineClear, isMachineId, isMovablePiece, moveFieldZone, parseFarmLayout, parseRepairsView, plannedPrice, removeStarterSoil, repairsView, tileToWorld, vec2, visitorEntry, wildSpotsOf, withLayout, worldToTile } from '@ff2/shared'
import Phaser from 'phaser'
import { PlaceSoundscape } from '../audio/PlaceSoundscape'
import { farmSoundIds } from '../audio/sceneSounds'
import type { SceneChores } from '../chores/SceneChores'
import { NOTHING_OVERHEAD } from '../chores/pinPose'
import { farmMapKey } from '../constants/assets'
import { ENTRY_MUSIC, FARM_MUSIC, SOUND, farmSounds } from '../constants/audio'
import { REVEAL_MS, SCAFFOLD, revealOf, scaffoldFoot } from '../constants/carpentry'
import type { CharacterCycle } from '../constants/character'
import { DEPTH } from '../constants/depth'
import { NEST_NOTICE } from '../constants/edit'
import { EFFECT } from '../constants/effects'
import { FARM_REFRESH_MS } from '../constants/farm'
import { FRIENDS_TEXT } from '../constants/friends'
import { ACTION, GARDEN_SIGN_TARGET } from '../constants/interaction'
import { SHOP_TEXT } from '../constants/shop'
import { BAG_FULL_NOTE, BAG_TAB_ICON, COIN_ICON, FEEL } from '../constants/ui'
import { NPC_TALK_OVER_BAG } from '../constants/village'
import { WET_SWEEP_MS } from '../constants/weather'
import { toolTierIcon } from '../constants/wilds'
import { exposeDebugApi } from '../debug/debugApi'
import type { WorldDebugSource } from '../debug/worldDebugApi'
import { syncBuildSite, syncDecorations } from '../edit/DecorationLayer'
import { MovePiece } from '../edit/MovePiece'
import { stand } from '../edit/MoveView'
import { machineCountdown } from '../edit/machineActions'
import { AreaControl } from '../farm/AreaControl'
import { BuildingLights } from '../farm/BuildingLights'
import { CedinhoTour, SKIP_TOUR_COMMAND } from '../farm/CedinhoTour'
import { ChestGrowth } from '../farm/ChestGrowth'
import { CropLayer } from '../farm/CropLayer'
import { DaniloOnFarm } from '../farm/DaniloOnFarm'
import { DogNameSheet } from '../farm/DogNameSheet'
import { FarmChest } from '../farm/FarmChest'
import { FarmClearing } from '../farm/FarmClearing'
import { FarmDebugView } from '../farm/FarmDebugView'
import { FarmDecorations } from '../farm/FarmDecorations'
import { FarmInterior } from '../farm/FarmInterior'
import { FarmMailbox } from '../farm/FarmMailbox'
import { FarmPlots } from '../farm/FarmPlots'
import type { FarmSession } from '../farm/FarmSession'
import { FarmSites } from '../farm/FarmSites'
import { FarmThefts } from '../farm/FarmThefts'
import { FarmTouch, cellOf } from '../farm/FarmTouch'
import type { FarmUi } from '../farm/FarmUi'
import type { WildStagesView } from '../farm/FarmWilds'
import { FarmWorkFlow } from '../farm/FarmWorkFlow'
import { GardenGate, type GardenSource } from '../farm/GardenGate'
import { playGateArrival, playGateSwing } from '../farm/GateArrival'
import { GateInvitation } from '../farm/GateInvitation'
import { GateWorkSign } from '../farm/GateWorkSign'
import { HouseWork } from '../farm/HouseWork'
import { LuckErrands } from '../farm/LuckErrands'
import { Monjolo } from '../farm/Monjolo'
import { Nursery } from '../farm/Nursery'
import { OthersOnFarm } from '../farm/OthersOnFarm'
import { Oven } from '../farm/Oven'
import { PowderThrow } from '../farm/PowderThrow'
import { RepairPieces } from '../farm/RepairPieces'
import { SeedCrate } from '../farm/SeedCrate'
import { TheftErrands } from '../farm/TheftErrands'
import { TOOL_AREAS } from '../farm/ToolAreas'
import { TreeSeedRefusal } from '../farm/TreeSeedRefusal'
import { VisitorPlots } from '../farm/VisitorPlots'
import { WaterOutlines } from '../farm/WaterOutlines'
import { Werewolf } from '../farm/Werewolf'
import { SITE, WorkSite } from '../farm/WorkSite'
import { Workbench } from '../farm/Workbench'
import { type BagUses, type FarmBagViews, type PlaceAction, createFarmBagViews } from '../farm/bagViews'
import { dressFarm } from '../farm/farmBiome'
import { FarmFence } from '../farm/fence/FarmFence'
import type { MapFeedbackExtras } from '../farm/mapFeedback'
import { estufaOf } from '../farm/plotSpace'
import type { MapFishingParts } from '../fishing/MapFishing'
import { hasWater } from '../fishing/fishingStand'
import type { SceneHorsesParts } from '../horses/SceneHorses'
import type { ChosenAction, Interactable } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { SoilPainter } from '../interaction/SoilPainter'
import { BonusBringer } from '../jar/BonusBringer'
import { PorchJar } from '../jar/PorchJar'
import { FigureComings } from '../net/FigureComings'
import { OwnerFarmSession, VisitorFarmSession } from '../net/OnlineFarmSession'
import { type RemoteFarmersParts, farmCyclesOf } from '../net/RemoteFarmers'
import { listenForVisits } from '../net/VisitNotices'
import { devFarmRequest } from '../net/devFarmRequest'
import { type JoinedRoom, joinFarmRoom } from '../net/joinRoom'
import { onRoomMessage } from '../net/onRoomMessage'
import { ownFarmerName } from '../net/ownFarmerName'
import { sendIfOpen } from '../net/sendIfOpen'
import type { BagAction, BagView } from '../ui/BagPanel'
import { EnergyCostTag } from '../ui/EnergyCostTag'
import type { MapLoading } from '../ui/MapLoading'
import { showFarmSign } from '../ui/PlaceSign'
import { ToolChip } from '../ui/hud/ToolChip'
import { TagNote } from '../ui/kit/TagNote'
import { playButtonSounds } from '../ui/kit/buttonSounds'
import { luckCounts } from '../ui/luck/luckCounts'
import { theftCounts } from '../ui/theft/theftCounts'
import { bicaView } from '../village/CarpentrySheet'
import { WorkQueue } from '../work/WorkQueue'
import { AmbientLife } from '../world/AmbientLife'
import { GrassBends } from '../world/GrassBends'
import { type PieceArtFrame, addPieceImage } from '../world/PieceLayer'
import { WaterLife } from '../world/WaterLife'
import type { GroundRise } from '../world/bridgeDeck'
import { farmPieceArtFrame } from '../world/pieceName'
import { doorOfTarget } from '../world/travel'
import { type Interruption, type MapChores, MapScene, type MapUi, type Over } from './base/MapScene'
import { type MapAir, OpenAir } from './base/OpenAir'
import { type LaidMap, layTiledMap } from './base/layTiledMap'
import type { Seat } from './base/takeSeat'
import type { FarmSceneData } from './entry/entryScreen'
import { releaseEntryArt } from './gameAssets'

/**
 * The player's farm, or a friend's on a visit: the ground, its pieces and crops, the farmer's work on them and what each
 * building holds. Everything a map has anywhere comes from `MapScene`; here is only what is the farm's own. Plays through
 * a FarmSession on the farm room: the server decides everything and the scene shows its prediction. There is no play
 * without the server.
 */
export class FarmScene extends MapScene {
  private invitation: GateInvitation | undefined
  private werewolf: Werewolf | undefined
  private interior: FarmInterior | undefined
  private wilds!: WildSpots
  private fieldOrigin: FieldOrigin | undefined
  /** The gate as the player came in by it: a friend's farm, and whether they had left the game on it. */
  private visit = { isVisitor: false, isResumed: false }
  /** The garden's fence and the sign by its gate, where the fence's steps are paid (#139). */
  private gardenGate: GardenGate | undefined
  private secondGate: GardenGate | undefined
  private secondGarden: FarmLayout['secondGarden']
  /** The decoration fence the owner lays (Lucas 2026-12-28). */
  private fence!: FarmFence
  private decorations: FarmDecorations | undefined
  /** Friends taking from ripe plots (#191). */
  private thefts: FarmThefts | undefined
  /** Danilo's midnight round, his lines and his note. */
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
  /** The owner's plots (a visitor's farm is drawn by visitorPlots). */
  private plots: FarmPlots | undefined
  private visitorPlots: VisitorPlots | undefined
  private crops!: CropLayer
  private clearing: FarmClearing | undefined
  private mover: MovePiece | undefined
  private syncEdit: (() => void) | undefined
  private waitingAtGate = false
  private painter!: SoilPainter
  /** The work area of the hoe and the can on the owner's farm (#401): its pick on the chip and its outline. */
  private areaControl: AreaControl | undefined
  private work!: WorkQueue
  private ambient!: AmbientLife
  private soundscape!: PlaceSoundscape
  /** The coop's and the barn's windows, which come and go with the building. */
  private buildingLights!: BuildingLights
  /** The well's piece, which squashes when the can is filled. */
  private well: Phaser.GameObjects.Image | undefined
  private chip!: ToolChip
  private costTag!: EnergyCostTag
  private farmBagViews!: FarmBagViews
  private ui!: FarmUi
  private dogNameSheet: DogNameSheet | undefined
  private monjolo: Monjolo | undefined
  private nursery: Nursery | undefined
  private oven: Oven | undefined
  private bench: Workbench | undefined
  private touch!: FarmTouch
  private sites!: FarmSites
  private workFlow!: FarmWorkFlow
  /** Holds the simulation step still while scripted checks drag or cut the socket; pointer events still reach the scene. */
  frozen = false
  private entry: FarmSceneData = {}

  constructor() {
    super(MAP_ID.farm)
  }

  get changingPose(): boolean {
    return !!this.interior?.changingPose
  }

  get currentArea() {
    return this.interior?.busy ? null : (this.interior?.area ?? MAP_ID.farm)
  }

  /** The loading has left and the farm is in play (a visitor's walk in through the gate has begun). */
  get mapIn(): boolean {
    return this.hasArrived
  }

  /** The doc in play and what it may do here: the owner's farm, or a visitor's own numbers. */
  private get farm(): FarmSession {
    return this.session!
  }

  private get isOutdoors(): boolean {
    return this.currentArea === MAP_ID.farm
  }

  // --- Coming in ----------------------------------------------------------------------------------------------------------

  protected override reset(data: FarmSceneData): void {
    this.entry = data
    this.frozen = false
    this.forgetLastRun()
    releaseEntryArt(this)
  }

  /**
   * Phaser restarts a scene on the same object, so whatever the last run built only for the owner (their plots, the
   * smelt news, the work area) would outlive it and answer on a friend's farm (#439). Every field that is set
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
    this.secondGate = undefined
    this.secondGarden = undefined
    this.gardenGate = undefined
    this.decorations = undefined
    this.thefts = undefined
    this.danilo = undefined
    this.tour = undefined
    this.mailbox = undefined
    this.jar = undefined
    this.chest = undefined
    this.chestGrowth = undefined
    this.repairPieces = undefined
    this.clearing = undefined
    this.visitorPlots = undefined
    this.plots = undefined
    this.areaControl = undefined
    this.well = undefined
  }

  protected override waitsWith(loading: MapLoading): void {
    loading.enteringFarm()
  }

  protected override comeInAgainWith(): FarmSceneData {
    return { ...this.entry, arrived: false, splash: true }
  }

  /** The gate on the trail names the farm; otherwise one's own (or a dev build's `?visitar=`). */
  protected override async join(): Promise<JoinedRoom> {
    const request = this.entry.visit ? { visit: this.entry.visit } : devFarmRequest(window.location.search)
    const joined = await joinFarmRoom(request)
    const isResumed = !!joined.room && joined.resumeVisit !== undefined
    this.visit = { isVisitor: isResumed || !!request.visit, isResumed }
    return joined
  }

  /** The farm map the server says this farm is played on, its pieces where the owner put them (#257). */
  protected override lay({ room, doc, joined }: Seat): LaidMap {
    const { key, map, ground } = layTiledMap(this, farmMapKey(joined.farmMap ?? FARM_MAP_FILE.plain))
    this.wilds = wildSpotsOf(map)
    this.fieldOrigin = fieldZoneOrigin(map)
    const layout = this.visit.isVisitor ? layoutInRoom(room) : doc.doc.layout
    if (this.visit.isVisitor) removeStarterSoil(ground, layout)
    this.secondGarden = layout.secondGarden
    const laid = withLayout(map, layout)
    // The scene updates its own pieces on landing. The rules still use the untouched map as drawn.
    return { key, ground, map: { ...laid, pieces: laid.pieces.map((piece) => ({ ...piece })) } }
  }

  protected override openSession({ room, clock, sync, doc }: Seat): FarmSession {
    const { reporter, ground, wilds, fieldOrigin } = this
    return this.visit.isVisitor
      ? new VisitorFarmSession(room, clock, sync, reporter, doc, ground, wilds)
      : new OwnerFarmSession(room, clock, sync, reporter, doc, ground, wilds, fieldOrigin)
  }

  /** Answers that come before the session stands are already in the doc it starts from. */
  protected override listen(room: Room): void {
    onRoomMessage(room, FARM_MSG.applied, () => {})
  }

  protected override artFrame(): PieceArtFrame {
    return farmPieceArtFrame
  }

  protected override ownSounds(): readonly string[] {
    return farmSoundIds(this.farm.biome)
  }

  /** The soil, the crops and what the hand holds. */
  protected override dress(): void {
    const { farm, ground, groundLayer, pieceImages } = this
    dressFarm(this, farm.biome, ground, groundLayer, pieceImages)
    this.well = this.pieceNamed(FARM_PIECE.well)
    this.crops = new CropLayer(this)
    // The owner's doc lays their plots; a visitor's doc is their own farm's, so the room's plots draw this one.
    if (farm.canWork)
      this.plots = new FarmPlots(farm, groundLayer, this.crops, new WaterOutlines(this), () => this.clearing?.sync())
    else
      this.visitorPlots = new VisitorPlots(this.room!, ground, groundLayer, this.crops, (cell) =>
        this.remote.deeds.holdsCell(cell),
      )
    this.chip = new ToolChip(this, () => this.touch.putToolAway(), {
      tap: () => this.areaControl?.cycle(),
      hold: (x, top) => this.areaControl?.openFan(x, top),
    })
    this.costTag = new EnergyCostTag(this, () => this.feel.space.boxesToScreen(this.queue.targets))
    this.soundscape = new PlaceSoundscape(this, this.audio, farmSounds(farm.biome))
  }

  /** Placed lights move and disappear with their decoration, a building's windows with the building. */
  protected override litPieces(): readonly Phaser.GameObjects.Image[] {
    return this.pieceImages.filter(
      ({ name }, index) =>
        !isBuildingFrame(name) && (!isDecorationId(name) || this.map.pieces[index]!.id < PLACED_PIECE_FIRST_ID),
    )
  }

  protected override makeAir(): MapAir {
    const { audio, lighting, pieceImages: pieces, groundLayer, map } = this
    this.buildingLights = new BuildingLights(lighting)
    const life = new WaterLife(this, this.ground, GROUND_TERRAIN.water)
    this.ambient = new AmbientLife(this, pieces, { bank: life.bank })
    this.ambient.setBlooms(() => this.crops.standing())
    const house = map.pieces.find(({ piece }) => piece === FARM_PIECE.house)
    return new OpenAir({
      scene: this,
      sky: this.sky!,
      audio,
      lighting,
      pieces,
      groundLayer,
      float: () => this.fishing?.float,
      ambient: this.ambient,
      grass: new GrassBends(this, pieces),
      roofTiles: () =>
        house
          ? Math.hypot(this.player.position.x - house.position.x, this.player.position.y - house.position.y)
          : Infinity,
    })
  }

  protected override cyclesOf(view: FarmerView): readonly CharacterCycle[] {
    return farmCyclesOf(hasWater(this.map))(view)
  }

  protected override othersParts(): Partial<RemoteFarmersParts> {
    return {
      isWatching: () => this.hasArrived,
      comings: new FigureComings(this, (u, v, scale) => this.effects.playAtPoint(EFFECT.dust, u, v, scale)),
      gestureOf: (id) => this.thefts?.gestureOf(id) ?? this.fishing?.gestureOf(id),
    }
  }

  protected override groundRise(): GroundRise {
    const rise = super.groundRise()
    return (u, v) => (this.isOutdoors ? rise(u, v) : 0)
  }

  /** A visitor's gate leads home to their own farm (#168); the owner's to the village. */
  protected override makeInteractions(): Interactions {
    const { canWork } = this.farm
    return new Interactions(
      this.map,
      this.pieceImages,
      (door) => (door.interior ? ACTION.enter : canWork ? ACTION.travel : ACTION.goHome),
      0,
      canWork,
    )
  }

  protected override bagViews(uses: BagUses): readonly BagView[] {
    this.farmBagViews = createFarmBagViews(
      this.farm,
      (id) => this.audio.play(id),
      () => this.toast.show(BAG_FULL_NOTE.text, BAG_TAB_ICON.bag),
      uses,
    )
    return this.farmBagViews.bag
  }

  protected override bagUses(): BagUses {
    return { holdSeed: (id) => this.touch.holdSeed(id), place: (id) => this.placeAction(id) }
  }

  /** "Colocar" on a decoration, a machine or the fence. */
  private placeAction(id: Parameters<PlaceAction>[0]): BagAction {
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
      return { label, disabled: true, locked: true, onDisabled: () => this.toast.show(FRIENDS_TEXT.hasVisitor) }
    return {
      label,
      run: (_, point) => {
        this.bag.close()
        this.touch.putToolAway()
        this.stopForEditing()
        this.mover?.place(id, point)
      },
    }
  }

  protected override feedbackExtras(): MapFeedbackExtras {
    return {
      bonusBringer: new BonusBringer(this, () => this.hud.isNight),
      canIcon: () => toolTierIcon('regador', this.store.doc.tools.tiers.regador),
      garden: () => this.gardenGate,
    }
  }

  /** The rod shares the hand with the tools of the field, on a farm with no water too. */
  protected override get hasFishing(): boolean {
    return true
  }

  protected override fishingParts(): Partial<MapFishingParts> {
    return {
      hand: {
        chip: this.chip,
        putAway: () => this.touch.putToolAway(),
        makeRoom: () => this.touch.makeRoomForRod(),
      },
    }
  }

  protected override horseGround(): () => HorseGround {
    return () => ({ grid: this.map.collision, gardens: gardenFences(this.store.doc, this.fieldOrigin) })
  }

  /** The owner's horse in the yard (#888); a friend's waits outside the gate. */
  protected override horseParts(): Partial<SceneHorsesParts> {
    return { isVisit: !this.farm.canWork, isOutdoors: () => !this.interior?.inside }
  }

  // --- What stands on the farm ----------------------------------------------------------------------------------------------

  protected override furnish(): void {
    const { farm, room } = this
    this.lighting.coverWith(this.occlusion)
    this.ui = {
      audio: this.audio,
      hud: this.hud,
      chip: this.chip,
      costTag: this.costTag,
      bagViews: this.farmBagViews,
      bag: this.bag,
      gifts: this.gifts,
      toast: this.toast,
      levelUp: this.feel.levelUp,
      flying: this.feel.flying,
      labels: this.feel.labels,
    }
    this.hearTheSession()
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.danilo?.destroy()
      this.mailbox?.destroy()
      this.forgetLastRun()
    })
    listenForVisits(
      room!,
      (text, icon) => this.hud.notify(this.toast, text, icon),
      (id) => this.audio.play(id),
    )
    playButtonSounds(this, this.audio)
    this.audio.stopAcrossScenes(ENTRY_MUSIC)
    this.audio.takeOverMusic(Object.values(FARM_MUSIC))
    this.danilo = this.makeDanilo()
    this.remote.keepNamesOff(this.danilo)
    this.work = new WorkQueue(this, this.player, this.map.collision, (job) => this.workFlow.perform(job))
    this.painter = new SoilPainter(
      (cell, action, seedId, fromDrag, axis) => this.workFlow.markCell(cell, action, seedId, fromDrag, axis),
      (cell, action) => this.workFlow.worksCell(cell, action),
    )
    this.fence = this.makeFence()
    this.clearing = this.makeClearing()
    this.gardenGate = this.makeGardenGate()
    this.hearTheBica()
    this.repairPieces = this.makeRepairPieces()
    this.makeMachines(this.repairPieces)
    this.thefts = this.makeThefts(this.repairPieces.imageOf(REPAIR_ID.casinha))
    this.tour = farm.canWork ? this.makeTour() : undefined
    this.jar = this.makePorchJar()
    if (farm.canWork) this.makeMailboxAndChest()
    // The fence blocks the ground only once the scene holds the gate (the blockers ask it for the footprints).
    this.clearing?.reblockGround()
    this.interior = this.makeInterior()
    if (!farm.canWork) this.showOwnerAtWork(this.interior)
    this.decorations = new FarmDecorations(
      this,
      room!,
      this.map,
      this.pieceImages,
      this.audio,
      this.lighting,
      this.player,
      this.remote,
      this.sky!,
      this.store.doc,
      () => this.interior!.placedViews(),
    )
    this.interior.onPlaced = () => this.decorations?.refresh()
    this.interior.ownFarmer = this.interactions.ownFarmer
  }

  private pieceNamed(name: string): Phaser.GameObjects.Image | undefined {
    return this.pieceImages.find((image) => image.name === name)
  }

  private pieceIdOf(image: Phaser.GameObjects.Image): number {
    return this.map.pieces[this.pieceImages.indexOf(image)]!.id
  }

  private hearTheSession(): void {
    this.farm.on('cellsChanged', (cells, byWeather) => {
      // Rain reaching the farm darkens the plots one by one (#304); everything else is redrawn at once.
      if (byWeather) this.groundLayer.sweep(cells, WET_SWEEP_MS)
      else for (const cell of cells) this.groundLayer.refresh(cell.u, cell.v)
      this.plots?.refresh()
      this.clearing?.sync()
    })
    this.farm.on('paid', (reis) => this.danilo?.paid(reis))
    this.farm.on('nested', () => this.toast.show(NEST_NOTICE, RARE_ID.nest))
    this.farm.on('answered', (command, outcome) => this.workFlow.answered(command, outcome))
  }

  private makeDanilo(): DaniloOnFarm {
    return new DaniloOnFarm(this, this.room!, {
      boxBottom: () => this.freeBand().bottom - NPC_TALK_OVER_BAG,
        play: (id, semitones, gain) => this.audio.play(id, semitones, gain),
        pay: (reis, from, afterMs) => this.feel.feedback.emit('paid', { reis, from, afterMs }),
        payout: () => (this.farm.canWork ? this.farm.store.doc.shipping.lastPayout : null),
        readNote: () => this.farm.run({ type: 'readNote' }),
        theftLines: () => (this.farm.canWork ? this.farm.store.doc.steal.robbed : []),
        luckLines: () => (this.farm.canWork ? this.farm.store.doc.luck.whileAway : []),
        isOutdoors: () => this.currentArea === MAP_ID.farm,
        readThefts: () => this.farm.run({ type: 'readThefts' }),
        box: this.pieceImages.find((image) => image.name === FARM_PIECE.shippingBox),
        toScreen: (world) => this.feel.space.toScreen(world),
        dust: (at) => {
          const tile = worldToTile(at.x, at.y, { x: 0, y: 0 })
          this.effects.playAtPoint(EFFECT.dust, tile.x, tile.y)
        },
        carryLights: (target, lights) => this.lighting.carryLights(target, lights),
      })
  }

  /** The water runs down the bica's channel on the hour. */
  private hearTheBica(): void {
      const stop = onRoomMessage<BicaRun>(this.room!, FARM_MSG.bica, ({ rows, secondRows }) => {
        if (this.currentArea !== MAP_ID.farm || !this.hasArrived) return
        if (rows.length > (secondRows?.length ?? 0)) this.repairPieces?.playBicaWater('first')
        if (secondRows?.length) this.repairPieces?.playBicaWater('second')
        this.audio.play(SOUND.bica)
        this.groundLayer.waterRows(rows, (u, v) => this.effects.playAt(EFFECT.splash, u, v))
      })
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stop)
  }

  private makeClearing(): FarmClearing {
    return new FarmClearing({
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
      session: this.farm,
      map: this.map,
      pieceImages: this.pieceImages,
      shadows: this.shadows,
      player: this.player,
      effects: this.effects,
      audio: this.audio,
      feedback: this.feel.feedback,
      toast: this.toast,
      roomView: this.farm.canWork ? undefined : (this.room?.state as WildStagesView | undefined),
      deeds: this.remote.deeds,
      shakeLeavesLoose: (tree) => this.ambient.shakeLoose(tree),
      falling: (tree) => this.occlusion.falling(tree),
      toScreen: (world) => this.feel.space.toScreen(world),
      placed: (pieceId, foot) => this.interactions.moveFoot(pieceId, foot),
      added: (piece, image) => this.interactions.addPiece(piece, image),
      redrawn: (image) => this.occlusion.redrawn(image),
      removed: (pieceId, image) => {
        this.interactions.removePiece(pieceId)
        this.occlusion.remove(image)
      },
      refused: (refusal) => this.workFlow.refused(refusal),
    })
  }

  private makeRepairPieces(): RepairPieces {
    const houseWork = new HouseWork({
      scene: this,
      map: this.map,
      images: this.pieceImages,
      gate: this.visitorStart(),
      shadows: this.shadows,
      tappable: (piece, image, target) =>
        this.interactions.addPiece(piece, image, target, this.farm.canWork && isMovablePiece(piece)),
      untappable: (piece) => this.interactions.removePiece(piece.id),
    })
    return new RepairPieces({
      house: houseWork,
      secondLevel: () => this.secondGarden?.bica ?? 0,
      openBica: (garden) => this.openBica(garden),
      estufaCount: () => {
        if (this.farm.canWork) return Object.values(this.store.doc.estufa ?? {}).filter((tile) => tile.crop).length
        let count = 0
        this.room?.state.estufaPlots?.forEach((plot: { cropId: string }) => {
          if (plot.cropId) count++
        })
        return count
      },
      site: new WorkSite({
            scene: this,
            room: this.room!,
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
                  play: (id) => this.audio.play(id),
                })
            },
            carryLights: (target, lights) => this.lighting.carryLights(target, lights),
            ready: () => this.hasArrived && !this.interior?.inside && !this.interior?.busy && !this.mover?.active,
            delivery: () => (this.farm.canWork ? this.farm.store.doc.buildDeliveries?.[0] : undefined),
            closeBubbles: () => this.bubbles.close(),
            lastBlow: (job: Build) => {
              this.audio.play(SOUND.fenceKnock)
              this.effects.shake(2, 140)
              const clouds = isHouseRenovation(job.what) ? houseWork.dust : [job.place!]
              for (const { x, y } of clouds) this.effects.playAtPoint(EFFECT.constructionDust, x, y, 2)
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
              this.audio.play(SOUND.buildDone)
              this.cameras.main.flashEffect.alpha = look.flash
              this.cameras.main.flash(330, 255, 213, 137)
              this.effects.playAtPoint(EFFECT.sparkle, at.x, at.y, 1.4)
              const image = this.pieceImages[index]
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
              if (this.farm.canWork) this.farm.run({ type: 'readBuild', startedAt: job.startedAt })
            },
            visitor: !this.farm.canWork,
            playerId: this.store.doc.id,
            now: () => this.store.now(),
            say: (text, iconId) => this.toast.show(text, iconId),
            impact: (at) => {
              this.audio.play(SOUND.fenceKnock)
              this.effects.playAtPoint(EFFECT.chips, at.x, at.y)
              this.effects.playAtPoint(EFFECT.dust, at.x, at.y)
            },
            approach: (at, arrived) => {
              const started = this.walkBeside({ position: at, gap: SITE.stand }, () => {
                this.farm.reportPosition(this.player.position, this.player.facing, false)
                arrived()
              })
              if (!started) this.toast.show('Chegue mais perto da obra.')
            },
          }),
      map: this.map,
      pieceImages: this.pieceImages,
      shadows: this.shadows,
      view: () => this.repairsNow(),
      inHand: () => !!this.mover?.holdsWork,
      tappable: (piece, image, target) =>
        this.interactions.addPiece(piece, image, target, this.farm.canWork && isMovablePiece(piece)),
      reblock: () => this.clearing?.reblockGround(),
      reader: () => (this.farm.canWork ? { owner: true, nivel: this.store.doc.progress.level } : { owner: false }),
      note: new TagNote(this, () => this.hud.bottom),
      toScreen: (world) => this.feel.space.toScreen(world),
    })
  }

  /** What Tio Cedinho mended that works for its owner: the oven, the nursery, the mill. */
  private makeMachines(repairs: RepairPieces): void {
    const { ui } = this
    const { space, feedback } = this.feel
    const oven = repairs.imageOf(REPAIR_ID.forno)
    if (oven)
      this.oven = new Oven(
        { scene: this, session: this.farm, ui, space, feedback },
        oven,
        this.pieceIdOf(oven),
        this.lighting,
        () => this.repairsNow().oven,
      )
    const nursery = repairs.imageOf(REPAIR_ID.viveiro)
    if (nursery)
      this.nursery = new Nursery(
        this,
        this.farm,
        ui,
        space,
        nursery,
        this.pieceIdOf(nursery),
        () => this.repairsNow().nursery,
        () => feedback.emit('bagFull', { toast: true }),
      )
    const mill = repairs.imageOf(REPAIR_ID.monjolo)
    if (mill) this.monjolo = new Monjolo(this, this.farm, ui, space, mill, () => this.repairsNow().mill)
  }

  private makeThefts(doghouse: Phaser.GameObjects.Image | undefined): FarmThefts {
    return new FarmThefts({
          area: () => this.currentArea,
          roomScale: () => this.interior?.visitorView?.scale ?? 1,
          keepNamesOffBar: (bounds, id) => this.remote.keepNamesOffBar(bounds, id),
          localGesture: (gesture) => this.player.setTheft(gesture),
          doghouse,
          story: {
            home: this.pieceImages.find((image) => image.name === FARM_PIECE.house),
            store: this.farm.store,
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
            this.isStopped ||
            (this.currentArea !== MAP_ID.farm && !this.interior?.visitorView) ||
            !!this.fishing?.ownsTap,
          scene: this,
          room: this.room!,
          owner: this.farm.canWork,
          crops: this.crops,
          audio: this.audio,
          toast: this.toast,
          feedback: this.feel.feedback,
          dropRest: () => this.queue.chores.clear(),
          barShown: () => this.queue.pins.standAgain(),
          toScreen: (world) => this.feel.space.toScreen(world),
          footOf: (sessionId) =>
            sessionId === this.room?.sessionId ? this.player.sprite : this.remote.footOf(sessionId),
        })
  }

  private makeMailboxAndChest(): void {
      const mailbox = new FarmMailbox({
        scene: this,
        session: this.farm,
        store: this.store,
        image: this.pieceImages.find((image) => image.name === FARM_PIECE.mailbox),
        bag: this.bag,
        toScreen: (world) => this.feel.space.toScreen(world),
        bagFull: (screenX, screenY) => this.feel.feedback.emit('bagFull', { screenX, screenY }),
        playerName: () => ownFarmerName(this.room),
        play: (id) => this.audio.play(id),
      })
      this.mailbox = mailbox
      const chestImage = this.pieceImages.find((image) => image.name === FARM_PIECE.chest)
      const chest = new FarmChest({
        scene: this,
        session: this.farm,
        bag: this.bag,
        toast: this.toast,
        flying: this.feel.flying,
        image: chestImage,
        play: (id, semitones) => this.audio.play(id, semitones),
      })
      this.chest = chest
      if (chestImage) {
        this.chestGrowth = new ChestGrowth({
          scene: this,
          session: this.farm,
          hud: this.hud,
          flying: this.feel.flying,
          effects: this.effects,
          toast: this.toast,
          image: chestImage,
          toScreen: (world) => this.feel.space.toScreen(world),
          play: (id, semitones) => this.audio.play(id, semitones),
          raiseLid: () => chest.raiseLid(),
        })
      }
  }

  private makeInterior(): FarmInterior {
    return new FarmInterior(
      this,
      this.room!,
      this.farm,
      this.map,
      this.player,
      this.walker,
      this.bubbles,
      this.audio,
      this.lighting,
      this.overlay,
      (message) => this.toast.show(message),
      (x, y, arrive) => this.walkTo(x, y, arrive),
      (place, use) => this.walkBeside(place, use),
      this.ui,
      this.feel.space,
      this.feel.feedback,
      this.pieceImages,
      this.effects,
      this.remote.deeds,
    )
  }

  /** The garden's fence and its gate's sign (#139): the owner's from the doc, a visitor's from the room. */
  private makeGardenGate(second?: FieldOrigin): GardenGate | undefined {
    const origin = second ? { u: second.u, v: second.v } : fieldZoneOrigin(this.map)
    if (!origin) return undefined
    const roomView = this.room?.state as Partial<FarmRoomView> | undefined
    const garden = second ? 'second' : 'first'
    const source: GardenSource = this.farm.canWork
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
      shadows: this.shadows,
      player: this.player,
      audio: this.audio,
      effects: this.effects,
      space: this.feel.space,
      source,
      reblock: () => this.clearing?.reblockGround(),
      collision: () => this.map.collision,
      panned: () => this.pan.consumedGesture,
      tappable: {
        add: (piece, image) => this.interactions.addPiece(piece, image, GARDEN_SIGN_TARGET, this.farm.canWork),
        moved: (pieceId, foot) => this.interactions.moveFoot(pieceId, foot),
      },
      owner: this.farm.canWork
        ? {
            session: this.farm,
            store: this.store,
            hud: this.hud,
            flying: this.feel.flying,
            toast: this.toast,
            walkBeside: (place, use) => this.walkBeside(place, use),
            lookAt: (x, y, ms) => this.walker.lookAt(x, y, ms),
            recentre: () => this.walker.recentre(),
            viewFollows: () => this.walker.viewFollows,
          }
        : undefined,
    })
  }

  /** The decoration fence: the owner's from the doc, so it answers at once, a visitor's from the room. */
  private makeFence(): FarmFence {
    const { toast, audio, costTag, bag, flying } = this.ui
    const fence = new FarmFence({
      scene: this,
      session: this.farm,
      shadows: this.shadows,
      interactions: this.interactions,
      standing: (this.room ? layoutOfFarm(this.farm, this.room) : this.farm.store.doc.layout).fence ?? [],
      effects: this.effects,
      audio,
      toast,
      costTag,
      bag,
      flying,
      feedback: this.feel.feedback,
      space: this.feel.space,
      ear: () => this.player.position,
      countChanged: () => this.touch.refreshToolChip(),
      moved: () => this.clearing?.reblockGround(),
    })
    if (this.farm.canWork) {
      const stop = this.farm.store.watch(
        ({ layout }) => JSON.stringify(layout.fence ?? []),
        () => fence.show(this.farm.store.doc.layout.fence),
      )
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, stop)
    }
    return fence
  }

  /** The farm's repairs (#272): the owner's from the doc, a visitor's from the room. */
  private repairsNow(): RepairsView {
    if (this.farm.canWork) return repairsView(this.store.doc, this.store.now())
    return parseRepairsView((this.room?.state as Partial<FarmRoomView> | undefined)?.repairs)
  }

  private openBica(garden: GardenId): void {
    const piece = this.map.pieces.find(
      (p) => p.piece === 'bica_quebrada' && (p.id === SECOND_BICA_ID) === (garden === 'second'),
    )
    if (!piece || !this.farm.canWork) return
    const { bag, toast, audio } = this.ui
    const show = () => {
      this.farm.reportPosition(this.player.position, this.player.facing, false)
      bag.open([
        bicaView(
          this.farm.store.doc,
          garden,
          () => this.farm.store.now(),
          (row) => {
            if (Object.values(row.short).some(Boolean)) {
              audio.play(SOUND.denied)
              toast.show(row.short.reis ? 'Faltam réis' : 'Faltam materiais')
              return
            }
            const result = this.farm.run({ type: FARM_COMMAND.bica, garden, level: row.level })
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

  /** Tio Cedinho's first-day tour (#137): it steps aside while a sheet, a menu, a show or Danilo holds the screen. */
  private makeTour(): CedinhoTour | undefined {
    const fieldOrigin = fieldZoneOrigin(this.map)
    if (!fieldOrigin) return undefined
    // Ana only teaches the first cast. Keep Cedinho quiet through later casts and between them, too.
    const fishing = () => this.fishing?.ownsTap || this.fishing?.isRodHeld
    return new CedinhoTour({
      scene: this,
      store: this.store,
      fieldOrigin,
      isTilled: (u, v) => this.ground.terrainOf(u, v) === GROUND_TERRAIN.tilled,
      piece: (name) => {
        const foot = this.map.pieces.find((piece) => piece.piece === name)?.position
        const image = this.pieceImages.find((candidate) => candidate.name === name)
        return foot && image ? { foot, image } : undefined
      },
      farmerFoot: () => this.player.sprite,
      hudBottomRowTop: () => Math.min(this.voice.top, this.chip.top ?? Infinity),
      skip: () => this.farm.run(SKIP_TOUR_COMMAND),
      play: (id, semitones, gain) => {
        if (!fishing()) this.audio.play(id, semitones, gain)
      },
      quiet: () => this.screenHeld || fishing() || (this.jar?.takesStage ?? false),
      view: {
        lookAt: (x, y, ms) => this.walker.lookAt(x, y, ms),
        recentre: () => this.walker.recentre(),
        viewFollows: () => this.walker.viewFollows,
        farmerBusy: () =>
          this.isStopped ||
          this.currentArea !== MAP_ID.farm ||
          this.player.isMoving ||
          (this.queue.chores.isBusy),
      },
    })
  }

  /** The jar on the porch (#206): it opens once its owner is out in the yard with nothing else going on. */
  private makePorchJar(): PorchJar | undefined {
    const house = this.pieceImages.find((image) => image.name === FARM_PIECE.house)
    if (!house) return undefined
    const { lighting } = this
    if (!this.farm.canWork) return new PorchJar({ scene: this, house, lighting })
    return new PorchJar({
      scene: this,
      house,
      lighting,
      owner: {
        session: this.farm,
        hud: this.hud,
        audio: this.audio,
        player: this.player,
        space: this.feel.space,
        outdoors: () => this.currentArea === MAP_ID.farm,
        quiet: () =>
          this.hasArrived && !this.screenHeld && !this.isStopped && !this.mailbox?.isOpen && !this.fishing?.ownsTap,
      },
    })
  }

  /** The seed crate's sheet and its feel (#135). */
  private makeSeedCrate(): SeedCrate {
    return new SeedCrate({
      scene: this,
      session: this.farm,
      bag: this.bag,
      hud: this.hud,
      toast: this.toast,
      audio: this.audio,
    })
  }

  /** A friend's farm shows what its owner does on it. */
  private showOwnerAtWork(interior: FarmInterior): void {
    const deeds = this.remote.deeds
    if (!deeds) return
    new OthersOnFarm({
      scene: this,
      deeds,
      effects: this.effects,
      audio: this.audio,
      popCrop: ({ u, v }) => (interior.estufa ?? this.crops).popAt(u, v),
      refreshPlots: () => (interior.estufa ? interior.estufa.sync() : this.visitorPlots?.refresh()),
      animals: () => interior.coop.room,
      imageOf: (pieceId) => interior.imageOf(pieceId),
    })
  }

  // --- What the farmer does there --------------------------------------------------------------------------------------------

  protected override chores(): MapChores {
    return {
      clearing: this.clearing,
      ground: {
        plots: this.work,
        markedEnergy: () => this.workFlow.markedEnergy(),
        isPainting: () => this.painter.paintsOnDrag && this.input.activePointer.isDown,
      },
      getUp: () => this.standUp(),
      overhead: () => this.thefts?.overhead ?? NOTHING_OVERHEAD,
    }
  }

  protected override setToWork(): void {
    this.setUpActions()
    this.setUpEditing()
    if (this.farm.canWork)
      this.werewolf = new Werewolf(this, this.room!, this.map, this.pieceImages, this.clearing!.wilds, this.audio)
    this.store.onChange(() => {
      this.clearing?.sync()
      this.hud.updateEnergy(this.store.now())
      if (!this.bag.showingBag) this.bag.refresh()
      // The can's water and the seeds left change as the farmer works.
      this.touch.refreshToolChip()
      this.touch.refreshOpenSeedArc()
      this.tour?.refresh()
      this.repairPieces?.sync()
    })
    this.refreshed()
    exposeDebugApi(this.game, this, this.player, this.bubbles)
  }

  protected override debugParts(): Partial<WorldDebugSource> {
    return { walkTo: (u, v) => this.walkTo(u, v) }
  }

  /** What a visitor is told to take joins the queue too; an owner takes nothing from themselves. */
  private makeTheftErrands({ chores, taps }: SceneChores): TheftErrands | undefined {
    const { thefts, room } = this
    if (this.farm.canWork || !thefts || !room) return undefined
    return new TheftErrands({
      thefts,
      chores,
      taps,
      farm: () => room.state as FarmRoomView,
      store: this.store,
      session: this.farm,
      player: this.player,
      walker: this.walker,
      isClear: (from, to) => this.isStepClear(from, to),
      toast: this.toast,
    })
  }

  /** The good luck powder a visitor throws on a friend's plants (#359). */
  private makeLuckErrands({ chores, taps }: SceneChores): LuckErrands | undefined {
    if (this.farm.canWork || !this.room) return undefined
    return new LuckErrands({
      scene: this,
      room: this.room,
      chores,
      taps,
      store: this.store,
      session: this.farm,
      player: this.player,
      walker: this.walker,
      effects: this.effects,
      powder: new PowderThrow(this),
      audio: this.audio,
      toast: this.toast,
      feedback: this.feel.feedback,
    })
  }

  /** The farmer's work, places and touch handling, once everything they use is built. */
  private setUpActions(): void {
    const { chores } = this.queue
    const theftErrands = this.makeTheftErrands(this.queue)
    if (this.interior) this.interior.coop.theftErrands = theftErrands
    this.sites = new FarmSites({
      scene: this,
      map: this.map,
      interactions: this.interactions,
      session: this.farm,
      player: this.player,
      chores,
      audio: this.audio,
      feedback: this.feel.feedback,
      effects: this.effects,
      space: this.feel.space,
      bag: this.bag,
      bagViews: this.farmBagViews,
      well: this.well,
      seedCrate: this.farm.canWork ? this.makeSeedCrate() : undefined,
      chest: () => this.chest,
      chestGrowth: () => this.chestGrowth,
    })
    this.workFlow = new FarmWorkFlow({
      scene: this,
      plots: this.plots,
      work: this.work,
      chores,
      crops: this.crops,
      clearing: this.clearing!,
      interactions: this.interactions,
      effects: this.effects,
      player: this.player,
      store: this.store,
      map: this.map,
      audio: this.audio,
      feedback: this.feel.feedback,
      toast: this.toast,
      space: this.feel.space,
      pulseGardenSign: (cell) => {
        const first = this.gardenGate
        const second = this.secondGate
        if (cell && second && first && second.distanceTo(cell) < first.distanceTo(cell)) second.pulse()
        else first?.pulse()
      },
      treeRefusal: new TreeSeedRefusal(this, this.toast, this.audio),
      areas: TOOL_AREAS,
    })
    this.areaControl = this.plots
      ? new AreaControl({
          scene: this,
          areas: TOOL_AREAS,
          store: this.store,
          audio: this.audio,
          painter: this.painter,
          player: this.player,
          plots: this.plots,
          work: this.work,
          workFlow: this.workFlow,
          costTag: this.costTag,
          refreshChip: () => this.touch.refreshToolChip(),
        })
      : undefined
    const returning = new Map<number, { frame: MachineId; point: { x: number; y: number } }>()
    this.farm.on('answered', (command, outcome) => {
      if (command.type !== 'guardar') return
      const flight = returning.get(command.placed)
      returning.delete(command.placed)
      if (flight && !outcome.refusal) this.returnMachine(flight.frame, flight.point)
    })
    this.farm.on('refused', (refusal, command) => {
      returning.clear()
      if (refusal === FARM_REFUSAL.locked && command?.type === FARM_COMMAND.plant) {
        this.workFlow.refused(FARM_REFUSAL.locked, { u: command.u, v: command.v }, false, command.seedId)
      }
    })
    this.touch = new FarmTouch({
      nursery: () => this.nursery,
      nameDog: () => {
        this.dogNameSheet ??= new DogNameSheet(this, this.farm, this.ui)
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
      interior: this.interior,
      scene: this,
      map: this.map,
      session: this.farm,
      room: this.room!,
      store: this.store,
      player: this.player,
      audio: this.audio,
      feedback: this.feel.feedback,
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
      luckErrands: this.makeLuckErrands(this.queue),
      chores,
      fishing: this.fishing?.spot,
      rod: this.fishing!.rod,
      startsOnUi: (over) => this.startsOnUi(over),
      showBubbles: (target) => this.showBubbles(target),
      sites: this.sites,
      workFlow: this.workFlow,
      chip: this.chip,
      costTag: this.costTag,
      hud: this.hud,
      bag: this.bag,
      toast: this.toast,
      area: () => this.areaControl,
      mailbox: () => this.mailbox,
      jar: () => this.jar,
      repairs: () => this.repairPieces,
      storeDecoration: (placed) => {
        if (!this.farm.canWork || !this.currentArea) return
        this.stopForEditing()
        if (this.hasVisitor()) {
          this.toast.show(FRIENDS_TEXT.hasVisitor)
          return
        }
        const entry = this.farm.store.doc.layout.placed.find((p) => p.id === placed)
        const { refusal } = this.farm.run({ type: 'guardar', placed })
        if (refusal === FARM_REFUSAL.bagFull) this.toast.show(BAG_FULL_NOTE.text)
        if (!refusal && entry && isMachineId(entry.frame)) {
          const scale = this.interior?.roomScale ?? 1
          const pt = tileToWorld(entry.position.x, entry.position.y, vec2())
          returning.set(placed, { frame: entry.frame, point: vec2(pt.x * scale, pt.y * scale) })
        } else this.audio.play(refusal ? SOUND.denied : SOUND.toolStowed)
      },
      move: (id) => {
        this.stopForEditing()
        this.mover?.start(id)
      },
      playBlocked: () => this.isStopped,
      walkBeside: (place, use) => this.walkBeside(place, use),
      horses: this.horses!,
    })
  }

  private hasVisitor() {
    return ((this.room?.state as { farmers?: Map<string, unknown> })?.farmers?.size ?? 0) > 1
  }

  private returnMachine(id: MachineId, world: { x: number; y: number }) {
    const land = () => {
      this.audio.play(SOUND.toolStowed)
      this.bag.pulseButton(false)
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) land()
    else this.feel.flying.fly(id, this.feel.space.toScreen(world), () => this.bag.buttonCentre(), 1, land)
  }

  private stopForEditing() {
    this.queue.chores.clear()
    this.walker.halt()
    this.bubbles.close()
  }

  /** Keep the owner and late arrivals on the same layout while the farm is being rearranged. */
  private setUpEditing(): void {
    const room = this.room!
    const syncGarden = (layout: FarmLayout, landing = false) => {
      const original = this.farm.wilds.map && fieldZoneOrigin(this.farm.wilds.map)
      const current = fieldZoneOrigin(this.map)
      if (!original || !current) return
      const origin = gardenOrigin(layout, original)
      if (!landing && current.u === origin.u && current.v === origin.v) return
      const raw = this.farm.wilds.map!
      const bica = gardenBica(raw, original, origin)
      if (bica) {
        const index = this.map.pieces.findIndex((p) => p.id === bica.id)
        const piece = this.map.pieces[index]
        if (piece) {
          Object.assign(piece, layout.moved[bica.id] ? bica : raw.pieces.find((p) => p.id === bica.id))
          const image = this.pieceImages[index]!
          stand(image.setVisible(true), piece, this.shadows)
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
      this.occlusion.moved(this.pieceImages[index]!)
      this.interactions.moveFoot(piece.id, piece.position)
      this.clearing?.reblockGround()
    }
    if (this.farm.canWork) {
      this.farm.on('answered', (command, outcome) => {
        if (command.type !== FARM_COMMAND.bica) return
        if (outcome.refusal) return
        this.hud.showChange(-REPAIRS.bica[command.level - 1]!.reis)
        this.audio.play(SOUND.buy)
      })
      this.farm.on('refused', (_, command) => {
        if (command?.type === FARM_COMMAND.bica) this.toast.show('Confira o espaço e os materiais da bica')
      })
      room.onDrop(() => this.mover?.denied())
      onRoomMessage(room, FARM_MSG.editDenied, () => {
        this.mover?.denied()
        this.toast.show(FRIENDS_TEXT.hasVisitor)
      })
      this.farm.on('answered', (command, outcome) => {
        if (command.type !== 'construir' || !command.position || outcome.refusal) return
        const cost = plannedPrice(command.what)
        if (!cost) return
        const from = this.hud.coinCentre()
        const at = tileToWorld(command.position.x, command.position.y, vec2())
        this.hud.showChange(-cost)
        this.feel.flying.fly(
          COIN_ICON,
          from,
          () => this.feel.space.toScreen(at),
          FEEL.maxCoinsFlying,
          () => this.audio.playInRow(SOUND.coin),
        )
      })
      this.mover = new MovePiece(this, {
        interior: () => (this.interior?.inside ? this.interior : undefined),
        facing: () => this.player.facing,
        returnMachine: (id, point) => this.returnMachine(id, point),
        session: this.farm,
        map: this.map,
        images: this.pieceImages,
        shadows: this.shadows,
        audio: this.audio,
        toast: this.toast,
        effects: this.effects,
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
          this.toast.show(FRIENDS_TEXT.hasVisitor)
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
            this.farm.wilds.map &&
            this.farm.fieldOrigin &&
            gardenBica(
              this.farm.wilds.map,
              this.farm.fieldOrigin,
              second ? this.secondGarden! : gardenOrigin(this.farm.store.doc.layout, this.farm.fieldOrigin),
              level,
              second ? 'second' : 'first',
            )
          if (target && bica) {
            bica.setVisible(false)
            this.shadows.replace(target.id, null)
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
              if (second) syncSecond(this.farm.store.doc.layout, true)
              else syncGarden(this.farm.store.doc.layout, true)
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
      const raw = this.farm.wilds.map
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
        this.pieceImages.push(image)
        this.occlusion.add(image)
        this.repairPieces?.register(next, image, 'bica')
      }
      const piece = this.map.pieces[index]!
      Object.assign(piece, next)
      const image = this.pieceImages[index]!
      stand(image.setVisible(!extra.building), piece, this.shadows)
      moved(index)
      if (extra.building) {
        this.shadows.replace(piece.id, null)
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
      if (!this.secondGate) this.secondGate = this.makeGardenGate(extra)
      else if (relocating) this.secondGate.moveTo(extra)
      this.clearing?.reblockGround()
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
          this.pieceImages,
          next,
          this.shadows,
          this.occlusion,
          this.interactions,
          this.farm.canWork,
        )
      ) {
        this.decorations?.refresh()
        this.clearing?.reblockGround()
      }
    }
    this.syncEdit = () => {
      const state = view()
      if (this.farm.canWork) {
        const plan = this.farm.store.doc.buildPlan
        if (!offered && plan && this.hasArrived && !this.isStopped && !this.interior?.inside && !this.farm.pendingCommands) {
          offered = true
          this.mover?.build(plan)
        }
        if (blocked !== hasVisitor()) {
          blocked = hasVisitor()
          this.bag.refresh()
        }
        if (this.bubbles.isOpen) {
          const timer = machineCountdown(this.farm.store.doc, this.bubbles.selectedPiece, this.farm.store.now())
          this.bubbles.setActionLocked(ACTION.move, blocked || !!timer, timer)
          this.bubbles.setActionLocked(ACTION.storeDecoration, blocked || !!timer, timer)
        }
        if (layout !== state.layout && !this.mover?.active && !this.farm.pendingCommands) {
          layout = state.layout
          sync(parseFarmLayout(layout))
          this.repairPieces?.relocate()
          if (this.interior?.inside) this.interior.syncPlaced()
        }
      } else if (layout !== state.layout && this.farm.wilds.map) {
        // The waiting visitor built this map before the owner confirmed the move.
        layout = state.layout
        const nextLayout = parseFarmLayout(layout)
        sync(nextLayout)
        this.fence.show(nextLayout.fence)
        const current = withLayout(this.farm.wilds.map, nextLayout)
        current.pieces.forEach((next, index) => {
          const piece = this.map.pieces[index]
          if (
            !piece ||
            piece.id !== next.id ||
            (piece.position.x === next.position.x && piece.position.y === next.position.y)
          )
            return
          Object.assign(piece, next)
          stand(this.pieceImages[index]!, piece, this.shadows)
          moved(index)
        })
        this.repairPieces?.relocate()
      }
      if (siteJob !== state.job) this.repairPieces?.sync()
      const hold =
        this.repairPieces?.site?.scaffold ?? (this.farm.canWork ? this.farm.store.doc.buildDeliveries?.[0] : undefined)
      const visibleJob = hold ? JSON.stringify(hold) : state.job
      if (siteJob !== visibleJob || siteLayout !== layout) {
        siteJob = visibleJob
        siteLayout = layout
        const current = layoutOfFarm(this.farm, room)
        const extra = current.secondGarden
        // Keep the scaffold up until the builder strikes, including a job finished while offline.
        if (extra && hold?.what === BUILD_ID.secondGarden)
          syncSecond({ ...current, secondGarden: { ...extra, building: true } })
        else syncSecond(current)
        syncBuildSite(this.map, this.pieceImages, visibleJob, this.shadows, this.occlusion)
        this.buildingLights.sync(this.pieceImages)
        if (this.farm.canWork && !this.bench) {
          const bench = this.pieceImages.find((i) => i.name === WORKBENCH_FRAME)
          if (bench) this.bench = new Workbench(this, this.farm, this.ui, this.feel.space, bench)
        }
        // Retire the progress bar and builder in the very frame the scaffold comes down.
        this.repairPieces?.sync()
      }
      if (state.arrumando && !this.mover?.tiesToGate) sign.show()
      else sign.hide()
      const waiting = !this.farm.canWork && state.arrumando
      const released = this.waitingAtGate && !waiting
      this.waitingAtGate = waiting
      if (released && this.hasArrived) this.comeInThroughGate()
    }
    this.syncEdit()
  }

  // --- What holds the farm -----------------------------------------------------------------------------------------------------

  protected override readonly goesOnWhileAway = true

  protected override get isShowing(): boolean {
    return (
      !!this.thefts?.dog?.story.busy ||
      !!this.dogNameSheet?.busy ||
      !!this.invitation?.isOpen ||
      !!this.bench?.open ||
      !!this.interior?.busy ||
      !!this.interior?.coop.milking ||
      !!this.repairPieces?.site?.busy ||
      this.waitingAtGate ||
      !!this.mover?.active ||
      this.gardenBusy
    )
  }

  /** Pause normal play while disconnected, at a meal or while a farm edit is in progress. */
  private get isStopped(): boolean {
    return this.held || this.meals.isEating
  }

  private get gardenBusy() {
    return !!(this.gardenGate?.busy || this.secondGate?.busy)
  }

  /** An edit, a sheet, the menu, bubbles, a show or Danilo's lines hold the screen. */
  private get screenHeld(): boolean {
    return (
      !!this.mover?.active ||
      this.bubbles.isOpen ||
      this.bag.isOpen ||
      this.hud.isMenuOpen ||
      this.feel.levelUp.shownLevel !== null ||
      this.gardenBusy ||
      (this.danilo?.speaking ?? false)
    )
  }

  /** Nothing goes on out in the yard: a guest may come up. */
  private get isQuietOutside(): boolean {
    return (
      this.hasArrived &&
      this.isOutdoors &&
      !document.hidden &&
      !this.isStopped &&
      !this.screenHeld &&
      !this.mailbox?.isOpen &&
      !this.tour?.step &&
      !this.fishing?.ownsTap &&
      !this.jar?.takesStage
    )
  }

  protected override get isCarried(): boolean {
    return !!this.interior?.busy || this.isHopping
  }
  /** The garden's fence is about to carry the farmer off where it lands. */
  private get isHopping(): boolean {
    return !!(this.gardenGate?.movesFarmer || this.secondGate?.movesFarmer)
  }
  protected override get isResting(): boolean {
    return !!this.interior?.resting
  }
  protected override get isInside(): boolean {
    return !!(this.interior?.busy || this.interior?.inside)
  }
  protected override get eatsUnseen(): boolean {
    return this.isResting || !!this.thefts?.isTaking
  }
  protected override get blocksPanels(): boolean {
    return !!this.fishing?.ownsTap || !!this.thefts?.dog?.story.busy
  }
  protected override get handTop(): number | undefined {
    return this.chip.top
  }
  protected override get hidesPins(): boolean {
    return [this.gardenGate, this.secondGate, this.tour, this.interior].some((show) => show?.guidesView)
  }

  /** While the garden's fence hops him out, the hop shows where he goes. */
  protected override putBack(at: Vec2): void {
    if (this.isHopping) return
    this.dropWork()
    super.putBack(at)
  }

  // --- The hand ---------------------------------------------------------------------------------------------------------------

  protected override ownUi(): readonly MapUi[] {
    const own: readonly (Pick<MapUi, 'owns'> | undefined)[] = [
      this.dogNameSheet,
      this.bench,
      this.chip,
      this.thefts?.chase,
      this.connection?.takenOver,
      this.danilo,
      this.areaControl,
      this.tour,
      this.gardenGate,
      this.secondGate,
    ]
    const { mailbox } = this
    return [
      ...own.flatMap((ui) => (ui ? [{ owns: (object: Phaser.GameObjects.GameObject) => ui.owns(object) }] : [])),
      ...(mailbox ? [mailbox] : []),
    ]
  }

  /** A tab or row of the letters can destroy its own hit target before the finger's lift reaches the scene. */
  protected override startsOnUi(over: Over): boolean {
    return !!this.mailbox?.isOpen || super.startsOnUi(over)
  }

  /** While the garden's fence goes up the player may still look around; a tool in hand paints instead. */
  protected override mayPan(over: Over): boolean {
    if (this.gardenBusy) return true
    const { painter, touch } = this
    return super.mayPan(over) && !this.meals.isEating && !painter.paintsOnDrag && !touch.feeding && !touch.laysFence
  }

  /** A piece is set down anywhere: the view may back off for it. */
  protected override mayZoom(over: Over): boolean {
    if (this.decorations?.watching) return false
    if (!this.mover?.active) return super.mayZoom(over)
    return !this.isSheetOpen && !this.startsOnUi(over)
  }

  protected override wheelTurns(dy: number): boolean {
    return this.touch.onWheel(dy)
  }
  protected override fingerDown(pointer: Phaser.Input.Pointer, over: Over): void {
    this.touch.onPointerDown(pointer, over)
  }
  protected override fingerMoved(pointer: Phaser.Input.Pointer): void {
    this.touch.onPointerMove(pointer)
  }
  protected override fingerUp(pointer: Phaser.Input.Pointer): void {
    this.touch.onPointerUp(pointer)
  }

  protected override interrupted(by: Interruption): void {
    if (by === 'tap' || by === 'walk') this.thefts?.chase.cancel()
  }

  /** The thief being chased takes the tap from whatever lies over them. */
  protected override tapShow(over: Over): boolean {
    if (!this.thefts?.chase.tap(over)) return false
    this.bubbles.close()
    return true
  }

  /** A second tap on a ripe plot harvests it, so the farm hears it first. */
  protected override readonly closesBubblesFirst = false

  protected override tapFirst(tile: Vec2, world: Vec2, over: Over): boolean {
    if (this.decorations?.hurry()) return true
    // A tap beside the open fan of work areas only closes it (#401).
    if (this.areaControl?.fanOpen) {
      this.areaControl.closeFan()
      return true
    }
    if (this.touch.isOffBeds(tile)) {
      this.touch.putToolAway()
      return true
    }
    const { interior, jar, touch } = this
    // In a building every tap is the room's, so the numbers over what is there come first.
    if (interior?.inside && this.tapNumber(tile, world, over)) return true
    if (!jar?.isUnder(over) && interior?.tap(tile, world.x, world.y)) return true
    // With the fence in hand the finger lays it; its lines were drawn from the moment it went down.
    return touch.laysFence
  }

  /** In the field the tap belongs to the tool in hand; on the porch to the jar. */
  protected override hidesNumbers(tile: Vec2, over: Over): boolean {
    return !this.queue.chores.isBusy || !!this.jar?.isUnder(over) || this.touch.worksAt(tile)
  }

  protected override emptyHand(): void {
    if (this.painter.isHolding || this.fishing?.isRodHeld) this.touch.putToolAway()
  }

  protected override tapThing(tile: Vec2, world: Vec2, over: Over): boolean {
    return this.touch.tap(tile, world, over)
  }

  protected override targetAt(tile: Vec2, world: Vec2, over: Over): Interactable | undefined {
    return this.touch.targetAt(tile, world, over)
  }

  /** In a building the keyboard only finds the way out. */
  protected override nearest(): Interactable | undefined {
    if (!this.interior?.inside) return super.nearest()
    this.interior.showDoor()
    return undefined
  }

  /** Keyboard proximity and pointer taps must use the same private-door action and outline. */
  protected override offer(target: Interactable, at: Vec2): Interactable | undefined {
    if (!target.actions.includes(ACTION.enter) || !this.interior) return this.touch.offer(target, cellOf(at.x, at.y))
    this.interior.showDoor()
    return undefined
  }

  protected override openBubbles(target: Interactable, at: Vec2): void {
    this.touch.open(target, cellOf(at.x, at.y))
  }

  protected override pressed(choice: ChosenAction): void {
    this.touch.onBubblePress(choice)
  }

  protected override refuse(choice: ChosenAction): void {
    this.touch.onBubbleRefused(choice)
    if (this.hasVisitor() && (choice.action === ACTION.move || choice.action === ACTION.storeDecoration))
      this.toast.show(FRIENDS_TEXT.hasVisitor)
  }

  protected override chooseOwn(choice: ChosenAction): boolean {
    return this.touch.chooseOwn(choice)
  }
  protected override chooseFirst(choice: ChosenAction): boolean {
    return this.touch.chooseFirst(choice)
  }
  /** The gate of a friend's farm leads the visitor back out to the trail. */
  protected override act({ action, target }: ChosenAction): boolean {
    if (action !== ACTION.goHome) return false
    this.goThrough(doorOfTarget(this.map, target))
    return true
  }

  protected override standUp(): void {
    this.decorations?.stand()
  }

  /** Walks the player to a ground point (tiles) along a path around obstacles. A walk order drops pending work. */
  walkTo(u: number, v: number, onArrival?: () => void): boolean {
    this.standUp()
    this.dropWork()
    return this.walker.walkTo(u, v, onArrival)
  }

  /** Walks the player to the nearest place beside something and uses it there. It drops pending work, as any walk. */
  private walkBeside(place: UsePlace, use: () => void): boolean {
    this.standUp()
    this.dropWork()
    return this.walker.walkBeside(place, use)
  }

  /** Whether a straight step between two ground points (tiles) meets nothing, in the yard or in the room he is in. */
  private isStepClear(from: Vec2, to: Vec2): boolean {
    return isLineClear((this.interior?.roomMap ?? this.map).collision, from, to)
  }

  // --- Arriving ------------------------------------------------------------------------------------------------------------------

  /** The farm says its own name, on a sign of its own. */
  protected override placeName(): undefined {
    return undefined
  }

  /** Only announce the destination after its room and map are ready. */
  protected override arrived(): void {
    const { farm, visit } = this
    const { doc } = this.store
    if (farm.visitedFarm !== null || this.entry.arrived)
      showFarmSign(this, farm, visit.isVisitor ? doc.steal.visit?.area : doc.location.mapId)
    if (visit.isVisitor && !visit.isResumed && !this.waitingAtGate) this.comeInThroughGate()
    this.danilo?.allowNotes((reis) => this.hud.previewPayment(reis))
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
      play: (id) => this.audio.play(id),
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

  // --- A frame --------------------------------------------------------------------------------------------------------------------

  protected override playPlace(minute: number): void {
    this.soundscape.updateHour(minute, estufaOf(this) ? SOUND.greenhouse : undefined)
  }

  protected override showThefts(): void {
    const { farm, store } = this
    const { doc } = store
    const state = this.room?.state as FarmRoomView | undefined
    const visited = farm.canWork ? null : { suffered: state?.theftsSuffered ?? 0, ceiling: state?.theftCeiling ?? 0 }
    this.hud.setThefts(theftCounts(doc, store.now(), visited))
    // On a friend's farm, the good luck powder the player threw there today (#359).
    const ownerId = farm.canWork ? undefined : doc.steal.visit?.ownerId
    this.hud.setLuck(
      ownerId === undefined ? null : luckCounts(doc, ownerId, state?.luckReceived ?? 0, store.now()),
    )
  }

  /** Once a second: water runs out, crops move on, the box is paid at midnight. */
  protected override refreshed(): void {
    const now = this.store.now()
    if (!this.invitation && this.farm.canWork && this.room && invitationReady(this.store.doc, now))
      this.invitation = new GateInvitation(this, this.farmEntrance(), this.room, this.store.doc)
    this.visitorPlots?.refresh()
    this.plots?.refresh()
    this.clearing?.sync()
    // A growing fence can put its sign under a tree crown. Let a nearby farmer see it.
    for (const gate of [this.gardenGate, this.secondGate]) {
      if (!gate?.fence.sign.visible) continue
      const { u, v } = gate.fence.signFoot
      if (Math.hypot(this.player.position.x - u, this.player.position.y - v) > PIECE_REACH_TILES) continue
      const { x, y } = gate.signCentre()
      this.occlusion.reveal(x, y, 2 * FARM_REFRESH_MS, true)
    }
    this.tour?.refresh(now)
    // A visitor sees a repair Tio finished on the owner's farm (the room's view).
    this.repairPieces?.sync()
  }

  override update(time: number, deltaMs: number): void {
    if (!this.frozen) super.update(time, deltaMs)
  }

  protected override works(deltaMs: number, isStill: boolean): void {
    this.work.update(deltaMs, isStill)
    if (!isStill) this.touch.putSpentAway()
    this.clearing?.update(deltaMs, isStill)
  }

  protected override drawOthers(): void {
    this.interior?.update()
    this.remote.update(performance.now(), this.mover?.building, this.interior?.visitorView)
  }

  protected override frame(deltaMs: number): void {
    const isAway = !this.isOutdoors
    const isEditing = !!this.mover?.active
    this.repairPieces?.site?.update(deltaMs, !isAway)
    this.syncEdit?.()
    this.oven?.update(isEditing || isAway, this.bubbles.selectedPiece)
    this.nursery?.update(isEditing || isAway, this.bubbles.selectedPiece)
    this.monjolo?.update(isEditing || isAway)
    this.bench?.update(isEditing || isAway)
    this.mover?.update(deltaMs, this.isConnectionDown)
    this.decorations?.update(deltaMs, this.store.now(), isAway, isEditing)
    this.thefts?.update()
    this.showThefts()
    this.danilo?.update()
    this.jar?.update()
    this.gardenGate?.update()
    this.secondGate?.update()
    // Coming home, what the porch jar has to show comes first (#206).
    if (this.hasArrived && !this.jar?.takesStage) this.tour?.start()
    this.tour?.update(deltaMs)
    this.crops.update(this.time.now, this.player.sprite.x, this.player.sprite.y)
    this.crops.sway()
    this.plots?.holdCan(this.painter.isHolding && this.painter.action === ACTION.water)
  }

  protected override ownFeet(feet: Vec2[]): void {
    const danilo = this.danilo?.foot()
    if (danilo) feet.push(danilo)
  }

  protected override underfoot(deltaMs: number, feet: readonly Vec2[]): void {
    const { player, store } = this
    this.fence.gates.update(this.time.now, feet, player.position)
    this.decorations?.greet(deltaMs, feet)
    if (this.isQuietOutside && !player.isMoving) this.invitation?.update(player.position, this.toast, this.audio)
    this.werewolf?.update(store.now(), store.doc, feet, deltaMs, this.isQuietOutside && !store.doc.energy.sleep)
  }

  /** What scripted checks read of the farm (`window.__ff2`). */
  readonly debugView = new FarmDebugView(() => ({
    mover: this.mover,
    map: this.map,
    ground: this.ground,
    store: this.store,
    session: this.farm,
    connection: this.connection,
    remoteFarmers: this.remote,
    voice: this.voice,
    plots: this.plots,
    crops: this.crops,
    player: this.player,
    fishing: this.fishing?.spot,
    effects: this.effects,
    work: this.work,
    touch: this.touch,
    painter: this.painter,
    farmerPin: this.pins.farmer,
    chip: this.chip,
    takenOver: this.connection?.takenOver,
    toast: this.toast,
    bag: this.bag,
    hud: this.hud,
    gifts: this.gifts,
    costTag: this.costTag,
    labels: this.feel.labels,
    secondGate: this.secondGate,
    gardenGate: this.gardenGate,
    tour: this.tour,
    area: this.areaControl,
    mailbox: this.mailbox,
    jar: this.jar,
  }))
}

/** The farm's layout (#257): the owner's from their doc, a visitor's from the room the owner keeps. */
function layoutOfFarm(session: FarmSession, room: Room): FarmLayout {
  return session.canWork ? session.store.doc.layout : layoutInRoom(room)
}

const layoutInRoom = (room: Room): FarmLayout =>
  parseFarmLayout((room.state as Partial<FarmRoomView> | undefined)?.layout)
