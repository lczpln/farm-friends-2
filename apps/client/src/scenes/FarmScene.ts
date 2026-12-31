import type { Room } from '@colyseus/sdk'
import {
  FARM_MAP_FILE,
  FARM_MSG,
  FARM_PIECE,
  GROUND_TERRAIN,
  MAP_ID,
  PLACED_PIECE_FIRST_ID,
  fieldZoneOrigin,
  gardenFences,
  isBuildingFrame,
  isDecorationId,
  removeStarterSoil,
  wildSpotsOf,
  withLayout,
  type FarmRoomView,
  type FarmerView,
  type FieldOrigin,
  type HorseGround,
  type Vec2,
  type WildSpots,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { PlaceSoundscape } from '../audio/PlaceSoundscape'
import { farmSoundIds } from '../audio/sceneSounds'
import { NOTHING_OVERHEAD } from '../chores/pinPose'
import { farmMapKey } from '../constants/assets'
import { ENTRY_MUSIC, FARM_MUSIC, SOUND, farmSounds } from '../constants/audio'
import type { CharacterCycle } from '../constants/character'
import { EFFECT } from '../constants/effects'
import { ACTION } from '../constants/interaction'
import { BAG_FULL_NOTE, BAG_TAB_ICON } from '../constants/ui'
import { toolTierIcon } from '../constants/wilds'
import { exposeDebugApi } from '../debug/debugApi'
import type { WorldDebugSource } from '../debug/worldDebugApi'
import { BuildingLights } from '../farm/BuildingLights'
import { FarmDebugView } from '../farm/FarmDebugView'
import type { FarmSession } from '../farm/FarmSession'
import { cellOf } from '../farm/touch/PlotTouch'
import type { FarmUi } from '../farm/FarmUi'
import { type BagUses, type FarmBagViews, createFarmBagViews } from '../farm/bagViews'
import { dressFarm } from '../farm/farmBiome'
import type { MapFeedbackExtras } from '../farm/mapFeedback'
import { estufaOf } from '../farm/plotSpace'
import type { FarmMap } from '../farm/sections/FarmMap'
import { FarmSections } from '../farm/sections/FarmSections'
import { hasCompany, layoutInRoom } from '../farm/sections/farmView'
import type { MapFishingParts } from '../fishing/MapFishing'
import { hasWater } from '../fishing/fishingStand'
import type { SceneHorsesParts } from '../horses/SceneHorses'
import type { ChosenAction, Interactable } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { BonusBringer } from '../jar/BonusBringer'
import { FigureComings } from '../net/FigureComings'
import { OwnerFarmSession, VisitorFarmSession } from '../net/OnlineFarmSession'
import { type RemoteFarmersParts, farmCyclesOf } from '../net/RemoteFarmers'
import { devFarmRequest } from '../net/devFarmRequest'
import { type JoinedRoom, joinFarmRoom } from '../net/joinRoom'
import { onRoomMessage } from '../net/onRoomMessage'
import type { BagView } from '../ui/BagPanel'
import { EnergyCostTag } from '../ui/EnergyCostTag'
import type { MapLoading } from '../ui/MapLoading'
import { showFarmSign } from '../ui/PlaceSign'
import { ToolChip } from '../ui/hud/ToolChip'
import { luckCounts } from '../ui/luck/luckCounts'
import { theftCounts } from '../ui/theft/theftCounts'
import { AmbientLife } from '../world/AmbientLife'
import { GrassBends } from '../world/GrassBends'
import type { PieceArtFrame } from '../world/PieceLayer'
import { WaterLife } from '../world/WaterLife'
import type { GroundRise } from '../world/bridgeDeck'
import { farmPieceArtFrame } from '../world/pieceName'
import { doorOfTarget } from '../world/travel'
import { MapScene } from './base/MapScene'
import { type MapAir, OpenAir } from './base/OpenAir'
import { type LaidMap, layTiledMap } from './base/layTiledMap'
import type { Interruption, MapChores, MapUi, Over } from './base/mapTypes'
import type { Seat } from './base/takeSeat'
import type { FarmSceneData } from './entry/entryScreen'
import { releaseEntryArt } from './gameAssets'

/**
 * The player's farm, or a friend's on a visit. Everything a map has anywhere comes from `MapScene`; what the farm is
 * made of is in its sections (`farm/sections`), each with a state of its own. Here is only what the farm answers to the
 * base, handed on to the section that knows. Plays through a FarmSession on the farm room: the server decides everything
 * and the scene shows its prediction. There is no play without the server.
 */
export class FarmScene extends MapScene implements FarmMap {
  declare session: FarmSession
  fieldOrigin: FieldOrigin | undefined
  ui!: FarmUi
  chip!: ToolChip
  costTag!: EnergyCostTag
  ambient!: AmbientLife
  /** The coop's and the barn's windows, which come and go with the building. */
  buildingLights!: BuildingLights
  /** Holds the simulation step still while scripted checks drag or cut the socket; pointer events still reach the scene. */
  frozen = false
  private sections: FarmSections | undefined
  private wilds!: WildSpots
  private soundscape!: PlaceSoundscape
  private farmBagViews!: FarmBagViews
  /** The gate as the player came in by it: a friend's farm, and whether they had left the game on it. */
  private visit = { isVisitor: false, isResumed: false }
  private entry: FarmSceneData = {}

  constructor() {
    super(MAP_ID.farm)
  }

  /** What the farm is made of; it stands from `dress` until the scene closes. What may be asked later reads `sections`. */
  private get farm(): FarmSections {
    return this.sections!
  }

  // Scripted checks ask for these while the farm is still loading.
  get changingPose(): boolean {
    return !!this.sections?.interior?.changingPose
  }

  get currentArea() {
    return this.sections ? this.sections.currentArea : MAP_ID.farm
  }

  /** The loading has left and the farm is in play (a visitor's walk in through the gate has begun). */
  get mapIn(): boolean {
    return this.hasArrived
  }

  // --- Coming in ----------------------------------------------------------------------------------------------------------

  protected override reset(data: FarmSceneData): void {
    this.entry = data
    this.frozen = false
    this.sections = undefined
    releaseEntryArt(this)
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
    return farmSoundIds(this.session.biome)
  }

  /** The soil, the crops and what the hand holds. */
  protected override dress(): void {
    const { session, ground, groundLayer, pieceImages } = this
    dressFarm(this, session.biome, ground, groundLayer, pieceImages)
    const farm = new FarmSections(this)
    this.sections = farm
    this.chip = new ToolChip(this, () => farm.hand.putAway(), {
      tap: () => farm.hand.area?.cycle(),
      hold: (x, top) => farm.hand.area?.openFan(x, top),
    })
    this.costTag = new EnergyCostTag(this, () => this.feel.space.boxesToScreen(this.queue.targets))
    this.soundscape = new PlaceSoundscape(this, this.audio, farmSounds(session.biome))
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
    this.ambient.setBlooms(() => this.farm.field.crops.standing())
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
      gestureOf: (id) => this.farm.visits?.thefts.gestureOf(id) ?? this.fishing?.gestureOf(id),
    }
  }

  protected override groundRise(): GroundRise {
    const rise = super.groundRise()
    return (u, v) => (this.sections?.isOutdoors ? rise(u, v) : 0)
  }

  /** A visitor's gate leads home to their own farm (#168); the owner's to the village. */
  protected override makeInteractions(): Interactions {
    const { canWork } = this.session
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
      this.session,
      (id) => this.audio.play(id),
      () => this.toast.show(BAG_FULL_NOTE.text, BAG_TAB_ICON.bag),
      uses,
    )
    return this.farmBagViews.bag
  }

  protected override bagUses(): BagUses {
    return {
      holdSeed: (id) => this.farm.hand.touch.held.holdSeed(id),
      place: (id) => this.farm.editing.placeAction(id),
    }
  }

  protected override feedbackExtras(): MapFeedbackExtras {
    return {
      bonusBringer: new BonusBringer(this, () => this.hud.isNight),
      canIcon: () => toolTierIcon('regador', this.store.doc.tools.tiers.regador),
      garden: () => this.farm.gardens.first,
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
        putAway: () => this.farm.hand.putAway(),
        makeRoom: () => this.farm.hand.touch.held.makeRoomForRod(),
      },
    }
  }

  protected override horseGround(): () => HorseGround {
    return () => ({ grid: this.map.collision, gardens: gardenFences(this.store.doc, this.fieldOrigin) })
  }

  /** The owner's horse in the yard (#888); a friend's waits outside the gate. */
  protected override horseParts(): Partial<SceneHorsesParts> {
    return { isVisit: !this.session.canWork, isOutdoors: () => !this.farm.interior?.inside }
  }

  protected override furnish(): void {
    const { audio, hud, chip, costTag, bag, gifts, toast } = this
    const { levelUp, flying, labels } = this.feel
    this.lighting.coverWith(this.occlusion)
    this.ui = { audio, hud, chip, costTag, bagViews: this.farmBagViews, bag, gifts, toast, levelUp, flying, labels }
    audio.stopAcrossScenes(ENTRY_MUSIC)
    audio.takeOverMusic(Object.values(FARM_MUSIC))
    this.farm.stand()
    this.events.once('shutdown', () => {
      this.sections = undefined
    })
  }

  protected override chores(): MapChores {
    const { farm } = this
    return {
      clearing: farm.clearing,
      ground: farm.hand.ground,
      getUp: () => this.standUp(),
      overhead: () => farm.visits?.thefts.overhead ?? NOTHING_OVERHEAD,
    }
  }

  protected override setToWork(): void {
    const { farm } = this
    farm.start()
    this.store.onChange(() => farm.docChanged())
    this.refreshed()
    exposeDebugApi(this.game, this, this.player, this.bubbles)
  }

  protected override debugParts(): Partial<WorldDebugSource> {
    return { walkTo: (u, v) => this.walkTo(u, v) }
  }

  /** Scripted checks send him to a ground point (tiles). */
  walkTo(u: number, v: number): boolean {
    return this.walkUp.to({ x: u, y: v })
  }

  // --- What holds the farm -----------------------------------------------------------------------------------------------------

  protected override readonly goesOnWhileAway = true

  protected override get isShowing(): boolean {
    return !!this.sections?.isShowing
  }
  protected override get isCarried(): boolean {
    return !!(this.sections?.interior?.busy || this.sections?.gardens.movesFarmer)
  }
  protected override get isResting(): boolean {
    return !!this.sections?.interior?.resting
  }
  protected override get isInside(): boolean {
    const interior = this.sections?.interior
    return !!(interior?.busy || interior?.inside)
  }
  protected override get eatsUnseen(): boolean {
    return this.isResting || !!this.sections?.visits?.thefts.isTaking
  }
  protected override get blocksPanels(): boolean {
    return !!this.fishing?.ownsTap || !!this.sections?.visits?.thefts.dog?.story.busy
  }
  protected override get handTop(): number | undefined {
    return this.chip.top
  }
  protected override get hidesPins(): boolean {
    const { gardens, yard, interior } = this.farm
    return [gardens, yard?.tour, interior].some((show) => show?.guidesView)
  }

  /** While the garden's fence hops him out, the hop shows where he goes. */
  protected override putBack(at: Vec2): void {
    if (this.farm.gardens.movesFarmer) return
    this.dropWork()
    super.putBack(at)
  }

  // --- The hand ---------------------------------------------------------------------------------------------------------------

  protected override ownUi(): readonly MapUi[] {
    if (!this.sections) return []
    const { hand, gardens, works, visits, yard } = this.sections
    const own: readonly (Pick<MapUi, 'owns'> | undefined)[] = [
      yard?.dogNameSheet,
      works?.bench,
      this.chip,
      visits?.thefts.chase,
      this.connection?.takenOver,
      yard?.danilo,
      hand.area,
      yard?.tour,
      ...gardens.gates,
    ]
    const mailbox = yard?.mailbox
    return [
      ...own.flatMap((ui) => (ui ? [{ owns: (object: Phaser.GameObjects.GameObject) => ui.owns(object) }] : [])),
      ...(mailbox ? [mailbox] : []),
    ]
  }

  /** A tab or row of the letters can destroy its own hit target before the finger's lift reaches the scene. */
  override startsOnUi(over: Over): boolean {
    return !!this.sections?.yard?.mailbox?.isOpen || super.startsOnUi(over)
  }

  /** While the garden's fence goes up the player may still look around; a tool in hand paints instead. */
  protected override mayPan(over: Over): boolean {
    const { gardens, hand } = this.farm
    if (gardens.busy) return true
    return super.mayPan(over) && !this.meals.isEating && !hand.hasFinger
  }

  /** A piece is set down anywhere: the view may back off for it. */
  protected override mayZoom(over: Over): boolean {
    const { decorations, editing } = this.farm
    if (decorations?.watching) return false
    if (!editing.isActive) return super.mayZoom(over)
    return !this.isSheetOpen && !this.startsOnUi(over)
  }

  protected override wheelTurns(dy: number): boolean {
    return this.farm.hand.touch.gestures.onWheel(dy)
  }
  protected override fingerDown(pointer: Phaser.Input.Pointer, over: Over): void {
    this.farm.hand.touch.gestures.onPointerDown(pointer, over)
  }
  protected override fingerMoved(pointer: Phaser.Input.Pointer): void {
    this.farm.hand.touch.gestures.onPointerMove(pointer)
  }
  protected override fingerUp(pointer: Phaser.Input.Pointer): void {
    this.farm.hand.touch.gestures.onPointerUp(pointer)
  }

  protected override interrupted(by: Interruption): void {
    if (by === 'tap' || by === 'walk') this.farm.visits?.thefts.chase.cancel()
  }

  /** The thief being chased takes the tap from whatever lies over them. */
  protected override tapShow(over: Over): boolean {
    if (!this.farm.visits?.thefts.chase.tap(over)) return false
    this.bubbles.close()
    return true
  }

  /** A second tap on a ripe plot harvests it, so the farm hears it first. */
  protected override readonly closesBubblesFirst = false

  protected override tapFirst(tile: Vec2, world: Vec2, over: Over): boolean {
    const { decorations, interior, yard } = this.farm
    const { area, touch } = this.farm.hand
    if (decorations?.hurry()) return true
    // A tap beside the open fan of work areas only closes it (#401).
    if (area?.fanOpen) {
      area.closeFan()
      return true
    }
    if (touch.isOffBeds(tile)) {
      touch.held.putToolAway()
      return true
    }
    // In a building every tap is the room's, so the numbers over what is there come first.
    if (interior?.inside && this.tapNumber(tile, world, over)) return true
    if (!yard?.jar?.isUnder(over) && interior?.tap(tile, world.x, world.y)) return true
    // With the fence in hand the finger lays it; its lines were drawn from the moment it went down.
    return touch.held.laysFence
  }

  /** In the field the tap belongs to the tool in hand; on the porch to the jar. */
  protected override hidesNumbers(tile: Vec2, over: Over): boolean {
    const { yard, hand } = this.farm
    return !this.queue.chores.isBusy || !!yard?.jar?.isUnder(over) || hand.touch.worksAt(tile)
  }

  protected override emptyHand(): void {
    const { hand } = this.farm
    if (hand.painter.isHolding || this.fishing?.isRodHeld) hand.putAway()
  }

  protected override tapThing(tile: Vec2, world: Vec2, over: Over): boolean {
    return this.farm.hand.touch.tap(tile, world, over)
  }

  protected override targetAt(tile: Vec2, world: Vec2, over: Over): Interactable | undefined {
    return this.farm.hand.touch.targetAt(tile, world, over)
  }

  /** In a building the keyboard only finds the way out. */
  protected override nearest(): Interactable | undefined {
    const { interior } = this.farm
    if (!interior?.inside) return super.nearest()
    interior.showDoor()
    return undefined
  }

  /** Keyboard proximity and pointer taps must use the same private-door action and outline. */
  protected override offer(target: Interactable, at: Vec2): Interactable | undefined {
    const { interior, hand } = this.farm
    if (!target.actions.includes(ACTION.enter) || !interior) return hand.touch.offers.offer(target, cellOf(at.x, at.y))
    interior.showDoor()
    return undefined
  }

  protected override openBubbles(target: Interactable, at: Vec2): void {
    this.farm.hand.touch.open(target, cellOf(at.x, at.y))
  }

  protected override pressed(choice: ChosenAction): void {
    this.farm.hand.touch.gestures.onBubblePress(choice)
  }

  protected override refuse(choice: ChosenAction): void {
    const { hand, editing } = this.farm
    hand.touch.onBubbleRefused(choice)
    const isEdit = choice.action === ACTION.move || choice.action === ACTION.storeDecoration
    if (isEdit && hasCompany(this)) editing.sayHasVisitor()
  }

  protected override chooseOwn(choice: ChosenAction): boolean {
    return this.farm.hand.touch.choices.chooseOwn(choice)
  }
  protected override chooseFirst(choice: ChosenAction): boolean {
    return this.farm.hand.touch.choices.chooseFirst(choice)
  }
  /** The gate of a friend's farm leads the visitor back out to the trail. */
  protected override act({ action, target }: ChosenAction): boolean {
    if (action !== ACTION.goHome) return false
    this.goThrough(doorOfTarget(this.map, target))
    return true
  }

  protected override standUp(): void {
    this.sections?.decorations?.stand()
  }

  // --- Arriving ------------------------------------------------------------------------------------------------------------------

  /** The farm says its own name, on a sign of its own. */
  protected override placeName(): undefined {
    return undefined
  }

  /** Only announce the destination after its room and map are ready. */
  protected override arrived(): void {
    const { session, visit, farm } = this
    const { doc } = this.store
    if (session.visitedFarm !== null || this.entry.arrived)
      showFarmSign(this, session, visit.isVisitor ? doc.steal.visit?.area : doc.location.mapId)
    if (visit.isVisitor && !visit.isResumed && !farm.visits?.isWaiting) farm.visits?.comeIn()
    farm.yard?.danilo.allowNotes((reis) => this.hud.previewPayment(reis))
  }

  // --- A frame --------------------------------------------------------------------------------------------------------------------

  protected override playPlace(minute: number): void {
    this.soundscape.updateHour(minute, estufaOf(this) ? SOUND.greenhouse : undefined)
  }

  protected override showThefts(): void {
    const { session, store } = this
    const { doc } = store
    const state = this.room?.state as FarmRoomView | undefined
    const visited = session.canWork ? null : { suffered: state?.theftsSuffered ?? 0, ceiling: state?.theftCeiling ?? 0 }
    this.hud.setThefts(theftCounts(doc, store.now(), visited))
    // On a friend's farm, the good luck powder the player threw there today (#359).
    const ownerId = session.canWork ? undefined : doc.steal.visit?.ownerId
    this.hud.setLuck(ownerId === undefined ? null : luckCounts(doc, ownerId, state?.luckReceived ?? 0, store.now()))
  }

  protected override refreshed(): void {
    this.farm.refresh()
  }

  override update(time: number, deltaMs: number): void {
    if (!this.frozen) super.update(time, deltaMs)
  }

  protected override works(deltaMs: number, isStill: boolean): void {
    const { hand, clearing } = this.farm
    hand.work.update(deltaMs, isStill)
    if (!isStill) hand.touch.held.putSpentAway()
    clearing?.update(deltaMs, isStill)
  }

  protected override drawOthers(): void {
    const { interior, editing } = this.farm
    interior?.update()
    this.remote.update(performance.now(), editing.mover?.building, interior?.visitorView)
  }

  protected override frame(deltaMs: number): void {
    this.farm.update(deltaMs)
    this.showThefts()
  }

  protected override ownFeet(feet: Vec2[]): void {
    const danilo = this.farm.yard?.danilo.foot()
    if (danilo) feet.push(danilo)
  }

  protected override underfoot(deltaMs: number, feet: readonly Vec2[]): void {
    const { editing, decorations, yard } = this.farm
    editing.fence.gates.update(this.time.now, feet, this.player.position)
    decorations?.greet(deltaMs, feet)
    yard?.greet(deltaMs, feet)
  }

  /** What scripted checks read of the farm (`window.__ff2`). */
  readonly debugView = new FarmDebugView(() => ({ scene: this, farm: this.sections, farmerPin: this.pins.farmer }))
}
