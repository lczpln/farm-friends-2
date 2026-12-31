import {
  canHorseEnter,
  doorAt,
  doorCentre,
  FARM_MSG,
  tileToWorld,
  vec2,
  worldToTile,
  type CorrectMessage,
  type DocMessage,
  type FarmerView,
  type GameMap,
  type Ground,
  type HorseGround,
  type MapDoor,
  type MapId,
  type TravelReply,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import { GameAudio } from '../../audio/GameAudio'
import { MAP_SOUNDS } from '../../audio/sceneSounds'
import { SceneChores, type SceneChoresParts } from '../../chores/SceneChores'
import { GROUND_TILESET_TEXTURE_KEY } from '../../constants/assets'
import { SOUND } from '../../constants/audio'
import type { CharacterCycle } from '../../constants/character'
import { FARM_REFRESH_MS } from '../../constants/farm'
import { ACTION_KEYS } from '../../constants/input'
import { ACTION } from '../../constants/interaction'
import { SHOP_TEXT } from '../../constants/shop'
import type { PlaceStyle } from '../../constants/trail'
import { PAPER_PANEL_KEY } from '../../constants/ui'
import { isWildAction } from '../../constants/wilds'
import { DEBUG_HOUR, DEBUG_SKY } from '../../debug/debugFlags'
import { DebugOverlay } from '../../debug/DebugOverlay'
import { reportClientError } from '../../debug/errorReporter'
import { exposeWorldDebugApi, type WorldDebugSource } from '../../debug/worldDebugApi'
import { heldToolsKey } from '../../entities/heldTools'
import { Player } from '../../entities/Player'
import { createBagView, type BagUses } from '../../farm/bagViews'
import { FarmerSteps } from '../../farm/FarmerSteps'
import type { FarmSession } from '../../farm/FarmSession'
import { createMapFeedback, type MapFeedback, type MapFeedbackExtras } from '../../farm/mapFeedback'
import { mapMeals } from '../../farm/mapMeals'
import type { MealTime } from '../../farm/MealTime'
import { swallowInRoom, swallowInSession } from '../../farm/swallow'
import { WorkEffects } from '../../farm/WorkEffects'
import { hasWater } from '../../fishing/fishingStand'
import { listenForFishingTaps } from '../../fishing/fishingTaps'
import { equipAtWater, GearSwitch } from '../../fishing/GearSwitch'
import { MapFishing, type MapFishingParts } from '../../fishing/MapFishing'
import { SceneHorses, whistleOf, type SceneHorsesParts } from '../../horses/SceneHorses'
import { CameraPan } from '../../input/CameraPan'
import { KeyboardDirection } from '../../input/KeyboardDirection'
import { ActionBubbles, type ActionExtras } from '../../interaction/ActionBubbles'
import type { ChosenAction, Interactable } from '../../interaction/Interactable'
import { Interactions } from '../../interaction/Interactions'
import { listenForFriends } from '../../net/FriendNotices'
import type { JoinedRoom } from '../../net/joinRoom'
import { onRoomMessage } from '../../net/onRoomMessage'
import { ownFarmerName } from '../../net/ownFarmerName'
import { PositionReporter } from '../../net/PositionReporter'
import { RemoteFarmers, type RemoteFarmersParts } from '../../net/RemoteFarmers'
import { requestTravelReply } from '../../net/requestTravel'
import { watchMapRoom, type ConnectionWatch } from '../../net/watchMapRoom'
import { SceneReactions } from '../../reactions/SceneReactions'
import { PlayerStore } from '../../state/PlayerStore'
import { BagPanel, type BagView } from '../../ui/BagPanel'
import type { FreeBand } from '../../ui/EdgePin'
import { FarmHud, type HudSky } from '../../ui/FarmHud'
import { GiftFlow } from '../../ui/friends/GiftFlow'
import { Toast } from '../../ui/kit/Toast'
import { MapLoading, type MapSplash } from '../../ui/MapLoading'
import { createPaperPanelTexture } from '../../ui/paperPanelTexture'
import { showPlaceSign } from '../../ui/PlaceSign'
import { SceneVoice } from '../../voice/SceneVoice'
import { bridgeRise, type GroundRise } from '../../world/bridgeDeck'
import { FarmerGhost } from '../../world/FarmerGhost'
import { GroundLayer } from '../../world/GroundLayer'
import type { GroundShadows } from '../../world/GroundShadows'
import { OcclusionCutout } from '../../world/OcclusionCutout'
import { OcclusionFade } from '../../world/OcclusionFade'
import { createPieceLayer, type PieceArtFrame } from '../../world/PieceLayer'
import { pieceCoversPoint } from '../../world/pieceOpacity'
import { SkyWatch, type DrawnSky } from '../../world/SkyWatch'
import { doorOfTarget, fadeToMap, sceneOfMap, type TravelSceneData } from '../../world/travel'
import type { WaterRing } from '../../world/water/waterRings'
import { litGroundOfMap, worldBoundsOf } from '../../world/worldBounds'
import { WorldLighting } from '../../world/WorldLighting'
import { WorldWalker } from '../../world/WorldWalker'
import type { LaidMap } from './layTiledMap'
import { MapPins } from './MapPins'
import type { MapAir } from './OpenAir'
import { leaveSeat, takeSeat, type Seat } from './takeSeat'

export type Over = readonly Phaser.GameObjects.GameObject[]

/** Data a map's scene starts with. */
export type MapSceneData = Partial<Pick<TravelSceneData, 'byCart'>> & { arrived?: boolean; splash?: MapSplash }

/** What tells a map its sky, drawn over it and shown on the clock. */
export type MapSky = DrawnSky & HudSky

/**
 * Something of a map's own on the screen: a tap on it is not one on the ground. A sheet also closes on a tap beside it;
 * one with no `close` (somebody talking) takes every tap until it is done.
 */
export interface MapUi {
  owns(object: Phaser.GameObjects.GameObject): boolean
  readonly isOpen?: boolean
  close?(): void
}

/** What a map's own things add to its queue of chores. */
export type MapChores = Pick<SceneChoresParts, 'clearing' | 'ground' | 'flames' | 'overhead' | 'getUp'> & {
  things?: SceneChoresParts['things']
}

/** What the player did that calls off what was still on its way to show. */
export type Interruption = 'tap' | 'pan' | 'key' | 'walk'

/** The name on the wooden sign that drops as one arrives. */
export interface PlaceName {
  style: PlaceStyle
  name: string
}

/**
 * The base of every map (Lucas 2026-12-30: "isso é base do game"): a new map extends this and never `Phaser.Scene`
 * (`everyMap.test.ts`), so it comes with everything the game does anywhere: the seat and the loading hen, the HUD, the
 * Bolsa, meals, rod and bait, gifts, friends and voice, the queue of chores, reactions, horses where one may come,
 * fishing where there is water to fish, pins, names, light, weather, steps, and one order for what a tap means and for
 * what moves in a frame.
 *
 * A map says only what is its own: which room and ground (`join`, `lay`), its name, what stands on it (`furnish`), what
 * its things do (`act`) and what they show each frame (`works`, `frame`). What must be the same everywhere goes in here,
 * never in one map.
 */
export abstract class MapScene extends Phaser.Scene {
  protected room: Room | undefined
  protected map!: GameMap
  protected ground!: Ground
  protected groundLayer!: GroundLayer
  protected pieceImages: Phaser.GameObjects.Image[] = []
  /** Plays the player's doc by prediction, where the map has one; elsewhere the room answers each ask with the doc. */
  protected session: FarmSession | undefined
  protected store!: PlayerStore
  protected player!: Player
  protected walker!: WorldWalker
  protected reporter!: PositionReporter
  protected remote!: RemoteFarmers
  protected interactions!: Interactions
  protected bubbles!: ActionBubbles
  protected queue!: SceneChores
  protected hud!: FarmHud
  protected bag!: BagPanel
  protected gifts!: GiftFlow
  protected toast!: Toast
  protected audio!: GameAudio
  protected voice!: SceneVoice
  protected pins!: MapPins
  protected meals!: MealTime
  protected feel!: MapFeedback
  protected effects!: WorkEffects
  protected lighting!: WorldLighting
  protected shadows!: GroundShadows
  protected occlusion!: OcclusionFade
  protected sky: MapSky | undefined
  protected air: MapAir | undefined
  protected horses: SceneHorses | undefined
  protected fishing: MapFishing | undefined
  protected pan!: CameraPan
  protected overlay!: DebugOverlay
  protected connection: ConnectionWatch | undefined
  /** The map is on show: the loading hen left and the sign dropped. */
  protected hasArrived = false
  /** The room let the player through a door: its closing is then expected. */
  protected leaving = false
  private loading!: MapLoading
  private isBuilt = false
  private gear: GearSwitch | undefined
  private reactions!: SceneReactions
  private farmerGhost!: FarmerGhost
  private steps!: FarmerSteps
  /** Everybody's feet, in world px. */
  private readonly feet: Vec2[] = []

  constructor(protected readonly mapId: MapId) {
    super(sceneOfMap(mapId))
  }

  // --- What a map says of its own ---------------------------------------------------------------------------------------

  /** Asks the server for a seat in the map's room. */
  protected abstract join(): Promise<JoinedRoom>
  /** The map's ground and things. */
  protected abstract lay(seat: Seat): LaidMap
  /** The name on the sign as one arrives; none where the map says it by itself. */
  protected abstract placeName(): PlaceName | undefined
  /** The music and the sounds of the place at a minute of the Brasília day. */
  protected abstract playPlace(minute: number, deltaMs: number): void
  /** What the other players are mostly seen doing here. */
  protected cyclesOf(_view: FarmerView): readonly CharacterCycle[] {
    return []
  }

  /** Phaser plays the same scene again on the next trip: what the map keeps of the last one goes. */
  protected reset(_data: MapSceneData): void {}
  /** The hen is on: what this map has to say while it loads. */
  protected waitsWith(_loading: MapLoading): void {}
  /** The room has just opened: messages that come at once are heard from here. */
  protected listen(_room: Room): void {}
  /** The sky over the map; none underground. */
  protected watchSky(room: Room): MapSky | undefined {
    return new SkyWatch(room, DEBUG_SKY)
  }
  /** Another map this seat leads to after all. */
  protected belongsElsewhere(_seat: Seat): MapId | undefined {
    return undefined
  }
  /** A lost seat takes the player in again by the map's entrance, whatever they were at. */
  protected readonly comesInAgain: boolean = false
  /** The scene starts again with this once the seat is gone for good. */
  protected comeInAgainWith(): MapSceneData {
    return { splash: true }
  }
  protected openSession(_seat: Seat): FarmSession | undefined {
    return undefined
  }
  /** The atlas frame a piece is drawn with, where the map draws some in its own way. */
  protected artFrame(): PieceArtFrame | undefined {
    return undefined
  }
  /** The map's pieces stand and nobody walks among them yet. */
  protected dress(_seat: Seat): void {}
  protected makeLighting(): WorldLighting {
    return new WorldLighting(this, litGroundOfMap(this.map, this.ground), DEBUG_HOUR)
  }
  /** The pieces whose lamps and windows burn where they stand. */
  protected litPieces(): readonly Phaser.GameObjects.Image[] {
    return this.pieceImages
  }
  /** The weather, the water and the small life of the place; none in a room or underground. */
  protected makeAir(): MapAir | undefined {
    return undefined
  }
  /** The pieces that open a window round the farmer behind them. */
  protected coveringPieces(): readonly Phaser.GameObjects.Image[] {
    return this.pieceImages
  }
  protected othersParts(): Partial<RemoteFarmersParts> {
    return {}
  }
  /** How high the ground is drawn (a bridge's deck). */
  protected groundRise(): GroundRise {
    return bridgeRise(this.map)
  }
  /** The sounds of the map's own things, besides `MAP_SOUNDS`. */
  protected ownSounds(): readonly string[] {
    return []
  }
  protected bagUses(): BagUses {
    return {}
  }
  /** The tabs the Bolsa opens on. */
  protected bagViews(uses: BagUses): readonly BagView[] {
    return [createBagView(this.store.doc, uses)]
  }
  /** What answers a tap: the map's things and doors. */
  protected makeInteractions(): Interactions {
    return new Interactions(this.map, this.pieceImages)
  }
  /** What else answers a touch here: the farm's harvests, its can, its gate. */
  protected feedbackExtras(): MapFeedbackExtras {
    return {}
  }
  /** Whether one fishes here. */
  protected get hasFishing(): boolean {
    return !!this.session && hasWater(this.map)
  }
  protected fishingParts(): Partial<MapFishingParts> {
    return {}
  }
  /** The ground a horse may tread, kept as it is when the map opens. */
  protected horseGround(): () => HorseGround {
    return () => ({ grid: this.map.collision })
  }
  protected horseParts(): Partial<SceneHorsesParts> {
    return {}
  }
  /** Everything of the base stands: the map's own things, sheets and pins. */
  protected furnish(_seat: Seat): void {}
  /** His queue stands: what gives him work. */
  protected setToWork(): void {}
  /** What there is to clear and to work here. */
  protected chores(): MapChores {
    return {}
  }
  /** The map's own sheets and buttons, in the order a tap beside closes them. */
  protected ownUi(): readonly MapUi[] {
    return []
  }
  /** Others see the map once it is on show and these are dressed. */
  protected waitsFor(_loading: MapLoading): Promise<unknown> | undefined {
    return undefined
  }
  /** The map is on show. */
  protected arrived(_seat: Seat): void {}
  /** The room sent the doc again: a gift, a reconnect. */
  protected docArrived(_message: DocMessage): void {}
  /** The room sent him back where the server has him. */
  protected putBack(at: Vec2): void {
    this.walker.putBack(at)
  }
  /** The thief disc: away from every farm it is news from home. */
  protected showThefts(): void {
    this.hud.updateTheftNews(this.store.now())
  }
  /** Now and then, with the HUD's energy. */
  protected refreshed(): void {}
  protected debugParts(): Partial<WorldDebugSource> {
    return {}
  }

  /** A show of the map's own has the farmer or the screen: taps wait, he stands, no sheet opens. */
  protected get isShowing(): boolean {
    return false
  }
  /** A show moves the farmer: the room is told where he is once it is over. */
  protected get isCarried(): boolean {
    return false
  }
  /** A thing of the map's has him on it (the mine's cart): even his picture is its own. */
  protected get isAboard(): boolean {
    return false
  }
  /** The map goes on, with nothing to play, while the connection is down; else it stands still. */
  protected readonly goesOnWhileAway: boolean = false
  /** He lies in bed: no walk moves him. */
  protected get isResting(): boolean {
    return false
  }
  /** He is in a building of the map. */
  protected get isInside(): boolean {
    return false
  }
  /** A dish is eaten without the show: it would come over something of the map's own. */
  protected get eatsUnseen(): boolean {
    return false
  }
  /** Neither the menu nor the Bolsa opens now. */
  protected get blocksPanels(): boolean {
    return this.held || !!this.fishing?.ownsTap
  }
  /** Something of the map's own is in his hand: a drag marks the ground and never pans, and no key opens bubbles. */
  protected get isHandFull(): boolean {
    return false
  }
  /** Where what he holds shows on the screen begins. */
  protected get handTop(): number | undefined {
    return this.fishing?.chipTop
  }

  /** The pins on the screen's edge are away. */
  protected get hidesPins(): boolean {
    return this.held
  }

  /** Once a frame, before he walks: the work he is at. `isStill`: he does nothing now, and what he was at waits. */
  protected works(_deltaMs: number, _isStill: boolean): void {}
  /** Once a frame, after everybody was drawn: what else moves on the map. */
  protected frame(_deltaMs: number): void {}
  /** Who else stands on the ground: the map's own people. */
  protected ownFeet(_feet: Vec2[]): void {}
  /** Once a frame, with everybody's feet (world px): what they open, wake or tread on. */
  protected underfoot(_deltaMs: number, _feet: readonly Vec2[]): void {}
  /** Draws the other players where they are now. */
  protected drawOthers(): void {
    this.remote.update()
  }
  /** Once a frame, after the light: what stirs the water. */
  protected stirWater(): readonly WaterRing[] | undefined {
    return undefined
  }

  /** The player's hand or a key asks for something else: what was still on its way to show is off. */
  protected interrupted(_by: Interruption): void {}
  /** He gets up from where he sits, before he goes anywhere or eats. */
  protected standUp(): void {}
  /** A drag that starts there moves the view. */
  protected mayPan(over: Over): boolean {
    return !this.held && !this.isHandFull && !this.startsOnUi(over)
  }
  /** Two fingers or the wheel there bring the view nearer or further. */
  protected mayZoom(over: Over): boolean {
    return !this.held && !this.fishing?.ownsTap && !this.isSheetOpen && !this.startsOnUi(over)
  }
  /** The wheel turns something of the map's own instead of the view. */
  protected wheelTurns(_dy: number): boolean {
    return false
  }
  /** Each finger as it goes down, moves and lifts, beside the taps: for what is painted or drawn by dragging. */
  protected fingerDown(_pointer: Phaser.Input.Pointer, _over: Over): void {}
  protected fingerMoved(_pointer: Phaser.Input.Pointer): void {}
  protected fingerUp(_pointer: Phaser.Input.Pointer): void {}
  /** A tap on something of the map's own in the world, whatever lies over it; true when it took it. */
  protected tapShow(_over: Over): boolean {
    return false
  }
  /** A tap beside open bubbles only closes them; a map that hears a second tap on the same spot says false. */
  protected readonly closesBubblesFirst: boolean = true
  /** A tap there belongs to what he holds, or to something of the map's, and never to a number of the queue's. */
  protected hidesNumbers(_tile: Vec2, _over: Over): boolean {
    return false
  }
  /** A number of the queue's was tapped: what he holds goes away. */
  protected emptyHand(): void {
    if (this.fishing?.isRodHeld) this.fishing.putRodAway()
  }
  /** A tap on the ground with nothing open, before anything else hears it; true when it was the map's own. */
  protected tapFirst(_tile: Vec2, _world: Vec2, _over: Over): boolean {
    return false
  }
  /** The same once it is no number of the queue's. */
  protected tapThing(_tile: Vec2, _world: Vec2, _over: Over): boolean {
    return false
  }
  /** Ground past the map's edge, where a tap means nothing. */
  protected isOffMap(_tile: Vec2): boolean {
    return false
  }
  /** Whether something to walk on lies over the water there (stones, planks). */
  protected isFooting(_tile: Vec2, _world: Vec2): boolean {
    return false
  }
  /** What a tap offers there. */
  protected targetAt(tile: Vec2, _world: Vec2, over: Over): Interactable | undefined {
    return this.interactions.at(tile, over)
  }
  /** What the keyboard picks out beside the farmer. */
  protected nearest(): Interactable | undefined {
    return this.interactions.nearest(this.player.position)
  }
  /** What a thing's bubbles offer now, picked out at a ground point; undefined for nothing. */
  protected offer(target: Interactable, _at: Vec2): Interactable | undefined {
    return target
  }
  protected extrasOf(_target: Interactable): ActionExtras {
    return {}
  }
  protected openBubbles(target: Interactable, _at: Vec2): void {
    this.bubbles.show(target, {}, this.extrasOf(target))
  }
  /** A tap beside the open bubbles. */
  protected dismissBubbles(): void {
    this.bubbles.close()
  }
  /** A finger went down on a bubble that paints as it drags. */
  protected pressed(_choice: ChosenAction): void {}
  /** A choice that is the map's own, with a sound of its own. True when it was one. */
  protected chooseOwn(_choice: ChosenAction): boolean {
    return false
  }
  /** A greyed or locked bubble was tapped. */
  protected refuse(_choice: ChosenAction): void {}
  /** A choice that is no order to the farmer: what he was told goes on. True when it was one. */
  protected chooseFirst(_choice: ChosenAction): boolean {
    return false
  }
  /** What a chosen bubble of the map's own does, once what he was told before is off. True when it was one. */
  protected act(_choice: ChosenAction): boolean {
    return false
  }
  /** Walks to where one goes through a door. */
  protected walkToDoor(door: MapDoor, then: () => void): void {
    const { x, y } = doorCentre(door)
    this.walker.walkTo(x, y, then)
  }
  /** A door that turns him away as he gets there, with no need to ask the room. True when it did. */
  protected turnsAway(_door: MapDoor): boolean {
    return false
  }
  /** The door leads into somebody else's farm, where no horse goes. */
  protected isVisit(_door: MapDoor): boolean {
    return false
  }
  /** What the room said at a door; by itself it opens the map behind it, or sounds the soft no. */
  protected doorAnswered(_door: MapDoor, reply: TravelReply | null): void {
    if (reply?.mapId) this.leaveFor(reply.mapId)
    else this.audio.play(SOUND.denied)
  }

  // --- Coming in ----------------------------------------------------------------------------------------------------------

  create(data: MapSceneData = {}): void {
    this.input.enabled = true
    this.connection = undefined
    this.isBuilt = false
    this.hasArrived = false
    this.leaving = false
    this.session = undefined
    this.gear = undefined
    this.sky = undefined
    this.air = undefined
    this.horses = undefined
    this.fishing = undefined
    this.reset(data)
    this.loading = new MapLoading(this, data.splash)
    this.waitsWith(this.loading)
    void this.connect()
  }

  /** Takes a seat in the room, then lays the map behind the loading hen. */
  private async connect(): Promise<void> {
    const { loading } = this
    const isCurrent = () => loading === this.loading && this.scene.isActive()
    const seat = await takeSeat({
      scene: this,
      loading,
      join: () => this.join(),
      listen: (room) => {
        this.sky = this.watchSky(room)
        this.listen(room)
      },
      isCurrent,
      retry: () => void this.connect(),
    })
    if (!seat) return
    const elsewhere = this.belongsElsewhere(seat)
    if (elsewhere) {
      leaveSeat(seat)
      this.scene.start(sceneOfMap(elsewhere), { splash: loading.splash })
      return
    }
    loading.reached('doc')
    const { room, sync } = seat
    this.room = room
    sync.seed(seat.doc.serverTime)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      leaveSeat(seat)
      this.room = undefined
      this.isBuilt = false
    })
    this.build(seat)
    this.connection = watchMapRoom(this, room, this.toast, {
      leaving: () => this.isGoing || room !== this.room,
      comesInAgain: this.comesInAgain,
      startWith: () => this.comeInAgainWith(),
    })
    loading.built(this.connection)
    await Promise.all([this.player.waitForLook(loading), this.waitsFor(loading)])
    if (!isCurrent()) return
    loading.finish(
      () => {
        this.hasArrived = true
        const place = this.placeName()
        if (place) showPlaceSign(this, place.style, place.name)
        this.hud.arrived()
        this.arrived(seat)
      },
      () => this.audio.play(SOUND.mapReady),
    )
  }

  private build(seat: Seat): void {
    this.standTheMap(seat)
    this.standTheFarmers(seat)
    this.hangTheScreen(seat.room)
    this.putTheFarmerToPlay(seat.room)
    this.hearTheHand()
    this.overlay = new DebugOverlay(this, this.map)
    this.furnish(seat)
    this.queue = new SceneChores(this, {
      things: this.interactions,
      ...this.chores(),
      bubbles: this.bubbles,
      walker: this.walker,
      player: this.player,
      store: this.store,
      audio: this.audio,
      feedback: this.feel.feedback,
      others: this.remote,
      ...(this.horses && { horses: this.horses }),
    })
    this.setToWork()
    this.exposeDebug()
    this.isBuilt = true
  }

  /** The ground, what stands on it, its light and its air. */
  private standTheMap(seat: Seat): void {
    this.reporter = new PositionReporter(seat.room)
    const { key, map, ground, threshold, sideDoor } = this.lay(seat)
    this.map = map
    this.ground = ground
    this.session = this.openSession(seat)
    this.store = this.session?.store ?? new PlayerStore(seat.doc.doc, seat.clock)
    this.audio = new GameAudio(this)
    this.audio.load([...MAP_SOUNDS, ...this.ownSounds()])
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.audio.stopAll())
    this.groundLayer = new GroundLayer(this, key, ground, GROUND_TILESET_TEXTURE_KEY, threshold, sideDoor)
    const { images, shadows } = createPieceLayer(this, map, worldBoundsOf(map), this.artFrame())
    this.pieceImages = images
    this.shadows = shadows
    this.effects = new WorkEffects(this)
    this.dress(seat)
    this.lighting = this.makeLighting()
    this.lighting.addPieceLights(this.litPieces())
    this.air = this.makeAir()
  }

  /** The player's farmer and everybody else's. */
  private standTheFarmers({ room, x, y, look }: Seat): void {
    const { store } = this
    const tiers = () => store.doc.tools.tiers
    this.player = new Player(this, vec2(x, y), this.map.collision, look, tiers())
    store.watch(
      (doc) => heldToolsKey(doc.tools.tiers),
      () => this.player.wearTools(tiers()),
    )
    this.lighting.carry(this.player.sprite)
    this.occlusion = new OcclusionFade(this.coveringPieces(), pieceCoversPoint, new OcclusionCutout(this))
    this.farmerGhost = new FarmerGhost(this, this.player.sprite)
    this.remote = new RemoteFarmers(this, room, {
      audio: () => this.audio,
      ear: () => this.player.position,
      cyclesOf: (view) => this.cyclesOf(view),
      gestureOf: (id) => this.fishing?.gestureOf(id),
      ...this.othersParts(),
    })
    this.remote.keepNamesOff(this.player)
    this.player.groundRise = this.remote.groundRise = this.groundRise()
    onRoomMessage<CorrectMessage>(room, FARM_MSG.correct, (at) => {
      this.reporter.corrected(at)
      this.putBack(at)
    })
    this.steps = new FarmerSteps({
      player: this.player,
      ground: this.ground,
      audio: this.audio,
      effects: this.effects,
      puddleAt: (u, v) => this.air?.puddleAt(u, v) ?? false,
      isDusty: () => !this.lighting.indoors,
    })
  }

  /** What hangs over the map: bubbles, the HUD, the Bolsa, notices and the voice chat. */
  private hangTheScreen(room: Room): void {
    const { store, audio } = this
    const play = (id: string, semitones?: number, gain?: number) => audio.play(id, semitones, gain)
    const isTaken = () => this.blocksPanels
    this.interactions = this.makeInteractions()
    this.bubbles = new ActionBubbles(this, {
      onChoose: (choice) => this.choose(choice),
      onPress: (choice) => this.pressed(choice),
      onRefuse: (choice) => this.refuse(choice),
      topInset: () => this.hud.bottom,
    })
    if (!this.textures.exists(PAPER_PANEL_KEY)) createPaperPanelTexture(this, PAPER_PANEL_KEY)
    this.gifts = new GiftFlow({
      scene: this,
      bag: () => this.bag,
      doc: () => store.doc,
      now: () => store.now(),
      hud: () => this.hud,
      toast: () => this.toast,
      play,
    })
    this.hud = new FarmHud(this, store, {
      room,
      causos: {
        player: this.player,
        blocked: () => this.held || this.bag.isOpen || this.isOwnSheetOpen,
        indoors: () => this.isInside,
      },
      panelsBlocked: isTaken,
      playerName: () => ownFarmerName(this.room),
      play,
      onMenuOpen: () => {
        this.bag.close()
        this.bubbles.close()
      },
      gift: (name) => this.gifts.start(name),
    })
    this.showThefts()
    const views = this.bagViews({ ...this.usesEverywhere(), ...this.bagUses() })
    this.bag = new BagPanel(this, views, play, store, isTaken)
    this.toast = new Toast(this)
    this.voice = new SceneVoice(this, {
      playerId: store.doc.id,
      room,
      farmers: this.remote,
      hud: this.hud,
      bag: this.bag,
      toast: this.toast,
      audio,
    })
    listenForFriends(this, room, (text, icon) => this.hud.notify(this.toast, text, icon), play)
    if (!this.session) this.hearTheDoc(room)
    this.time.addEvent({
      delay: FARM_REFRESH_MS,
      loop: true,
      callback: () => {
        this.hud.updateEnergy(store.now())
        this.showThefts()
        this.meals.refresh()
        this.refreshed()
      },
    })
  }

  /** Without a session the room answers with the doc: rod and bait, a gift (#195), a reconnect. */
  private hearTheDoc(room: Room): void {
    this.gear = new GearSwitch(room, this.gearParts)
    onRoomMessage<DocMessage>(room, FARM_MSG.doc, (message) => {
      Object.assign(this.store.doc, message.doc)
      this.store.changed()
      this.docArrived(message)
    })
  }

  private get gearParts() {
    const { store, bag, toast, audio } = this
    return { store, bag, toast, audio }
  }

  /** What the things in the Bolsa do on every map. */
  private usesEverywhere(): BagUses {
    return {
      equip: (id) => this.equip(id),
      eat: (dish, quality) => this.meals.eat(dish, quality),
      now: () => this.store.now(),
      whistle: whistleOf(() => this.horses),
      onLockedSeed: (level, seedId) => this.toast.show(SHOP_TEXT.plantLocked(level), seedId),
    }
  }

  private equip(itemId: string): void {
    if (this.fishing) this.fishing.equip(itemId, this.gearParts)
    else if (this.session) equipAtWater(this.session, undefined, itemId, this.gearParts)
    else this.gear?.equip(itemId)
  }

  /** How the farmer walks, rides, fishes, eats and reacts, and the pins that find him. */
  private putTheFarmerToPlay(room: Room): void {
    const { store, player, audio, bag, hud, toast, interactions, remote: others } = this
    const keyboard = this.input.keyboard ? new KeyboardDirection(this.input.keyboard) : undefined
    const walker = new WorldWalker(this, player, this.map.collision, keyboard, () => {
      this.interrupted('walk')
      this.fishing?.cancel()
      this.dropWork()
    })
    walker.snapCamera()
    this.walker = walker
    this.pins = new MapPins({ scene: this, walker, audio, farmer: player.sprite, band: this.freeBand })
    if (canHorseEnter(this.mapId))
      this.horses = new SceneHorses(this, {
        room,
        store,
        player,
        others,
        walker,
        interactions,
        terrain: this.ground,
        ground: this.horseGround(),
        report: () => this.tellPosition(),
        audio,
        bag,
        map: this.map,
        area: this.mapId,
        dropWork: () => this.dropWork(),
        ...this.horseParts(),
      })
    this.reactions = new SceneReactions(this, {
      room,
      player,
      others,
      interactions,
      bubbles: this.bubbles,
      audio: () => audio,
    })
    this.feel = createMapFeedback(this, {
      map: this.map,
      player,
      store,
      hud,
      bag,
      toast,
      audio,
      targets: () => this.queue.targets,
      isFarmerCovered: () => this.isOwnSheetOpen,
      extras: this.feedbackExtras(),
    })
    if (this.session && this.hasFishing)
      this.fishing = new MapFishing({
        scene: this,
        room,
        map: this.map,
        session: this.session,
        player,
        others,
        walker,
        audio,
        toast,
        feedback: this.feel.feedback,
        space: this.feel.space,
        horses: () => this.horses,
        closeSheets: () => this.closeSheets(),
        dropWork: () => {
          this.standUp()
          this.dropWork()
        },
        buttonsTop: () => this.voice.top,
        ...this.fishingParts(),
      })
    this.meals = mapMeals({
      scene: this,
      map: this.map,
      swallow: this.session ? swallowInSession(this.session) : swallowInRoom(room, store),
      store,
      player,
      walker,
      audio,
      hud,
      bag,
      toast,
      ...(this.horses && { horses: this.horses }),
      isBusy: () =>
        this.held || this.eatsUnseen || this.isOwnSheetOpen || this.feel.levelUp.shownLevel !== null,
      standUp: () => this.standUp(),
      putWorkDown: () => this.works(0, true),
    })
  }

  // --- The hand -------------------------------------------------------------------------------------------------------------

  private hearTheHand(): void {
    this.pan = new CameraPan(
      this,
      (over) => this.mayPan(over),
      () => {
        this.interrupted('pan')
        this.walker.stopFollowing()
        this.bubbles.close()
      },
      this.walker,
      (over) => this.mayZoom(over),
      (dy) => this.wheelTurns(dy),
    )
    const onResize = (size: Phaser.Structs.Size) => this.cameras.main.setSize(size.width, size.height)
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, onResize))
    for (const name of ACTION_KEYS)
      this.input.keyboard
        ?.addKey(name)
        .on('down', () => (this.fishing?.ownsTap ? this.fishing.tap() : this.openNearest()))
    listenForFishingTaps({
      scene: this,
      fishing: () => this.fishing?.spot,
      blocked: () => this.held,
      startsOnUi: (over) => this.startsOnUi(over),
      onPointerDown: (pointer, over) => this.fingerDown(pointer, over),
      groundOf: (worldX, worldY, over) => this.groundOf(vec2(worldX, worldY), over),
      isFooting: (tile, worldX, worldY) => this.isFooting(tile, vec2(worldX, worldY)),
      onGroundTap: (tile, worldX, worldY, over) => this.tapGround(tile, vec2(worldX, worldY), over),
    })
    const { POINTER_MOVE, POINTER_UP } = Phaser.Input.Events
    this.input.on(POINTER_MOVE, (pointer: Phaser.Input.Pointer) => this.fingerMoved(pointer))
    this.input.on(POINTER_UP, (pointer: Phaser.Input.Pointer) => this.fingerUp(pointer))
  }

  protected startsOnUi(over: Over): boolean {
    const { bubbles, hud, bag, gifts, pins, fishing, feel } = this
    const all: readonly (Pick<MapUi, 'owns'> | undefined)[] = [
      bubbles,
      hud,
      bag,
      gifts,
      pins,
      fishing,
      feel.levelUp,
      ...this.ownUi(),
    ]
    return over.some((object) => all.some((ui) => ui?.owns(object)))
  }

  /** The ground point (tiles) a tap is for, or undefined when something else took it or it was a drag. */
  private groundOf(world: Vec2, over: Over): Vec2 | undefined {
    if (this.held || this.meals.isEating || this.pan.consumedGesture) return undefined
    if (this.tapShow(over) || this.startsOnUi(over)) return undefined
    this.interrupted('tap')
    if (this.closeTopSheet()) return undefined
    const tile = worldToTile(world.x, world.y, vec2())
    if (this.tapFirst(tile, world, over)) return undefined
    if (this.tapNumber(tile, world, over)) return undefined
    return this.isOffMap(tile) && !doorAt(this.map, tile) ? undefined : tile
  }

  /** A tap on the number of something that waits picks the thing out and opens its bubbles. */
  protected tapNumber(tile: Vec2, world: Vec2, over: Over): boolean {
    // A tap beside open bubbles only closes them, on a number too.
    if (this.bubbles.isOpen || this.hidesNumbers(tile, over)) return false
    const numbered = this.queue.taps.numberAt(world.x, world.y, over)
    if (!numbered) return false
    this.emptyHand()
    this.showBubbles(numbered)
    return true
  }

  /** A tap beside whatever is open only closes it; false when nothing is. */
  private closeTopSheet(): boolean {
    const sheet = this.ownUi().find((ui) => ui.isOpen)
    if (sheet && !sheet.close) return true
    if (this.bag.isOpen) this.bag.close()
    else if (sheet) sheet.close?.()
    else if (this.hud.isMenuOpen) this.hud.closeMenu()
    else if (this.bubbles.isOpen && this.closesBubblesFirst) this.dismissBubbles()
    else return false
    return true
  }

  /** A tap on the ground with no rod in hand opens bubbles where it landed, "walk" first. */
  private tapGround(tile: Vec2, world: Vec2, over: Over): void {
    if (this.tapThing(tile, world, over)) return
    const target = this.targetAt(tile, world, over)
    if (!target) return
    const farmer = this.interactions.ownFarmer?.(world.x, world.y)
    this.showBubbles(farmer ? { ...target, farmer } : target, tile)
  }

  private openNearest(): void {
    if (this.held || this.meals.isEating || this.fishing?.isRodHeld || this.isHandFull) return
    this.interrupted('key')
    const target = this.nearest()
    if (target) this.showBubbles(target)
  }

  /** Opens the bubbles of a thing picked out at a ground point (tiles). */
  protected showBubbles(tapped: Interactable, at: Vec2 = tapped.tile): void {
    if (this.held) return
    const { farmer } = tapped
    const target = this.queue.taps.offered(tapped) ?? this.offer(this.withoutScenery(tapped), at)
    if (!target || target.actions.length === 0) return
    this.openBubbles(farmer ? { ...target, farmer } : target, at)
    this.audio.play(SOUND.bubbles)
  }

  /** Where nothing is cleared, trees, rocks and weeds are scenery: one only walks up to them. */
  private withoutScenery(target: Interactable): Interactable {
    if (this.queue.clearsThings) return target
    return { ...target, actions: target.actions.filter((action) => !isWildAction(action)) }
  }

  private choose(choice: ChosenAction): void {
    const isReaction = this.reactions.choose(choice)
    if (!isReaction && this.chooseOwn(choice)) return
    this.audio.play(SOUND.tap)
    if (isReaction) return
    this.fishing?.cancel()
    if (this.held || this.chooseFirst(choice) || this.horses?.choose(choice) || this.queue.choose(choice)) return
    this.standUp()
    this.dropWork()
    if (this.act(choice)) return
    const { action, target, tile } = choice
    if (action === ACTION.walk) this.walker.walkTo(tile.x, tile.y)
    else if (action === ACTION.travel || action === ACTION.enter) this.goThrough(doorOfTarget(this.map, target))
    else if (action === ACTION.fish) this.fishing?.go(tile)
  }

  // --- Doors ----------------------------------------------------------------------------------------------------------------

  /** Walks to a door and asks the room to let him through; a horse that may not pass waits outside. */
  protected goThrough(door: MapDoor | undefined): void {
    const { room } = this
    if (!door || !room) return
    const goIn = () => {
      this.tellPosition()
      if (this.turnsAway(door)) return
      void requestTravelReply(room, door.name).then((reply) => {
        if (room === this.room && this.scene.isActive() && !this.isGoing) this.doorAnswered(door, reply)
      })
    }
    const walk = () => this.walkToDoor(door, goIn)
    if (this.horses) this.horses.passDoor(door, walk, this.isVisit(door))
    else walk()
  }

  /** Asks the room to let him go some way that is no door, from where he stands now. */
  protected askToLeave(ask: (room: Room) => Promise<MapId | null>, go: (mapId: MapId) => void): void {
    const { room } = this
    if (!room) return
    this.tellPosition()
    void ask(room).then((mapId) => {
      if (room !== this.room || !this.scene.isActive() || this.isGoing) return
      if (mapId) go(mapId)
      else this.audio.play(SOUND.denied)
    })
  }

  protected leaveFor(mapId: MapId): void {
    this.leaving = true
    fadeToMap(this, mapId)
  }

  // --- A frame ----------------------------------------------------------------------------------------------------------------

  override update(_time: number, deltaMs: number): void {
    if (!this.isBuilt) return
    if (this.isConnectionDown && !this.goesOnWhileAway) return this.whileAway()
    try {
      this.step(deltaMs)
    } catch (error) {
      reportClientError(error)
    }
  }

  /** Once a frame while the connection is down: the map stands still. */
  protected whileAway(): void {}

  /** One order on every map: his work, his queue, his walk, then everybody, then what lies over the world. */
  private step(deltaMs: number): void {
    const { player, walker, fishing, remote, lighting, store, air, held } = this
    const isStill = held || this.meals.isEating
    this.works(deltaMs, isStill)
    this.queue.update(isStill)
    fishing?.update(deltaMs, isStill || this.isSheetOpen)
    if (!this.isAboard) walker.update(deltaMs, isStill || this.isResting)
    this.pins.update(this.time.now, this.hidesPins)
    if (!this.isCarried && !this.isAboard && !this.horses?.movesFarmer)
      this.reporter.report(player.position, player.facing, player.isMoving)
    this.occlusion.update(deltaMs, player.sprite.x, player.sprite.y)
    this.farmerGhost.update(!this.isAboard && this.occlusion.hidingFarmer)
    this.drawOthers()
    this.horses?.update(deltaMs)
    this.frame(deltaMs)
    fishing?.updateOthers()
    this.voice.update(performance.now(), deltaMs)
    this.queue.pins.update()
    remote.updateNames()
    this.feet.length = 1
    this.feet[0] = player.sprite
    remote.appendFeet(this.feet)
    this.ownFeet(this.feet)
    this.underfoot(deltaMs, this.feet)
    air?.beforeLight(deltaMs, store.now(), lighting.hour.minute, this.feet)
    lighting.update(store.now())
    this.playPlace(lighting.hour.minute, deltaMs)
    air?.afterLight(deltaMs, store.now(), this.stirWater())
    if (this.sky) this.hud.updateClock(lighting.hour, this.sky)
    this.shadows.update(lighting.hour.minute, this.sky && lighting.hour)
    this.steps.update()
  }

  // --- What a map's own things ask of it ----------------------------------------------------------------------------------------

  /** Nothing can be played now: he goes through a door, the connection is down or a show of the map's own is on. */
  protected get held(): boolean {
    return this.leaving || this.isConnectionDown || this.isShowing
  }

  /** On the way out for good: the room may close. */
  protected get isGoing(): boolean {
    return this.leaving
  }

  protected get isConnectionDown(): boolean {
    return this.connection?.blocksPlay ?? false
  }

  protected get isOwnSheetOpen(): boolean {
    return this.ownUi().some((ui) => ui.isOpen)
  }

  protected get isSheetOpen(): boolean {
    return this.bag.isOpen || this.hud.isMenuOpen || this.isOwnSheetOpen
  }

  protected closeSheets(): void {
    this.bag.close()
    this.hud.closeMenu()
    this.bubbles.close()
    for (const ui of this.ownUi()) if (ui.isOpen) ui.close?.()
  }

  /** What he was told to do is off. */
  protected dropWork(): void {
    // The walker and the horses may ask while the map is still being built.
    if (this.isBuilt) this.queue.chores.clear()
  }

  /** What is asked next is judged where the farmer stands now. */
  protected tellPosition(): void {
    this.reporter.tell(this.player.position, this.player.facing)
  }

  /** What floats over the world keeps between the HUD and the buttons. */
  protected readonly freeBand: FreeBand = () => ({
    top: this.hud.bottom,
    bottom: Math.min(this.voice.top, this.handTop ?? Infinity),
  })

  /** The same band while nothing is open and nothing is going on, for a guest that comes only then. */
  protected calmBand(): ReturnType<FreeBand> | undefined {
    const isCalm =
      this.hasArrived &&
      !this.held &&
      this.scene.isActive() &&
      this.input.enabled &&
      !this.isSheetOpen &&
      !this.gifts.giftPaper.isOpen &&
      !this.bubbles.isOpen
    return isCalm ? this.freeBand() : undefined
  }

  /** The middle of a door on the ground, in world px. */
  protected footOf(door: MapDoor): Vec2 {
    const centre = doorCentre(door)
    return tileToWorld(centre.x, centre.y, vec2())
  }

  private exposeDebug(): void {
    const { fishing } = this
    exposeWorldDebugApi(this.game, this, {
      bagPanel: this.bag,
      player: this.player,
      bubbles: this.bubbles,
      walkTo: (u, v) => this.walker.walkTo(u, v),
      queue: () => this.queue,
      otherPlayers: () => this.remote.names,
      lighting: () => this.lighting.state(),
      ...(this.air?.state && { weather: () => this.air!.state!() }),
      stickers: () => this.reactions.stickers.tags,
      bagCell: (index) => this.bag.cellCentre(index),
      bagTab: (index) => this.bag.tabCentre(index),
      trailDoors: () =>
        this.map.doors.map((door) => {
          const centre = doorCentre(door)
          return { name: door.name, u: centre.x, v: centre.y }
        }),
      ...(fishing && { riverFishing: () => fishing.state() }),
      ...this.debugParts(),
    })
  }
}
