import {
  awaitsEcho,
  DEED,
  doorAt,
  isMineRockBroken,
  MAP_ID,
  MINE_CART_PIECE,
  MINE_ENTRANCE_FLOOR,
  MINE_MSG,
  mineMapFileOfFloor,
  PASSAGE_ROCK,
  tileToWorld,
  vec2,
  wildSheetOf,
  withoutWayOut,
  type DocMessage,
  type MineRingRequest,
  type TiledMap,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { MINE_SOUNDS } from '../audio/sceneSounds'
import { torchFlames } from '../chores/torchFlames'
import { closedMineMapKey, mineMapKey } from '../constants/assets'
import { mineMusicAt, SOUND } from '../constants/audio'
import type { CharacterCycle } from '../constants/character'
import { ACTION, ACTION_ICONS, BUBBLE_LOCKED, MINE_CART_TARGET, MINE_ROCK_TARGET } from '../constants/interaction'
import { MINE_LIGHT_MINUTE, mineFloorName, mineLightOfFloor, PASSAGE_BAR } from '../constants/mine'
import { SCENE_KEY } from '../constants/scenes'
import { FOREST_PIN } from '../constants/village'
import type { WorldDebugSource } from '../debug/worldDebugApi'
import type { ActionExtras } from '../interaction/ActionBubbles'
import type { BubbleOption, ChosenAction, Interactable } from '../interaction/Interactable'
import { CartPin } from '../mine/CartPin'
import { MineBats } from '../mine/MineBats'
import { MineCart } from '../mine/MineCart'
import { MineCrystals } from '../mine/MineCrystals'
import { MineMining } from '../mine/MineMining'
import { MinePassage } from '../mine/MinePassage'
import { MineRocks } from '../mine/MineRocks'
import { rocksOfState, type MineStateView } from '../mine/mineRoomState'
import { devMineRequest } from '../net/devFarmRequest'
import { joinMineRoom, type JoinedRoom } from '../net/joinRoom'
import { onRoomMessage } from '../net/onRoomMessage'
import { mineCyclesOf } from '../net/RemoteFarmers'
import { requestCartRide, requestDescend } from '../net/requestTravel'
import { sendIfOpen } from '../net/sendIfOpen'
import { ForestPin } from '../village/ForestPin'
import { fadeToScene, type TravelSceneData } from '../world/travel'
import { litGroundOfMap } from '../world/worldBounds'
import { WorldLighting } from '../world/WorldLighting'
import { layTiledMap, type LaidMap } from './base/layTiledMap'
import { MapScene, type MapChores, type MapSceneData, type Over, type PlaceName } from './base/MapScene'
import type { Seat } from './base/takeSeat'

const WALK_BUBBLE: BubbleOption = { action: ACTION.walk, iconId: ACTION_ICONS.walk }
/** The way out leads to the forest, so its bubble wears the tree that points there from the village (Lucas 2026-12-27). */
const WAY_OUT_LOOK: ActionExtras = { [ACTION.travel]: { iconId: FOREST_PIN.icon } }

/**
 * A floor of A Lavra (#180): the floor's band map on the dark stone, the room's rocks (gravel where this player broke
 * one today), the cart, the ledge back to the forest on the first floor, and a fixed light per floor: no day, night nor
 * weather underground, torches always lit (Lucas 2026-12-17). Horses stay outside. The day's rocks come from the room
 * and change at 05:00 while the floor is on screen (`mine/MineRocks`).
 */
export class MineScene extends MapScene {
  private floor = MINE_ENTRANCE_FLOOR
  private rocks!: MineRocks
  private mining!: MineMining
  private passage!: MinePassage
  /** The wall's crystals, which ring when tapped (floors 16 to 30). */
  private crystals!: MineCrystals
  /** The floor's cart (#184). */
  private cart!: MineCart
  private bats!: MineBats
  /** A cart ride is on screen: the farmer is in the cart, so nothing walks or reports where they stand. */
  private riding = false
  /** This floor opened from a cart ride: the cart rolls in once the map shows. */
  private byCart = false
  /** Came here by a stair or a cart: the doc's floor holds, never a dev `?mina=` floor again. */
  private cameByTravel = false

  constructor() {
    super(MAP_ID.mine)
  }

  protected override reset(data: MapSceneData): void {
    this.riding = false
    this.byCart = data.byCart === true
    this.cameByTravel = data.arrived === true
  }

  protected override placeName(): PlaceName {
    return { style: 'mine', name: mineFloorName(this.floor) }
  }

  protected override join(): Promise<JoinedRoom> {
    return joinMineRoom(this.cameByTravel ? {} : devMineRequest(window.location.search))
  }

  /** No sky underground. */
  protected override watchSky(): undefined {
    return undefined
  }

  /** The floor's map, read from its band's Tiled file (the day's rocks are MineRocks', not the map's). */
  protected override lay({ room }: Seat): LaidMap {
    this.floor = (room.state as MineStateView).floor || MINE_ENTRANCE_FLOOR
    const laid = layTiledMap(this, this.mapKeyOfFloor())
    return { ...laid, threshold: laid.map.doors.find((door) => door.targetMap === MAP_ID.morro) }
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

  protected override dress(): void {
    const feet = this.map.pieces.map((piece) => piece.position)
    this.cart = new MineCart(this, this.pieceImages, feet, this.floor, (id) => this.audio.play(id))
    this.riding = this.byCart && !!this.cart.image
  }

  protected override makeLighting(): WorldLighting {
    const ground = litGroundOfMap(this.map, this.ground)
    const lighting = new WorldLighting(this, ground, { minute: MINE_LIGHT_MINUTE }, [mineLightOfFloor(this.floor)])
    // A little daylight falls round the way out, which only the first floor has.
    for (const door of this.map.doors) {
      const { x, y } = this.footOf(door)
      lighting.addLight(x, y, 'shaftDaylight')
      lighting.addLight(x, y, 'shaftDaylightCore')
    }
    return lighting
  }

  /** The cart he rides in never opens a window round him. */
  protected override coveringPieces(): readonly Phaser.GameObjects.Image[] {
    return this.pieceImages.filter((image) => !this.riding || image !== this.cart.image)
  }

  protected override cyclesOf(): readonly CharacterCycle[] {
    return mineCyclesOf()
  }

  protected override ownSounds(): readonly string[] {
    return MINE_SOUNDS
  }

  protected override playPlace(): void {
    this.audio.playMusic(mineMusicAt(this.floor))
  }

  protected override furnish(seat: Seat): void {
    this.hud.hideClock()
    // The map's own boulders and outcrops are the cave's walls: only the day's rocks break.
    for (const piece of this.map.pieces) if (wildSheetOf(piece.piece)) this.interactions.removePiece(piece.id)
    this.bats = new MineBats(this, this.floor, (id) => this.audio.play(id))
    this.hangCrystals(seat)
    this.startMining(seat)
    this.pinTheWayBack()
    // The view frames the landing, not the far end of the rails where the cart waits during the fade.
    if (this.riding) this.cart.waitUpTheRails(this.player)
  }

  private hangCrystals({ room }: Seat): void {
    this.crystals = new MineCrystals(this, this.map, this.pieceImages, {
      play: (id, semitones, gain) => this.audio.play(id, semitones, gain),
      rung: (pieceId) => sendIfOpen(room, MINE_MSG.ring, { pieceId } satisfies MineRingRequest),
    })
    if (awaitsEcho(this.store.doc.story.seen)) this.crystals.hint()
    this.remote.deeds.shows(DEED.ringCrystal, ({ pieceId }, { loudness }) => this.crystals.ring(pieceId, loudness))
    onRoomMessage<MineRingRequest>(room, MINE_MSG.echo, ({ pieceId }) => this.crystals.answer(pieceId, this.effects))
  }

  /**
   * The day's rocks and the pickaxe (#181): rocks stand from the room's state and follow it (the 05:00 draw); the
   * blows' energy, ore and XP answer through the map's feedback ("-2", the Bolsa, the Nível).
   */
  private startMining({ room, doc }: Seat): void {
    const { interactions, shadows, lighting, effects, audio, toast, player, store } = this
    const { feedback, labels, space } = this.feel
    const state = room.state as MineStateView
    this.rocks = new MineRocks(this, shadows, lighting, this.floor, {
      standing: (piece, image) => interactions.addPiece(piece, image, MINE_ROCK_TARGET),
      gone: (pieceId) => interactions.removePiece(pieceId),
    })
    this.rocks.set(rocksOfState(state))
    this.passage = new MinePassage({
      scene: this,
      shadows,
      lighting,
      effects,
      audio,
      toast,
      hooks: {
        standing: (piece, image, target) => interactions.addPiece(piece, image, target),
        gone: (pieceId) => interactions.removePiece(pieceId),
        opened: () => this.mining.passageOpened(),
      },
    })
    this.passage.update(state.passage)
    this.mining = new MineMining({
      rockBroken: (at) => this.bats.rockBroken(at),
      scene: this,
      room,
      store,
      floor: this.floor,
      rocks: this.rocks,
      passage: this.passage,
      deeds: this.remote.deeds,
      player,
      collision: this.map.collision,
      effects,
      audio,
      feedback,
      labels,
      toast,
      toScreen: (world) => space.toScreen(world),
      targets: () => space.boxesToScreen(this.queue.targets),
    })
    this.mining.docArrived(doc)
  }

  /** Points at the way back from off the screen: the forest's tree on the first floor, the cart on every other. */
  private pinTheWayBack(): void {
    const exit = this.map.doors.find((door) => door.targetMap === MAP_ID.morro)
    if (exit) {
      const foot = this.footOf(exit)
      this.pins.add(ForestPin, foot, () => this.walker.lookAtRoadEnd(foot))
    } else if (this.cart.foot) {
      const foot = tileToWorld(this.cart.foot.x, this.cart.foot.y, vec2())
      this.pins.add(CartPin, foot, () => this.walker.track(foot))
    }
  }

  protected override chores(): MapChores {
    return { clearing: this.mining, flames: torchFlames(this.pieceImages) }
  }

  protected override arrived({ x, y }: Seat): void {
    if (!this.riding) return
    this.cart.rollIn(this.player, vec2(x, y), () => {
      this.occlusion.add(this.cart.image!)
      this.riding = false
    })
  }

  protected override docArrived(message: DocMessage): void {
    this.mining.docArrived(message)
  }

  /** The 05:00 draw (and a reconnect) changes the room's rocks: the floor shows the new ones. */
  protected override refreshed(): void {
    if (!this.room) return
    this.rocks.set(rocksOfState(this.room.state as MineStateView))
    this.rocks.sync(this.store.doc, this.store.now())
  }

  protected override get isShowing(): boolean {
    return this.riding
  }

  protected override get isAboard(): boolean {
    return this.riding
  }

  protected override works(deltaMs: number, isStill: boolean): void {
    this.mining.update(deltaMs, isStill)
    this.passage.update((this.room?.state as MineStateView).passage, this.remote.deeds.holds(PASSAGE_ROCK.deedId))
  }

  protected override frame(deltaMs: number): void {
    this.bats.update(deltaMs, this.player.position)
    this.remote.quietNamesNear(this.passage.hitAt, PASSAGE_BAR.quietNamesTiles)
  }

  /** A tap on a crystal rings it; one close to a crystal does too, where it means nothing else. */
  protected override tapThing(tile: Vec2, world: Vec2, over: Over): boolean {
    const drawn = this.crystals.drawnAt(world, over)
    const rung = drawn ?? (this.targetAt(tile, world, over) ? undefined : this.crystals.near(over))
    if (rung === undefined) return false
    this.crystals.tap(rung)
    return true
  }

  /** Nothing on blocked ground and past the floor's front edge. */
  protected override targetAt(tile: Vec2, world: Vec2, over: Over): Interactable | undefined {
    if (tile.y >= this.map.heightTiles - 1 && !doorAt(this.map, tile)) return undefined
    return super.targetAt(tile, world, over)
  }

  protected override extrasOf(): ActionExtras {
    return WAY_OUT_LOOK
  }

  /** The cart's arc ends in its own bubble (#184). */
  protected override openBubbles(target: Interactable, at: Vec2): void {
    if (target.target === MINE_CART_TARGET) this.bubbles.showArc(target, this.cartArc())
    else super.openBubbles(target, at)
  }

  private cartArc(): BubbleOption[] {
    return [WALK_BUBBLE, ...this.cart.bubbles(this.store.doc)]
  }

  /** The cart's list folds back into its bubble, anything else closes. */
  protected override dismissBubbles(): void {
    if (!this.bubbles.isMorphed) return super.dismissBubbles()
    this.bubbles.fold(this.cartArc())
    this.audio.play(SOUND.bubbles)
  }

  /** A locked bubble (the cart with no floor to ride to) answers with the soft no. */
  protected override refuse(): void {
    this.audio.play(SOUND.denied, undefined, BUBBLE_LOCKED.deniedVolume)
  }

  /** The cart's bubble turns into the list of its stops (#649). */
  protected override chooseFirst({ action, stop }: ChosenAction): boolean {
    if (action !== ACTION.cart || stop !== undefined) return false
    this.bubbles.morph(1, [WALK_BUBBLE, ...this.cart.rows(this.store.doc)], 'list')
    this.audio.play(SOUND.bubbles)
    return true
  }

  protected override act({ action, stop }: ChosenAction): boolean {
    if (action === ACTION.descend) this.goDown()
    else if (action === ACTION.cart && stop !== undefined) this.rideCart(stop)
    else return false
    return true
  }

  /** Down the open stair (#183): walk to it, the room takes the player to the floor below, which loads. */
  private goDown(): void {
    const stair = this.passage.stairSpot
    if (!stair) return
    const { x, y } = stair.position
    this.walker.walkTo(x, y, () => this.askToLeave(requestDescend, (mapId) => this.leaveFor(mapId)))
  }

  /**
   * A cart ride (#184): walk beside the cart, the room takes the player to the stop, the cart rolls away with them in
   * it, and that floor loads with the cart rolling in.
   */
  private rideCart(stop: number): void {
    const cart = this.map.pieces.find((piece) => piece.piece === MINE_CART_PIECE)
    if (!cart) return
    const ask = () =>
      this.askToLeave(
        (room) => requestCartRide(room, stop),
        () => this.rollAway(),
      )
    if (!this.walker.walkBeside(cart, ask)) ask()
  }

  private rollAway(): void {
    this.leaving = true
    this.riding = true
    this.bubbles.close()
    if (this.cart.image) this.occlusion.remove(this.cart.image)
    const next: TravelSceneData = { arrived: true, byCart: true }
    this.cart.rideOut(this.player, () => fadeToScene(this, SCENE_KEY.mine, next))
  }

  protected override debugParts(): Partial<WorldDebugSource> {
    return {
      mineRocks: () =>
        this.rocks
          .all()
          .filter((rock) => !isMineRockBroken(this.store.doc, this.floor, rock, this.store.now()))
          .map((rock) => ({ id: rock.id, ore: rock.ore, u: rock.x, v: rock.y })),
      minePassage: () => {
        const spot = this.passage.rockSpot ?? this.passage.stairSpot
        return spot ? { u: spot.position.x, v: spot.position.y, open: !this.passage.rockSpot } : null
      },
    }
  }
}
