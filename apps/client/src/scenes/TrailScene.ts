import {
  doorCentre,
  farmOfGateDoor,
  MAP_ID,
  TRAIL_GATE_KIND,
  TRAIL_MAP,
  TRAIL_MSG,
  TRAIL_PIECE,
  wildSheetOf,
  type MapDoor,
  type MapPiece,
  type TrailGate,
  type TrailGateMessage,
  type TravelReply,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import Phaser from 'phaser'
import { musicAt } from '../audio/PlaceSoundscape'
import { WeatherSounds } from '../audio/WeatherSounds'
import { TRAIL_MAP_KEY } from '../constants/assets'
import { SOUND, TRAIL_MUSIC } from '../constants/audio'
import { EFFECT } from '../constants/effects'
import { GATE_STALL, GATE_STALL_TEXT } from '../constants/gateStall'
import { ACTION, type ActionId } from '../constants/interaction'
import { PIECE_LIGHTS } from '../constants/lighting'
import { TRAIL_GATE_BUBBLE_LIFT_PX } from '../constants/trail'
import { DEBUG_SKY } from '../debug/debugFlags'
import type { WorldDebugSource } from '../debug/worldDebugApi'
import type { ChosenAction, Interactable } from '../interaction/Interactable'
import { Interactions } from '../interaction/Interactions'
import { joinTrailRoom, type JoinedRoom } from '../net/joinRoom'
import { onRoomMessage } from '../net/onRoomMessage'
import { FriendBook } from '../state/FriendBook'
import { BiomeSignWatch } from '../trail/BiomeSignWatch'
import { GateDecorations } from '../trail/GateDecorations'
import { GateFriendship } from '../trail/GateFriendship'
import { GateOpening } from '../trail/GateOpening'
import { GateRaising } from '../trail/GateRaising'
import { GateStalls } from '../trail/GateStalls'
import { GateTags } from '../trail/GateTags'
import { HomePin } from '../trail/HomePin'
import { layTrail, trailOf } from '../trail/layTrail'
import type { PlacePin } from '../trail/PlacePin'
import { GATE_BADGE, TrailGateWatch } from '../trail/TrailGateWatch'
import { TrailSkies } from '../trail/TrailSkies'
import { TrailWeather } from '../trail/TrailWeather'
import { VillagePin } from '../trail/VillagePin'
import { doorOfTarget } from '../world/travel'
import { ViewCulling } from '../world/ViewCulling'
import type { LaidMap } from './base/layTiledMap'
import { MapScene, type MapUi } from './base/MapScene'
import type { MapAir } from './base/OpenAir'
import type { Seat } from './base/takeSeat'
import { startFarmVisit } from './farmVisit'

/**
 * The trail (#337): the corridor out of every farm gate, built at run time from everyone's gates, the same map the
 * server walks them on. The player's own gate leads home, a friend's lets them in to visit, any other neighbour's only
 * asks to be friends (Lucas 2026-12-18), and the village road leads into Vila do Sino. Everyone on
 * the trail sees and hears each other, friends or not (Lucas 2026-12-23, #671).
 */
export class TrailScene extends MapScene {
  private gates: TrailGate[] = []
  private culling!: ViewCulling
  private gateTags!: GateTags
  private stalls!: GateStalls
  private gateDecorations!: GateDecorations
  private gateRaising!: GateRaising
  private gateOpening: GateOpening | undefined
  private gateWatch!: TrailGateWatch
  private friendship!: GateFriendship
  /** Farms whose gate stands or is on its way up: the room may tell of one again. */
  private knownFarms = new Set<string>()
  /** Gates raised between the seat and the map being on show, told right on joining. */
  private early: TrailGateMessage[] | undefined
  /** The gate the bubbles last opened on. */
  private openGate: TrailGate | undefined
  /** The sky over each biome stretch, listened to from the moment the room is joined (it tells them on joining). */
  private skies!: TrailSkies
  private weather!: TrailWeather
  private biomeSigns!: BiomeSignWatch
  private placePins: PlacePin[] = []

  constructor() {
    super(MAP_ID.trail)
  }

  protected override reset(): void {
    this.gateOpening = undefined
    this.openGate = undefined
    this.placePins = []
  }

  /** The signs of the biomes along the way say where one is. */
  protected override placeName(): undefined {
    return undefined
  }

  protected override join(): Promise<JoinedRoom> {
    return joinTrailRoom()
  }

  protected override listen(room: Room): void {
    this.skies = new TrailSkies(room, DEBUG_SKY)
    this.early = []
    onRoomMessage<TrailGateMessage>(room, TRAIL_MSG.gate, (message) => {
      if (this.early) this.early.push(message)
      else this.raiseGate(message)
    })
  }

  protected override lay({ joined }: Seat): LaidMap {
    this.gates = [...(joined.gates ?? [])]
    const laid = layTrail(this, this.gates)
    return { key: TRAIL_MAP_KEY, ...laid, threshold: this.roadOf(laid.map.doors) }
  }

  private roadOf(doors: readonly MapDoor[]): MapDoor {
    return doors.find((door) => door.name === TRAIL_MAP.villageDoor)!
  }

  /** Each stretch has a sky of its own: the weather starts with the map, not with the room. */
  protected override watchSky(): undefined {
    return undefined
  }

  /** The weather changes with the stretch one walks through; what hangs on the gates moves in it. */
  protected override makeAir(): MapAir {
    const weather = new TrailWeather({
      scene: this,
      map: this.map,
      ground: this.groundLayer,
      pieces: this.pieceImages,
      lighting: this.lighting,
      audio: this.audio,
      skies: this.skies,
    })
    this.weather = weather
    this.sky = weather.sky
    let feet: readonly Vec2[] = []
    return {
      beforeLight: (deltaMs, now, _minute, people) => {
        feet = people
        weather.update(deltaMs, this.player.position.x, now, people)
      },
      afterLight: (deltaMs, now) => {
        this.gateDecorations.update(deltaMs, now, this.player.position, weather.seen)
        this.gateDecorations.greet(deltaMs, feet)
      },
      puddleAt: (u, v) => weather.puddleAt(u, v),
      state: () => weather.state(),
    }
  }

  protected override ownSounds(): readonly string[] {
    return WeatherSounds.soundIds()
  }

  protected override playPlace(minute: number): void {
    this.audio.playMusic(musicAt(TRAIL_MUSIC, minute))
  }

  protected override makeInteractions(): Interactions {
    return new Interactions(this.map, this.pieceImages, (door) => this.doorActionOf(door), TRAIL_GATE_BUBBLE_LIFT_PX)
  }

  // --- What stands along the trail ----------------------------------------------------------------------------------------

  /** A trail of many farms is long: only what is near the view stays on the scene's lists. */
  private readonly lists = {
    added: (image: Phaser.GameObjects.Image) => {
      this.occlusion.add(image)
      this.culling.add(image)
    },
    removed: (image: Phaser.GameObjects.Image) => {
      this.occlusion.remove(image)
      this.culling.remove(image)
    },
  }

  protected override furnish({ room }: Seat): void {
    // The trail's woods and rocks are its walls, nobody's to cut: only its gates and road answer a tap.
    for (const piece of this.map.pieces) if (wildSheetOf(piece.piece)) this.interactions.removePiece(piece.id)
    this.culling = new ViewCulling(this, [...this.pieceImages, ...this.groundLayer.bankImages])
    this.watchGates()
    this.standStalls(room)
    this.gateRaising = this.makeRaising()
    this.knownFarms = new Set(this.gates.map(({ farm }) => farm))
    this.biomeSigns = new BiomeSignWatch(
      this,
      this.map,
      this.skies,
      () => this.lighting.hour,
      (id) => this.audio.play(id),
    )
    this.gateOpening = new GateOpening(
      this,
      this.walker,
      () => this.hud.bottom,
      (target) => this.showBubbles(target),
    )
    this.pointAtPlaces()
  }

  private watchGates(): void {
    const friends = FriendBook.of(this.game)
    const watch = new TrailGateWatch(
      this.gates,
      (gate, actionChanged) => {
        this.gateTags.replace(gate)
        if (actionChanged && this.openGate === gate && this.bubbles.isOpen) this.bubbles.close()
      },
      friends.list.sent,
    )
    this.gateWatch = watch
    this.gateTags = new GateTags(this, this.map, this.gates, (gate) => watch.badgeOf(gate))
    this.remote.keepNamesOff(this.gateTags)
    const stopWatching = friends.watch(watch.friendsChanged)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stopWatching()
      watch.destroy()
    })
    this.friendship = new GateFriendship({
      scene: this,
      watch,
      audio: this.audio,
      notify: (text, icon) => this.hud.notify(this.toast, text, icon),
    })
  }

  /** The stall beside each gate, and what hangs on the gates. */
  private standStalls(room: Room): void {
    const { map, store, bag, hud, toast, audio, lighting, shadows, interactions, culling, lists } = this
    this.stalls = new GateStalls({
      scene: this,
      room,
      map,
      store,
      bag,
      hud,
      toast,
      audio,
      light: (lamp) => lighting.carryLights(lamp, PIECE_LIGHTS[GATE_STALL.pieces.lamp]!),
      lists: { added: (image) => culling.add(image), removed: (image) => culling.remove(image) },
    })
    this.remote.keepNamesOff(this.stalls)
    const gates = () => this.gates
    this.gateDecorations = new GateDecorations({
      scene: this,
      room,
      map,
      gates,
      lighting,
      audio,
      shadows,
      interactions,
      lists,
    })
    map.pieces.forEach((piece, index) => this.stalls.add(piece, this.pieceImages[index]!, this.gates))
  }

  private makeRaising(): GateRaising {
    const { map, ground, groundLayer, pieceImages: images, shadows, effects } = this
    return new GateRaising(
      this,
      { map, ground, groundLayer, images, shadows },
      {
        dust: (at, scale) => effects.playAtPoint(EFFECT.constructionDust, at.x, at.y, scale),
        puff: (at) => effects.playAtPoint(EFFECT.dust, at.x, at.y),
        sparkle: (at, scale) => effects.playAtPoint(EFFECT.sparkle, at.x, at.y, scale),
        play: (id) => this.audio.play(id),
        added: (piece, image, door) => {
          this.lists.added(image)
          if (door) this.interactions.addGate(door, image)
          else if (piece.piece === TRAIL_PIECE.stall) {
            this.interactions.addPiece(piece, image)
            this.stalls.add(piece, image, this.gates)
          }
        },
        removed: (image) => this.lists.removed(image),
        named: (raised) => this.gateTags.add(this.map, [raised]),
      },
      (gate) => {
        this.gates.push(gate)
        return trailOf(this, this.gates)
      },
    )
  }

  /** A farm made while the trail is open: its gate is raised on the lot kept for it, before everyone there (#671). */
  private readonly raiseGate = ({ gate }: TrailGateMessage): void => {
    if (this.knownFarms.has(gate.farm)) return
    this.knownFarms.add(gate.farm)
    this.gateRaising.raise(gate)
  }

  private pointAtPlaces(): void {
    const home = this.map.doors.find((door) => this.gateOf(door)?.kind === TRAIL_GATE_KIND.own)
    if (home) this.placePins.push(this.pins.add(HomePin, this.footOf(home)))
    const roadEnd = this.footOf(this.roadOf(this.map.doors))
    this.placePins.push(this.pins.add(VillagePin, roadEnd, () => this.walker.lookAtRoadEnd(roadEnd)))
  }

  protected override arrived(): void {
    this.biomeSigns.arrived()
    const early = this.early ?? []
    this.early = undefined
    early.forEach(this.raiseGate)
  }

  protected override ownUi(): readonly MapUi[] {
    return [this.stalls]
  }

  protected override frame(): void {
    this.gateOpening?.update()
    this.culling.update()
    this.gateTags.update(
      this.player.position,
      this.bubbles.isOpen,
      this.time.now,
      this.gateWatch.approach,
      this.placePins.flatMap((pin) => pin.centre() ?? []),
      this.stalls.boxesIn(this.cameras.main.worldView),
      this.hud.bottom,
    )
    this.stalls.update()
    this.biomeSigns.update(this.player.position, this.time.now)
  }

  // --- Taps -------------------------------------------------------------------------------------------------------------------

  protected override interrupted(): void {
    this.gateOpening?.cancel()
  }

  protected override tapFirst(_tile: Vec2, { x, y }: Vec2): boolean {
    if (this.stalls.isCoinAt(x, y)) this.collectSales()
    else {
      const named = this.gateTags.doorAt(x, y)
      if (!named) return false
      this.gateOpening?.open(named, this.interactions.gateTarget(named))
    }
    return true
  }

  /** Outside the threshold, the last row is empty space beyond the bank. */
  protected override isOffMap(tile: Vec2): boolean {
    return tile.y >= this.map.heightTiles - 1
  }

  /** What a gate offers: home, the village, a friend's farm to visit, or only a friend request (anyone else's). */
  private doorActionOf(door: MapDoor): ActionId {
    const gate = this.gateOf(door)
    if (!gate || gate.kind === TRAIL_GATE_KIND.own) return ACTION.travel
    if (gate.kind !== TRAIL_GATE_KIND.neighbour) return ACTION.visit
    return this.gateWatch.badgeOf(gate) === GATE_BADGE.waiting ? ACTION.friendWaiting : ACTION.befriend
  }

  private gateOf(door: MapDoor | undefined): TrailGate | undefined {
    const farm = door ? farmOfGateDoor(door.name) : null
    return farm === null ? undefined : this.gates.find((gate) => gate.farm === farm)
  }

  protected override openBubbles(target: Interactable, at: Vec2): void {
    const { pieceId } = target
    this.openGate = this.gateOf(doorOfTarget(this.map, target.target))
    const badge = this.openGate && this.gateWatch.badgeOf(this.openGate)
    if (this.openGate) this.friendship.isShut(this.openGate)
    const closedStall = this.stalls.closedOwner(pieceId)
    if (closedStall !== undefined) this.hud.notify(this.toast, GATE_STALL_TEXT.closed(closedStall), GATE_STALL.icon)
    const isIdle = badge === GATE_BADGE.closed || badge === GATE_BADGE.neighbour || closedStall !== undefined
    super.openBubbles(
      {
        ...target,
        ...(isIdle && { actions: [ACTION.walk] }),
        onSelection: (selected) => this.stalls.setSelected(selected ? pieceId : undefined),
      },
      at,
    )
  }

  // --- What the bubbles do ----------------------------------------------------------------------------------------------------

  protected override act({ action, target, tile, pieceId }: ChosenAction): boolean {
    const door = doorOfTarget(this.map, target)
    const gate = this.gateOf(door)
    if (action === ACTION.walk && gate) this.walker.walkTo(tile.x, tile.y, () => this.friendship.isShut(gate))
    else if (action === ACTION.visit) this.goThrough(door)
    else if (action === ACTION.befriend && door && gate) this.befriendAt(door, gate)
    else if (action === ACTION.friendWaiting && this.openGate) void this.friendship.tellWaiting(this.openGate)
    else if (action === ACTION.gateStall) {
      const stall = this.stalls.pieceOf(pieceId)
      if (stall) this.goToStall(stall, () => this.stalls.open(stall.id))
    } else return false
    return true
  }

  /** The coin over the player's own stall: walk there, and the slip of what sold opens. */
  private collectSales(): void {
    this.audio.play(SOUND.tap)
    const stall = this.stalls.ownPiece
    if (stall) this.goToStall(stall, () => this.stalls.collect())
  }

  /** To a place that hides neither the sign nor the goods; else to the nearest one beside it. */
  private goToStall(stall: MapPiece, then: () => void): void {
    const { position } = stall
    const others: Vec2[] = []
    this.remote.appendFeet(others)
    const place = this.stalls.placeAt(stall, others)
    const arrive = () => {
      this.player.face(position.x, position.y)
      this.tellPosition()
      then()
    }
    if (this.walker.walkTo(place.x, place.y, arrive)) return
    if (!this.walker.walkBeside(stall, arrive)) arrive()
  }

  /** Up to the gate of a neighbour who is no friend yet, to ask its owner. */
  private befriendAt(door: MapDoor, gate: TrailGate): void {
    if (this.friendship.isAsking) return
    this.walkToDoor(door, () => {
      this.tellPosition()
      void this.friendship.ask(gate)
    })
  }

  // --- Its doors --------------------------------------------------------------------------------------------------------------

  /** To a step inside the trail from the door's middle (a gate's middle is its two posts). */
  protected override walkToDoor(door: MapDoor, then: () => void): void {
    const { x, y } = doorCentre(door)
    this.walker.walkTo(x, y + (door.name === TRAIL_MAP.villageDoor ? -1 : 1), then)
  }

  protected override turnsAway(door: MapDoor): boolean {
    const gate = this.gateOf(door)
    return !!gate && this.friendship.isShut(gate)
  }

  /** A closed gate is only looked at, from the saddle too; a friend's farm is entered on foot. */
  protected override isVisit(door: MapDoor): boolean {
    const gate = this.gateOf(door)
    return !!gate && gate.kind !== TRAIL_GATE_KIND.own && !this.gateWatch.isClosed(gate)
  }

  /** Home, the village, or a friend's farm to visit. */
  protected override doorAnswered(door: MapDoor, reply: TravelReply | null): void {
    if (reply?.mapId && reply.visit !== undefined) {
      this.leaving = true
      startFarmVisit(this, reply.visit)
      return
    }
    const gate = this.gateOf(door)
    if (gate && !reply?.mapId && reply?.notFriend) void this.friendship.lookAgain(gate)
    super.doorAnswered(door, reply)
  }

  protected override debugParts(): Partial<WorldDebugSource> {
    return {
      gateStalls: () => this.stalls.shown(),
      gateDecorations: () => this.gateDecorations.shown(),
      reis: () => this.store.doc.wallet.reis,
      stallCoin: () => this.stalls.coinAt(),
      gatePlaques: () => this.gateTags.shownPlaques,
      biomeSign: () => this.biomeSigns.shown,
    }
  }
}
