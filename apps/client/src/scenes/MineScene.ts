import {
  awaitsEcho,
  DEED,
  doorAt,
  doorCentre,
  FARM_MSG,
  GroundTileset,
  isMineRockBroken,
  loadTiledMap,
  MAP_ID,
  mineMapFileOfFloor,
  MINE_ENTRANCE_FLOOR,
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
  type MineRock,
  type MinePassageView,
  type MineRingRequest,
  type MineRockView,
  type TiledMap,
  MINE_CART_PIECE,
  MINE_MSG,
  PASSAGE_ROCK,
  withoutWayOut,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import { GameAudio } from '../audio/GameAudio'
import { MINE_UI_SOUNDS } from '../audio/sceneSounds'
import { SceneChores } from '../chores/SceneChores'
import { torchFlames } from '../chores/torchFlames'
import { GROUND_TILESET_INFO_KEY, GROUND_TILESET_TEXTURE_KEY, closedMineMapKey, mineMapKey } from '../constants/assets'
import { mineMusicAt, SOUND } from '../constants/audio'
import { FARM_REFRESH_MS } from '../constants/farm'
import { ACTION_KEYS } from '../constants/input'
import { ACTION, ACTION_ICONS, MINE_CART_TARGET, MINE_ROCK_TARGET, BUBBLE_LOCKED } from '../constants/interaction'
import { MINE_LIGHT_MINUTE, PASSAGE_BAR, mineFloorName, mineLightOfFloor } from '../constants/mine'
import { watchMapRoom, type ConnectionWatch } from '../net/watchMapRoom'
import { RECONNECT_AFTER_MS } from '../constants/net'
import { SCENE_KEY } from '../constants/scenes'
import { PAPER_PANEL_KEY } from '../constants/ui'
import { FOREST_PIN } from '../constants/village'
import { DebugOverlay } from '../debug/DebugOverlay'
import { reportClientError } from '../debug/errorReporter'
import { exposeWorldDebugApi } from '../debug/worldDebugApi'
import { Player } from '../entities/Player'
import { SHOP_TEXT } from '../constants/shop'
import { createBagView } from '../farm/bagViews'
import { SceneReactions } from '../reactions/SceneReactions'
import { mapMeals } from '../farm/mapMeals'
import type { MealTime } from '../farm/MealTime'
import { swallowInRoom } from '../farm/swallow'
import { GearSwitch } from '../fishing/GearSwitch'
import { FarmFeel } from '../farm/FarmFeel'
import { ScreenSpace } from '../farm/ScreenSpace'
import { WorkEffects } from '../farm/WorkEffects'
import { MineBats } from '../mine/MineBats'
import { CartPin } from '../mine/CartPin'
import { MineCart } from '../mine/MineCart'
import { MineCrystals } from '../mine/MineCrystals'
import { MineMining } from '../mine/MineMining'
import { MinePassage } from '../mine/MinePassage'
import { MineRocks } from '../mine/MineRocks'
import { CameraPan } from '../input/CameraPan'
import { KeyboardDirection } from '../input/KeyboardDirection'
import { listenForTaps } from '../input/TapToWalk'
import { ActionBubbles, type ActionExtras } from '../interaction/ActionBubbles'
import type { BubbleOption, ChosenAction, Interactable } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { ClockSync } from '../net/ClockSync'
import { devMineRequest } from '../net/devFarmRequest'
import { listenForFriends } from '../net/FriendNotices'
import { joinMineRoom } from '../net/joinRoom'
import { onRoomMessage } from '../net/onRoomMessage'
import { reloadIfJoinRequiresEntry } from '../net/outdatedClient'
import { ownFarmer } from '../net/ownFarmer'
import { ownFarmerName } from '../net/ownFarmerName'
import { parseLook } from '../net/parseLook'
import { PositionReporter } from '../net/PositionReporter'
import { mineCyclesOf, RemoteFarmers } from '../net/RemoteFarmers'
import { requestCartRide, requestDescend, requestTravel } from '../net/requestTravel'
import { waitForDoc } from '../net/roomLoad'
import { sendIfOpen } from '../net/sendIfOpen'
import { GameClock } from '../state/GameClock'
import { GameFeedback } from '../state/GameFeedback'
import { PlayerStore } from '../state/PlayerStore'
import { BagFullNote } from '../ui/BagFullNote'
import { PaperNote } from '../ui/kit/PaperNote'
import { BagPanel } from '../ui/BagPanel'
import { FarmHud } from '../ui/FarmHud'
import type { PlacePin } from '../trail/PlacePin'
import type { FreeBand } from '../ui/EdgePin'
import { FarmerPin } from '../ui/FarmerPin'
import { GiftFlow } from '../ui/friends/GiftFlow'
import { FloatingLabels } from '../ui/kit/FloatingLabels'
import { FlyingIcons } from '../ui/kit/FlyingIcons'
import { Toast } from '../ui/kit/Toast'
import { LevelUpCelebration } from '../ui/levelUp/LevelUpCelebration'
import { StarReveal } from '../ui/StarReveal'
import { MapLoading, type MapSplash } from '../ui/MapLoading'
import { showPlaceSign } from '../ui/PlaceSign'
import { createPaperPanelTexture } from '../ui/paperPanelTexture'
import { FarmerGhost } from '../world/FarmerGhost'
import { GroundLayer } from '../world/GroundLayer'
import type { GroundShadows } from '../world/GroundShadows'
import { OcclusionCutout } from '../world/OcclusionCutout'
import { OcclusionFade } from '../world/OcclusionFade'
import { createPieceLayer } from '../world/PieceLayer'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { doorOfTarget, fadeToMap, fadeToScene, sceneOfMap, type TravelSceneData } from '../world/travel'
import { litGroundOfMap, worldBoundsOf } from '../world/worldBounds'
import { WorldLighting } from '../world/WorldLighting'
import { WorldWalker } from '../world/WorldWalker'
import { SceneVoice } from '../voice/SceneVoice'
import { ForestPin } from '../village/ForestPin'

/** What the room said on joining: the player's own doc, where they stand, the floor and its rocks. */
interface Arrival {
  doc: DocMessage
  x: number
  y: number
  look: CharacterLook
  floor: number
  rocks: MineRock[]
}

/** The parts of the mine room's state the scene reads on joining. */
interface MineStateView {
  floor?: number
  rocks?: Map<string, MineRockView>
  /** The floor's passage rock (#183). */
  passage?: MinePassageView
}

/** The room's rocks as the shared rules read them. */
function rocksOfState(state: MineStateView): MineRock[] {
  return [...(state.rocks?.entries() ?? [])].map(([id, rock]) => ({
    id: Number(id),
    ore: rock.ore,
    size: rock.size,
    x: rock.x,
    y: rock.y,
  }))
}

/**
 * A floor of A Lavra (#180): the floor's band map on the dark stone, the bank under its front edges, the room's rocks
 * (gravel where this player broke one today), the ledge back to the forest, and a
 * fixed light per floor: no day and night underground, torches always lit (Lucas 2026-12-17). Online only: the mine
 * room decides where each player stands and every pickaxe blow (#181, `mine/MineMining`); the day's rocks come from
 * the room and change at 05:00 while the floor is on screen (`mine/MineRocks`).
 */
const WALK_BUBBLE: BubbleOption = { action: ACTION.walk, iconId: ACTION_ICONS.walk }
/** The way out leads to the forest, so its bubble wears the tree that points there from the village (Lucas 2026-12-27). */
const WAY_OUT_LOOK: ActionExtras = { [ACTION.travel]: { iconId: FOREST_PIN.icon } }

export class MineScene extends Phaser.Scene {
  private map!: GameMap
  private floor = 1
  private connection?: ConnectionWatch
  private room: Room | undefined
  private store!: PlayerStore
  private player!: Player
  private walker: WorldWalker | undefined
  private reporter!: PositionReporter
  private remote!: RemoteFarmers
  private voice!: SceneVoice
  private interactions!: Interactions
  private bubbles!: ActionBubbles
  private pan!: CameraPan
  private hud!: FarmHud
  private farmerPin!: FarmerPin
  /** The way out to the forest, on the first floor only (Lucas 2026-12-27). */
  /** Points at the way back from off the screen: the forest's tree on the first floor, the cart on every other. */
  private wayBackPin: PlacePin | undefined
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
  private shadows!: GroundShadows
  private audio!: GameAudio
  private rocks!: MineRocks
  private mining!: MineMining
  private passage!: MinePassage
  /** The wall's crystals, which ring when tapped (floors 16 to 30). */
  private crystals!: MineCrystals
  /** What the farmer was told to break, in order. */
  private queue: SceneChores | undefined
  /** The floor's cart (#184). */
  private cart!: MineCart
  private bats!: MineBats
  /** This floor opened from a cart ride: the cart rolls in once the map shows. */
  private byCart = false
  /** A cart ride is on screen: the farmer is in the cart, so nothing walks or reports where they stand. */
  private riding = false
  /** Came here by a stair or a cart: the doc's floor holds, never a dev `?mina=` floor again. */
  private arrived = false
  /** Set once the room let the player up the way out: its closing is then expected. */
  private leaving = false
  private loading!: MapLoading
  private readonly scratch = vec2()

  constructor() {
    super(SCENE_KEY.mine)
  }

  create(data?: Partial<TravelSceneData> & { splash?: MapSplash }): void {
    this.connection = undefined
    this.leaving = false
    this.riding = false
    this.byCart = data?.byCart === true
    this.arrived = data?.arrived === true
    this.walker = undefined
    this.meals = undefined
    this.queue = undefined
    this.loading = new MapLoading(this, data?.splash)
    void this.connect()
  }

  /** Joins a floor's room, then lays that floor's map behind the loading hen; without the server it tries again. */
  private async connect(): Promise<void> {
    const loading = this.loading
    let room: Room | undefined
    let sync: ClockSync | undefined
    let arrival: Arrival
    let clock: GameClock
    try {
      const joined = await joinMineRoom(this.arrived ? {} : devMineRequest(window.location.search))
      // The server says the player is not in the mine (e.g. they went up in another tab).
      if (joined.onMap) {
        this.scene.start(sceneOfMap(joined.onMap), { splash: loading.splash })
        return
      }
      loading.reached('joined')
      room = joined.room
      clock = new GameClock()
      sync = new ClockSync(room, clock)
      const [me, first] = await Promise.all([ownFarmer(room), waitForDoc(room)])
      const state = room.state as MineStateView
      const rocks = rocksOfState(state)
      arrival = { doc: first, x: me.x, y: me.y, look: parseLook(me.look), floor: state.floor || 1, rocks }
    } catch (error) {
      sync?.stop()
      void room?.leave()
      if (reloadIfJoinRequiresEntry(error, this, loading)) return
      console.error('[mine] could not join the mine room', error)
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
        showPlaceSign(this, 'mine', mineFloorName(this.floor))
        this.hud.arrived()
        if (this.riding)
          this.cart.rollIn(this.player, vec2(arrival.x, arrival.y), () => {
            this.occlusion.add(this.cart.image!)
            this.riding = false
          })
      },
      () => this.audio.play(SOUND.mapReady),
    )
  }

  /** The floor's map, read from its band's Tiled file (the day's rocks are MineRocks', not the map's). */
  private layFloor(arrival: Arrival): { key: string; ground: Ground } {
    this.floor = arrival.floor
    const key = this.mapKeyOfFloor()
    const tiled = this.cache.tilemap.get(key).data as TiledMap
    const map = loadTiledMap(tiled)
    const tileset = new GroundTileset(this.cache.json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData)
    const problems: string[] = []
    const ground = readGround(tiled, tileset, problems)
    if (problems.length > 0) throw new Error(`mine ground:\n- ${problems.join('\n- ')}`)
    this.map = map
    return { key, ground }
  }

  /** The Tiled map this floor is drawn from: its band's file, or that file without the way out (shared withoutWayOut). */
  private mapKeyOfFloor(): string {
    const file = mineMapFileOfFloor(this.floor)
    const bandKey = mineMapKey(file)
    if (this.floor === MINE_ENTRANCE_FLOOR) return bandKey
    const key = closedMineMapKey(file)
    if (!this.cache.tilemap.exists(key)) {
      const band = this.cache.tilemap.get(bandKey) as { format: number; data: TiledMap }
      this.cache.tilemap.add(key, { ...band, data: withoutWayOut(band.data) })
    }
    return key
  }

  private build(arrival: Arrival): void {
    const room = this.room!
    const { key, ground } = this.layFloor(arrival)
    const exit = this.map.doors.find((door) => door.targetMap === MAP_ID.morro)
    new GroundLayer(this, key, ground, GROUND_TILESET_TEXTURE_KEY, exit)
    const { images: pieceImages, shadows } = createPieceLayer(this, this.map, worldBoundsOf(this.map))
    this.shadows = shadows
    this.lighting = new WorldLighting(this, litGroundOfMap(this.map, ground), { minute: MINE_LIGHT_MINUTE }, [
      mineLightOfFloor(this.floor),
    ])
    this.lighting.addPieceLights(pieceImages)
    this.addDaylightDownTheWayIn()
    this.player = new Player(
      this,
      vec2(arrival.x, arrival.y),
      this.map.collision,
      arrival.look,
      this.store.doc.tools.tiers,
    )
    this.lighting.carry(this.player.sprite)
    this.cart = new MineCart(
      this,
      pieceImages,
      this.map.pieces.map((piece) => piece.position),
      this.floor,
      (id) => this.audio.play(id),
    )
    if (this.byCart && this.cart.image) {
      this.riding = true
    }
    this.occlusion = new OcclusionFade(pieceImages, pieceCoversPoint, new OcclusionCutout(this))
    if (this.riding) this.occlusion.remove(this.cart.image!)
    this.farmerGhost = new FarmerGhost(this, this.player.sprite)
    this.remote = new RemoteFarmers(this, room, {
      audio: () => this.audio,
      ear: () => this.player.position,
      cyclesOf: mineCyclesOf,
    })
    this.remote.keepNamesOff(this.player)
    this.reporter = new PositionReporter(room)
    onRoomMessage<CorrectMessage>(room, FARM_MSG.correct, (at) => {
      this.reporter.corrected(at)
      this.walker?.putBack(at)
    })
    this.interactions = new Interactions(this.map, pieceImages)
    // The map's own boulders and outcrops are the cave's walls: only the day's rocks break.
    for (const piece of this.map.pieces) if (wildSheetOf(piece.piece)) this.interactions.removePiece(piece.id)
    this.bubbles = new ActionBubbles(this, {
      onChoose: (choice) => this.onAction(choice),
      // A locked bubble (the cart with no floor to ride to) answers with the soft no.
      onRefuse: () => this.audio.play(SOUND.denied, undefined, BUBBLE_LOCKED.deniedVolume),
      topInset: () => this.hud.bottom,
    })
    this.audio = new GameAudio(this)
    this.audio.load(MINE_UI_SOUNDS)
    this.audio.playMusic(mineMusicAt(this.floor))
    this.bats = new MineBats(this, this.floor, (id) => this.audio.play(id))
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.audio.stopAll())
    this.crystals = new MineCrystals(this, this.map, pieceImages, {
      play: (id, semitones, gain) => this.audio.play(id, semitones, gain),
      rung: (pieceId) => sendIfOpen(room, MINE_MSG.ring, { pieceId } satisfies MineRingRequest),
    })
    if (awaitsEcho(this.store.doc.story.seen)) this.crystals.hint()
    this.remote.deeds.shows(DEED.ringCrystal, ({ pieceId }, { loudness }) => this.crystals.ring(pieceId, loudness))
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

      playerName: () => ownFarmerName(this.room),
      play: (id, semitones, gain) => this.audio.play(id, semitones, gain),
      onMenuOpen: () => {
        this.bag.close()
        this.bubbles.close()
      },
      gift: (name) => this.gifts.start(name),
    })
    this.hud.updateTheftNews(this.store.now())
    this.hud.hideClock()
    this.bag = new BagPanel(
      this,
      [
        createBagView(this.store.doc, {
          equip: (id) => this.gear.equip(id),
          eat: (dish, quality) => this.meals?.eat(dish, quality),
          now: () => this.store.now(),
          onLockedSeed: (level, seedId) => this.toast.show(SHOP_TEXT.plantLocked(level), seedId),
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
    const feedback = new GameFeedback()
    this.startMining(arrival, feedback)
    // A gift (#195), a reconnect or a lost blow: the room sends the doc again.
    onRoomMessage<DocMessage>(room, FARM_MSG.doc, (message) => {
      Object.assign(this.store.doc, message.doc)
      this.store.changed()
      this.mining.docArrived(message)
    })
    this.time.addEvent({
      delay: FARM_REFRESH_MS,
      loop: true,
      callback: () => {
        this.hud.updateEnergy(this.store.now())
        this.hud.updateTheftNews(this.store.now())
        this.meals?.refresh()
        // The 05:00 draw (and a reconnect) changes the room's rocks: the floor shows the new ones.
        this.rocks.set(rocksOfState(room.state as MineStateView))
        this.rocks.sync(this.store.doc, this.store.now())
      },
    })

    const keyboard = this.input.keyboard ? new KeyboardDirection(this.input.keyboard) : undefined
    const walker = new WorldWalker(this, this.player, this.map.collision, keyboard, () => this.queue?.chores.clear())
    // Frame the landing, not the far end of the rails where the cart waits during the fade.
    walker.snapCamera()
    if (this.riding) this.cart.waitUpTheRails(this.player)
    this.walker = walker
    this.queue = new SceneChores(this, {
      clearing: this.mining,
      interactions: this.interactions,
      bubbles: this.bubbles,
      walker,
      player: this.player,
      store: this.store,
      audio: this.audio,
      feedback,
      others: this.remote,
      flames: torchFlames(pieceImages),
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
      isBusy: () => this.leaving || this.riding || this.levelUp.shownLevel !== null,
      putWorkDown: () => this.mining.update(0, true),
    })
    this.farmerPin = new FarmerPin(this, this.player.sprite, this.pinBand, () => {
      this.audio.play(SOUND.tap)
      walker.recentre()
    })
    this.wayBackPin = exit ? this.pinTheWayOut(exit, walker) : this.pinTheCart(walker)
    this.pan = new CameraPan(
      this,
      (over) => !this.startsOnUi(over),
      () => {
        walker.stopFollowing()
        this.bubbles.close()
      },
      walker,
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
      bagButton: () => this.bag.buttonCentre(),
      bagCell: (index) => this.bag.cellCentre(index),
      bagTab: (index) => this.bag.tabCentre(index),
      queue: () => this.queue,
      mineRocks: () =>
        this.rocks
          .all()
          .filter((rock) => !isMineRockBroken(this.store.doc, this.floor, rock, this.store.now()))
          .map((rock) => ({ id: rock.id, ore: rock.ore, u: rock.x, v: rock.y })),
      minePassage: () => {
        const spot = this.passage?.rockSpot ?? this.passage?.stairSpot
        return spot ? { u: spot.position.x, v: spot.position.y, open: !this.passage.rockSpot } : null
      },
    })
  }

  /**
   * The day's rocks and the pickaxe (#181): rocks stand from the room's state and follow it (the 05:00 draw); the
   * blows' energy, ore and XP answer through the farm's feel (FarmFeel: "-2", the Bolsa, the Nível).
   */
  private startMining(arrival: Arrival, feedback: GameFeedback): void {
    const room = this.room!
    const space = new ScreenSpace(this, this.map, () => this.player.sprite)
    const targets = () => space.boxesToScreen(this.queue?.targets ?? [])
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
      targets,
    })
    this.rocks = new MineRocks(this, this.shadows, this.lighting, this.floor, {
      standing: (piece, image) => this.interactions.addPiece(piece, image, MINE_ROCK_TARGET),
      gone: (pieceId) => this.interactions.removePiece(pieceId),
    })
    this.rocks.set(arrival.rocks)
    const effects = new WorkEffects(this)
    onRoomMessage<MineRingRequest>(room, MINE_MSG.echo, ({ pieceId }) => this.crystals.answer(pieceId, effects))
    this.passage = new MinePassage({
      scene: this,
      shadows: this.shadows,
      lighting: this.lighting,
      effects,
      audio: this.audio,
      toast: this.toast,
      hooks: {
        standing: (piece, image, target) => this.interactions.addPiece(piece, image, target),
        gone: (pieceId) => this.interactions.removePiece(pieceId),
        opened: () => this.mining.passageOpened(),
      },
    })
    this.passage.update((room.state as MineStateView).passage)
    this.mining = new MineMining({
      rockBroken: (at) => this.bats.rockBroken(at),
      scene: this,
      room,
      store: this.store,
      floor: this.floor,
      rocks: this.rocks,
      passage: this.passage,
      deeds: this.remote.deeds,
      player: this.player,
      collision: this.map.collision,
      effects,
      audio: this.audio,
      feedback,
      labels,
      toast: this.toast,
      toScreen: (world) => space.toScreen(world),
      targets,
    })
    this.mining.docArrived(arrival.doc)
  }

  /** While the way out is off the screen, a tree on the edge points at it; a tap glides the view there. */
  private pinTheWayOut(exit: MapDoor, walker: WorldWalker): ForestPin {
    const centre = doorCentre(exit)
    const foot = tileToWorld(centre.x, centre.y, vec2())
    return new ForestPin(this, foot, this.farmerPin, this.pinBand, () => {
      this.audio.play(SOUND.tap)
      walker.lookAtRoadEnd(foot)
    })
  }

  /** While the cart is off the screen, it stands on the edge pointing at itself; a tap glides the view there. */
  private pinTheCart(walker: WorldWalker): CartPin | undefined {
    if (!this.cart.foot) return undefined
    const foot = tileToWorld(this.cart.foot.x, this.cart.foot.y, vec2())
    return new CartPin(this, foot, this.farmerPin, this.pinBand, () => {
      this.audio.play(SOUND.tap)
      walker.track(foot)
    })
  }

  /** Where the edge pins may stand: between the HUD and the buttons. */
  private readonly pinBand: FreeBand = () => ({ top: this.hud.bottom, bottom: this.voice.top })

  /** A little daylight falls round the way out, which only the first floor has. */
  private addDaylightDownTheWayIn(): void {
    for (const door of this.map.doors) {
      const centre = doorCentre(door)
      const world = tileToWorld(centre.x, centre.y, this.scratch)
      this.lighting.addLight(world.x, world.y, 'shaftDaylight')
      this.lighting.addLight(world.x, world.y, 'shaftDaylightCore')
    }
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
    // The bag blocks new world taps, but previously ordered work continues.
    const isEating = this.meals?.isEating ?? false
    const paused = this.hud.isMenuOpen || isEating
    this.mining.update(deltaMs, paused)
    this.passage.update((this.room!.state as MineStateView).passage, this.remote.deeds.holds(PASSAGE_ROCK.deedId))
    this.queue?.update(paused)
    if (!this.riding) {
      this.walker!.update(deltaMs, isEating)
      this.reporter.report(this.player.position, this.player.facing, this.player.isMoving)
    }
    this.bats.update(deltaMs, this.player.position)
    this.farmerPin.update(this.time.now)
    this.wayBackPin?.update(this.time.now, this.riding)
    this.remote.update()
    this.voice.update(performance.now(), deltaMs)
    this.remote.quietNamesNear(this.passage.hitAt, PASSAGE_BAR.quietNamesTiles)
    this.queue?.pins.update()
    this.remote.updateNames()
    this.occlusion.update(deltaMs, this.player.sprite.x, this.player.sprite.y)
    this.farmerGhost.update(!this.riding && this.occlusion.hidingFarmer)
    this.lighting.update(this.store.now())
    this.shadows.update(MINE_LIGHT_MINUTE)
  }

  private startsOnUi(over: readonly Phaser.GameObjects.GameObject[]): boolean {
    return over.some(
      (o) =>
        this.bubbles.owns(o) ||
        this.hud.owns(o) ||
        this.bag.owns(o) ||
        this.gifts.owns(o) ||
        this.farmerPin.owns(o) ||
        this.wayBackPin?.owns(o) === true,
    )
  }

  /** A tap opens bubbles where it landed, "walk" first, or rings a crystal; a drag that panned is not a tap. */
  private onTap(worldX: number, worldY: number, over: readonly Phaser.GameObjects.GameObject[]): void {
    if (this.meals?.isEating || this.pan.consumedGesture || this.startsOnUi(over)) return
    if (this.bag.isOpen) {
      this.bag.close()
      return
    }
    if (this.hud.isMenuOpen) {
      this.hud.closeMenu()
      return
    }
    if (this.bubbles.isOpen) {
      this.dismissBubbles()
      return
    }
    const numbered = this.queue?.taps.numberAt(worldX, worldY, over)
    if (numbered) {
      this.showBubbles(numbered)
      return
    }
    const drawn = this.crystals.drawnAt({ x: worldX, y: worldY }, over)
    if (drawn !== undefined) {
      this.crystals.tap(drawn)
      return
    }
    const target = this.targetAt(worldX, worldY, over)
    if (target) {
      this.showBubbles(target)
      return
    }
    const near = this.crystals.near(over)
    if (near !== undefined) this.crystals.tap(near)
  }

  /** What a tap offers there; undefined on blocked ground and past the floor's front edge. */
  private targetAt(
    worldX: number,
    worldY: number,
    over: readonly Phaser.GameObjects.GameObject[],
  ): Interactable | undefined {
    const tile = worldToTile(worldX, worldY, this.scratch)
    if (tile.y >= this.map.heightTiles - 1 && !doorAt(this.map, tile)) return undefined
    return this.interactions.at(tile, over)
  }

  /** A thing's bubbles; the cart's arc ends in its own bubble (#184). */
  private showBubbles(target: Interactable): void {
    if (this.riding) return
    if (target.target === MINE_CART_TARGET) this.bubbles.showArc(target, this.cartArc())
    else this.bubbles.show(this.queue?.taps.offered(target) ?? target, {}, WAY_OUT_LOOK)
    this.audio.play(SOUND.bubbles)
  }

  private cartArc(): BubbleOption[] {
    return [WALK_BUBBLE, ...this.cart.bubbles(this.store.doc)]
  }

  /** The cart's bubble turns into the list of stops (#649). */
  private openCartList(): void {
    this.bubbles.morph(1, [WALK_BUBBLE, ...this.cart.rows(this.store.doc)], 'list')
    this.audio.play(SOUND.bubbles)
  }

  /** A tap beside the bubbles: the cart's list folds back into its bubble, anything else closes. */
  private dismissBubbles(): void {
    if (!this.bubbles.isMorphed) {
      this.bubbles.close()
      return
    }
    this.bubbles.fold(this.cartArc())
    this.audio.play(SOUND.bubbles)
  }

  private openNearest(): void {
    if (this.meals?.isEating) return
    const target = this.interactions.nearest(this.player.position)
    if (target) this.showBubbles(target)
  }

  private onAction(choice: ChosenAction): void {
    const { action, target, tile, pieceId, choreId, stop } = choice
    this.audio.play(SOUND.tap)
    if (this.reactions?.choose(choice)) return
    if (action === ACTION.mine) this.breakRock(pieceId)
    else if (action === ACTION.dropChore) this.queue?.taps.drop(choreId)
    else if (action === ACTION.cart && stop === undefined) this.openCartList()
    else {
      this.queue?.chores.clear()
      if (action === ACTION.descend) this.goDown()
      else if (action === ACTION.cart && stop !== undefined) this.rideCart(stop)
      else if (action === ACTION.walk) this.walker?.walkTo(tile.x, tile.y)
      else if (action === ACTION.travel) this.goThrough(doorOfTarget(this.map, target))
    }
  }

  /** "Quebrar" on one of the day's rocks, or on the floor's passage rock: at once, or after what he was told before. */
  private breakRock(pieceId: number | undefined): void {
    if (pieceId === undefined) return
    this.walker?.stopFollowing()
    this.queue?.chores.addWild(pieceId, ACTION.mine)
  }

  /** Down the open stair (#183): walk to it, the room takes the player to the floor below, which loads. */
  private goDown(): void {
    const room = this.room
    const stair = this.passage.stairSpot
    if (!stair || !room || !this.walker) return
    this.walker.walkTo(stair.position.x, stair.position.y, () => {
      this.reporter.report(this.player.position, this.player.facing, false)
      void requestDescend(room).then((mapId) => {
        if (!this.scene.isActive()) return
        if (!mapId) {
          this.audio.play(SOUND.denied)
          return
        }
        this.leaving = true
        fadeToMap(this, mapId)
      })
    })
  }

  /**
   * A cart ride (#184): walk beside the cart, the room takes the player to the stop, the cart rolls away with them in
   * it, and that floor loads with the cart rolling in.
   */
  private rideCart(stop: number): void {
    const room = this.room
    const cart = this.map.pieces.find((piece) => piece.piece === MINE_CART_PIECE)
    if (!room || !cart || !this.walker) return
    const ask = () => {
      this.reporter.report(this.player.position, this.player.facing, false)
      void requestCartRide(room, stop).then((mapId) => {
        if (room !== this.room || !this.scene.isActive() || this.leaving) return
        if (!mapId) {
          this.audio.play(SOUND.denied)
          return
        }
        this.leaving = true
        this.riding = true
        this.bubbles.close()
        if (this.cart.image) this.occlusion.remove(this.cart.image)
        this.cart.rideOut(this.player, () =>
          fadeToScene(this, SCENE_KEY.mine, { arrived: true, byCart: true } satisfies TravelSceneData),
        )
      })
    }
    if (!this.walker.walkBeside(cart, ask)) ask()
  }

  /** The way up: walk onto the ledge, the room lets the player through, the Morro opens. */
  private goThrough(door: MapDoor | undefined): void {
    const room = this.room
    if (!door || !room || !this.walker) return
    const centre = doorCentre(door)
    this.walker.walkTo(centre.x, centre.y, () => {
      this.reporter.report(this.player.position, this.player.facing, false)
      void requestTravel(room, door.name).then((mapId) => {
        if (!this.scene.isActive()) return
        if (!mapId) {
          this.audio.play(SOUND.denied)
          return
        }
        this.leaving = true
        fadeToMap(this, mapId)
      })
    })
  }
}
