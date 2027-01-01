import { THEFT_CYCLE, type TheftGesture } from '../constants/theft'
import {
  facingOfTileDelta,
  isFacing,
  tileToWorld,
  vec2,
  type FarmerView,
  type CharacterLook,
  type Facing,
  type ToolId,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { Room } from '@colyseus/sdk'
import { CHARACTER_CYCLE, type CharacterCycle } from '../constants/character'
import { TOOL_OF_CYCLE } from '../constants/deeds'
import { headAboveFootOfLook } from '../constants/village'
import { axeEdgeOf } from '../entities/axeEdge'
import { FigureShadow } from '../entities/FigureShadow'
import { withHeldTool } from '../entities/heldTools'
import { RIDER_CYCLES } from '../constants/horses'
import type { HorseKeeper } from '../horses/HorseKeeper'
import { RemoteRide } from '../horses/RemoteRide'
import type { Stand } from '../horses/Saddle'
import { Paperdoll, type DollPoint } from '../entities/Paperdoll'
import { OthersDeeds, type DeedsParts } from '../farm/OthersDeeds'
import type { Box } from '../names/nameBox'
import type { VoiceMark } from '../names/NameTag'
import { PlayerNames, type NamedFigure, type NameNeighbour } from '../names/PlayerNames'
import type { GroundRise } from '../world/bridgeDeck'
import { depthAmong } from '../world/StandingPieces'
import type { FigureComings } from './FigureComings'
import { FigureTrack, type Stance } from './FigureTrack'
import { parseLook } from './parseLook'

/**
 * The cycles a figure drawn from the room plays: its doll bakes only those (a fraction of the whole sheet) and frees
 * them when it goes, so a map full of NPCs stays light on a phone (Lucas 2026-12-12).
 */
const REMOTE_FIGURE_CYCLES = [CHARACTER_CYCLE.idle, CHARACTER_CYCLE.walk] as const

/** What anyone on a farm may be seen doing. */
const FARM_CYCLES: readonly CharacterCycle[] = [
  ...Object.values(THEFT_CYCLE),
  CHARACTER_CYCLE.sit,
  CHARACTER_CYCLE.climb,
  CHARACTER_CYCLE.hammock,
  CHARACTER_CYCLE.swing,
  CHARACTER_CYCLE.talk,
]
export const FISHING_CYCLES: readonly CharacterCycle[] = [
  CHARACTER_CYCLE.cast,
  CHARACTER_CYCLE.fish,
  CHARACTER_CYCLE.reel,
]
/** Only the owner works a farm; on the Morro everyone does. */
const FARM_WORK_CYCLES: readonly CharacterCycle[] = [
  CHARACTER_CYCLE.till,
  CHARACTER_CYCLE.water,
  CHARACTER_CYCLE.plant,
  CHARACTER_CYCLE.harvest,
  CHARACTER_CYCLE.cut,
  CHARACTER_CYCLE.gather,
  CHARACTER_CYCLE.chop,
  CHARACTER_CYCLE.mine,
  CHARACTER_CYCLE.eat,
]
export const farmCyclesOf =
  (hasWater: boolean) =>
  ({ owner }: FarmerView): readonly CharacterCycle[] => [
    ...FARM_CYCLES,
    ...(owner ? FARM_WORK_CYCLES : []),
    ...(hasWater ? FISHING_CYCLES : []),
  ]
export const forestCyclesOf = (): readonly CharacterCycle[] => [CHARACTER_CYCLE.chop, CHARACTER_CYCLE.plant]
export const mineCyclesOf = (): readonly CharacterCycle[] => [CHARACTER_CYCLE.mine]

/** A cycle that loops turned to a point of the ground (tiles). */
export interface AimedCycle {
  cycle: CharacterCycle
  x: number
  y: number
}

/** The tool in the hands of each cycle. */
const HELD_IN_CYCLES = Object.entries(TOOL_OF_CYCLE) as [CharacterCycle, ToolId][]

/** What a figure in a room's state carries to be drawn: a player (FarmerView) or a village NPC (NpcView). */
export type FigureView = Pick<FarmerView, 'name' | 'look' | 'x' | 'y' | 'facing'> &
  Partial<Pick<FarmerView, 'tools' | 'riding'>>

/** What a figure that may ride needs (#888). */
export interface FigureRide {
  /** Its player's id. */
  rider: string
  keeper: HorseKeeper
  groundRise: GroundRise | undefined
}

/**
 * Someone in the room drawn from its state (another player, a village NPC): where they were REMOTE_DELAY_MS ago,
 * moving smoothly between updates.
 */
export class RemoteFigure {
  private readonly track: FigureTrack
  private readonly doll: Paperdoll
  private readonly shadow: FigureShadow
  readonly name: string
  /** Off while a player arrives: a name never floats over empty ground. */
  showsName = true
  private headAboveFoot: number
  private look: CharacterLook
  private readonly world = vec2()
  /** Where the figure is drawn standing (tiles). */
  private readonly tile = vec2()
  private facing: Facing = 'down'
  private ridingFacing?: Facing
  /** Until when (the clock `draw` gets) the work cycle that plays once is left to play. */
  private swingEndsAt = 0
  private swingFacing: Facing = 'down'
  /** A swing told while they are still drawn on their way to it: it starts as they get there. */
  private nextSwing: { cycle: CharacterCycle; at: Vec2; ms: number; endsAt: number } | undefined
  private lastDrawnAt = 0
  private destroyed = false
  /** The tools they are drawn with (tiers as JSON). */
  private tools: string | undefined
  private readonly ride: RemoteRide | undefined
  /** They were drawn on the move. */
  private rodeOn = false
  /** The room's latest word. */
  view: Readonly<FigureView>

  constructor(
    scene: Phaser.Scene,
    view: FigureView,
    now: number,
    private pose?: CharacterCycle,
    /** What it plays besides standing and walking. */
    private extraCycles: readonly CharacterCycle[] = pose ? [pose] : [],
    riding?: FigureRide,
  ) {
    this.view = view
    // Whoever has a horse here is about to ride it: their first leap is seen whole.
    if (riding && (view.riding || riding.keeper.placeOf(riding.rider)))
      this.extraCycles = [...extraCycles, ...RIDER_CYCLES]
    this.look = parseLook(view.look)
    this.headAboveFoot = headAboveFootOfLook(this.look)
    this.tools = view.tools
    this.doll = new Paperdoll(scene, this.outfitOf(this.look, view.tools), [
      ...REMOTE_FIGURE_CYCLES,
      ...this.extraCycles,
    ])
    this.shadow = new FigureShadow(scene, this.doll.sprite)
    this.name = view.name
    if (isFacing(view.facing)) this.facing = view.facing
    this.track = new FigureTrack(now, view, this.facing)
    if (!riding) return
    const { rider, keeper, groundRise } = riding
    const standOn = (at: Vec2) => standOnGround(this.doll.sprite.scene, at, groundRise)
    this.ride = new RemoteRide(this.doll, { rider, keeper, standOn }, { ...view, riding: view.riding ?? '' })
  }

  /** What they wear, with the tools of what they are seen doing here. */
  private outfitOf(look: CharacterLook, tools: string | undefined): CharacterLook {
    const tiers = tools ? (JSON.parse(tools) as Partial<Record<ToolId, number>>) : {}
    return HELD_IN_CYCLES.filter(([cycle]) => this.extraCycles.includes(cycle)).reduce(
      (outfit, [, tool]) => withHeldTool(outfit, tool, tiers[tool] ?? 0),
      look,
    )
  }

  /** A cycle this map did not say it would see: its drawings load now, and the next one is seen whole. */
  private learn(...cycles: readonly CharacterCycle[]): void {
    const unknown = cycles.filter((cycle) => !this.extraCycles.includes(cycle))
    if (unknown.length === 0) return
    this.extraCycles = [...this.extraCycles, ...unknown]
    this.doll.setLook(this.outfitOf(this.look, this.tools), [...REMOTE_FIGURE_CYCLES, ...this.extraCycles])
  }

  /** Records the room's latest position when it moved. */
  take(view: FigureView, now: number): void {
    if (view.tools !== this.tools) {
      this.tools = view.tools
      this.doll.setLook(this.outfitOf(this.look, view.tools))
    }
    this.view = view
    const facing = isFacing(view.facing) ? view.facing : this.facing
    if (view.riding) this.learn(...RIDER_CYCLES)
    const rodeTo = this.ride?.take({ ...view, riding: view.riding ?? '' }, now)
    if (rodeTo) this.track.take(now, rodeTo, facing)
    else if (!this.ride?.isChanging) this.track.take(now, view, facing)
  }

  /** Has them there at once: someone this screen moves by itself, not the room. */
  put(view: FigureView, now: number): void {
    this.view = view
    this.track.startFrom(now, view, isFacing(view.facing) ? view.facing : this.facing)
  }

  /** Moves their horse on, and the leap to or off it; returns where that has them stand (tiles) meanwhile. */
  private rideOn(now: number, stance: Stance): Stance {
    const { ride, view } = this
    if (!ride) return stance
    const facing = ride.change({ ...view, riding: view.riding ?? '' }, stance, now)
    if (facing) this.track.startFrom(now, stance, facing)
    const foot = ride.saddle.advance(this.lastDrawnAt ? now - this.lastDrawnAt : 0)
    if (!foot) return stance
    // Once the leap is over they go on from where it ends.
    this.track.startFrom(now, foot, facing ?? stance.facing)
    return { ...foot, facing: facing ?? stance.facing, moving: false }
  }

  draw(
    now: number,
    moving: boolean,
    gesture?: CharacterCycle | TheftGesture | AimedCycle,
    roomDepth?: number,
    groundRise?: GroundRise,
  ): void {
    const { x, y, facing, moving: isWalking } = this.rideOn(now, this.track.play(now))
    const saddle = this.ride?.saddle
    if (this.track.isBehind) moving = isWalking
    // A horse goes too fast to glide in standing: it goes on as long as it moves, and through a gap in the news.
    else if (saddle?.mount) moving = isWalking || (moving && this.rodeOn)
    this.rodeOn = moving
    this.facing = facing
    this.tile.x = x
    this.tile.y = y
    tileToWorld(x, y, this.world)
    this.lastDrawnAt = now
    if (moving) this.swingEndsAt = 0
    else if (this.nextSwing) this.startSwing(this.nextSwing)
    if (saddle?.mount) saddle.pose(facing, moving)
    else if (now < this.swingEndsAt) {
      // The work cycle plays on by itself.
    } else if (typeof gesture === 'object') {
      const facing = facingOfTileDelta(gesture.x - x, gesture.y - y, this.facing)
      if ('frame' in gesture) this.doll.pose(gesture.cycle, facing, gesture.frame)
      else this.doll.play(gesture.cycle, facing)
    } else {
      this.doll.play(
        gesture ?? this.pose ?? (moving ? CHARACTER_CYCLE.walk : CHARACTER_CYCLE.idle),
        this.ridingFacing ?? this.facing,
      )
    }
    const sprite = this.doll.sprite
    const isIndoors = roomDepth !== undefined
    const footY = this.world.y - (isIndoors ? 0 : Math.round(groundRise?.(x, y) ?? 0))
    sprite.setPosition(this.world.x, footY)
    const depth = depthAmong(sprite.scene, this.world, roomDepth)
    const drawnAt = saddle?.place({ x: this.world.x, y: footY, depth }) ?? depth
    if (sprite.depth !== drawnAt) sprite.setDepth(drawnAt)
    this.shadow.setTouchesGround(!saddle?.isOverHorse)
    this.shadow.follow(footY, isIndoors ? roomDepth - 1 : undefined)
    saddle?.land()
  }

  decorate(pose: CharacterCycle | undefined, at?: { x: number; y: number; depth: number }) {
    this.pose = pose
    // A change of pose can arrive between walk samples. The last step need not face the seat.
    this.ridingFacing = pose ? (pose === CHARACTER_CYCLE.hammock ? 'right' : 'down') : undefined
    if (at) {
      this.doll.sprite.setPosition(at.x, at.y).setDepth(at.depth)
      this.shadow.follow()
    }
  }

  /** Shown this late for the next `forMs`: what they do is told only as it lands. */
  fallBehind(lagMs: number, forMs: number): void {
    this.track.fallBehind(lagMs, forMs)
  }

  /** Swings a tool once at `at` (tiles), for `ms`, once they are drawn standing there; a step after that ends it. */
  swing(cycle: CharacterCycle, at: Vec2, ms: number): void {
    this.learn(cycle)
    this.nextSwing = { cycle, at, ms, endsAt: this.lastDrawnAt + ms }
  }

  private startSwing({ cycle, at, ms, endsAt }: NonNullable<RemoteFigure['nextSwing']>): void {
    this.nextSwing = undefined
    if (this.lastDrawnAt >= endsAt) return
    this.swingFacing = facingOfTileDelta(at.x - this.tile.x, at.y - this.tile.y, this.facing)
    this.swingEndsAt = this.lastDrawnAt + ms
    this.doll.playOnce(cycle, this.swingFacing)
  }

  /** Whether this cycle's drawings are here or on their way. */
  knows(cycle: CharacterCycle): boolean {
    return this.extraCycles.includes(cycle)
  }

  /** Loads a cycle's drawings; settles once they are on the figure. */
  prepare(cycle: CharacterCycle): Promise<void> {
    this.learn(cycle)
    return this.ready
  }

  /** Whether they are drawn at a swing: one told while they were still on their way starts as they get there. */
  get isSwinging(): boolean {
    return this.lastDrawnAt < this.swingEndsAt
  }

  /** Holds the frame on show this long (the pause on a blow that lands), then the cycle goes on. */
  holdPose(ms: number): void {
    this.doll.hold(this.sprite.scene, ms)
  }

  /** Where the edge of the axe is on the frame it bites (world px); undefined for a doll without that cycle. */
  get axeEdge(): DollPoint | undefined {
    return axeEdgeOf(this.doll, this.swingFacing)
  }

  strike() {
    this.doll.playOnce(CHARACTER_CYCLE.hammer, this.facing)
  }
  /** What they are at, over and over, until told otherwise. */
  work(cycle: CharacterCycle | undefined) {
    this.pose = cycle
  }

  /** Changes what they wear or hold (a look as the room tells it). */
  dress(look: string) {
    this.look = parseLook(look)
    this.view = { ...this.view, look }
    this.headAboveFoot = headAboveFootOfLook(this.look)
    this.doll.setLook(this.outfitOf(this.look, this.tools))
  }

  dressAgain(): void {
    this.doll.setLook(this.outfitOf(this.look, this.tools))
  }

  destroy(): void {
    this.destroyed = true
    this.ride?.destroy(this.tile)
    this.doll.sprite.destroy()
    this.shadow.destroy()
  }

  /** Freed (a tween still running on it must leave it alone). */
  get gone(): boolean {
    return this.destroyed
  }

  /** Where the figure was last drawn standing (tiles). */
  get ground(): Readonly<Vec2> {
    return this.tile
  }

  /** Grows or shrinks the figure from its feet (arriving, leaving); its shadow follows. */
  scaleTo(scale: number): void {
    this.doll.sprite.setScale(scale)
    this.ride?.saddle.mount?.scaleTo(scale)
    this.shadow.scaleFoot(scale)
    this.shadow.follow()
  }

  /** Where the farmer stands (world px). */
  get foot(): { x: number; y: number } {
    return this.doll.sprite
  }

  /** Where a point of the frame on show is (world px), e.g. a carried lantern's flame; undefined without one. */
  pointOf(name: string): DollPoint | undefined {
    return this.doll.pointOf(name)
  }

  /** Where a point of a frame (from 0) of the cycle they swing is (world px), whatever frame is on show. */
  pointOfCycle(cycle: CharacterCycle, index: number, name: string): DollPoint | undefined {
    return this.doll.pointOfCycle(cycle, this.swingFacing, index, name)
  }

  /** Settles once the look is baked onto the sprite (its frame size is then real). */
  get ready(): Promise<void> {
    return this.doll.ready
  }

  /** Whether their look is baked: until then nobody is seen standing there. */
  get isDressed(): boolean {
    return this.doll.sprite.visible
  }

  /** The drawn figure (taps hit it). */
  get sprite(): Phaser.GameObjects.Sprite {
    return this.doll.sprite
  }

  /** How high the top of the head is over the foot, as drawn now (world px). */
  get head(): number {
    return (this.headAboveFoot + this.doll.raisedBy) * this.doll.sprite.scaleY
  }
}

/** Where a ground point (tiles) is drawn outdoors. */
function standOnGround(scene: Phaser.Scene, { x, y }: Vec2, groundRise: GroundRise | undefined): Stand {
  const foot = tileToWorld(x, y, vec2())
  return { x: foot.x, y: foot.y - Math.round(groundRise?.(x, y) ?? 0), depth: depthAmong(scene, foot) }
}

/** What a map gives to draw the others on it. */
export interface RemoteFarmersParts extends DeedsParts {
  /** How players come and go while the map is on screen; without it they appear and vanish at once. */
  comings?: FigureComings
  /** A local transition can leave the room connected after this player has left the map. */
  hideOthers?: () => boolean
  /** Someone the map does not show for now: they come into view where they next stand. */
  hides?: (view: FarmerView) => boolean
  /**
   * What a player on this map is mostly seen doing besides standing and walking: its drawings load as they arrive. Any
   * other thing they do loads the first time.
   */
  cyclesOf?: (view: FarmerView) => readonly CharacterCycle[]
  gestureOf?: (id: string) => TheftGesture | AimedCycle | undefined
}

/**
 * Everyone else in the farm room (owner or visitors), read from the room's state each frame. The local player is
 * drawn by its own Player, never from the room (it moves at once).
 */
export class RemoteFarmers {
  private readonly farmers = new Map<string, RemoteFigure>()
  /** Who each drawn seat is, to know a player who came back on a new one. */
  private readonly players = new Map<string, string>()
  private readonly present = new Set<string>()
  /** Set once the room's first state is drawn: who stood there then just stands, later ones come and go with a feel. */
  private seeded = false
  /** How high the ground they walk on is drawn (the bridge's deck, #275). */
  groundRise: GroundRise | undefined
  /** The horses of the map, where one may come (#888): set before the first update. */
  horses: HorseKeeper | undefined
  /** Who else on the map has a name (the horses): each finds its place among the players' ones. */
  moreNames: ((names: NamedFigure[]) => void) | undefined
  /** Players whose names are off for now, by seat (a crowd round one rock, #183). */
  private readonly quiet = new Set<string>()
  private readonly nameTags: PlayerNames
  /** What they do, blow by blow. */
  readonly deeds: OthersDeeds

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly room: Room,
    private readonly parts: RemoteFarmersParts,
  ) {
    this.nameTags = new PlayerNames(scene)
    this.deeds = new OthersDeeds(scene, room, (id) => this.figureOf(id), parts)
    this.keepNamesOff(this.deeds)
  }

  /** `roomDepth` is what they stand at inside a building. */
  update(now = performance.now(), roomDepth?: number): void {
    const farmers = (this.room.state as { farmers?: Map<string, FarmerView> }).farmers
    if (!farmers) return
    const localArea = farmers.get(this.room.sessionId)?.area
    const hidden = this.parts.hideOthers?.()
    this.present.clear()
    farmers.forEach((view, sessionId) => {
      if (hidden || sessionId === this.room.sessionId || view.area !== localArea || this.parts.hides?.(view)) return
      this.present.add(sessionId)
      let farmer = this.farmers.get(sessionId) ?? this.cameBack(sessionId, view.playerId, farmers)
      if (!farmer) {
        const { horses: keeper, groundRise } = this
        const riding = keeper && { rider: view.playerId, keeper, groundRise }
        farmer = new RemoteFigure(this.scene, view, now, undefined, this.parts.cyclesOf?.(view) ?? [], riding)
        this.farmers.set(sessionId, farmer)
        this.players.set(sessionId, view.playerId)
        if (this.seeded) this.parts.comings?.arrive(farmer)
      } else farmer.take(view, now)
      const gesture = view.moving ? undefined : this.parts.gestureOf?.(sessionId)
      farmer.draw(now, view.moving, gesture, roomDepth, this.groundRise)
    })
    for (const [sessionId, farmer] of this.farmers) {
      if (this.present.has(sessionId)) continue
      this.farmers.delete(sessionId)
      this.players.delete(sessionId)
      if (this.parts.comings) this.parts.comings.leave(farmer, () => farmer.destroy())
      else farmer.destroy()
    }
    this.seeded = true
  }

  /** Finds each name its place, once everybody stands where this frame draws them (seats and swings included). */
  updateNames(now = performance.now()): void {
    const figures: NamedFigure[] = []
    for (const [sessionId, farmer] of this.farmers) {
      const { foot, head, name } = farmer
      figures.push({
        id: this.players.get(sessionId)!,
        name,
        x: foot.x,
        y: foot.y,
        head,
        moving: this.moving(sessionId) ?? false,
        named: 'around',
        silent: !farmer.showsName || !farmer.isDressed || this.quiet.has(sessionId),
      })
    }
    this.moreNames?.(figures)
    this.nameTags.update(figures, now)
  }

  /** The names keep off whoever else stands on the map: the local player, villagers. */
  keepNamesOff(neighbour: NameNeighbour): void {
    this.nameTags.keepOff(neighbour)
  }

  /** Shows on a player's name whether they speak or are muted; its tap runs `onTap` once they have spoken here. */
  setVoiceMark(sessionId: string, mark: VoiceMark, onTap: () => void): void {
    const playerId = this.players.get(sessionId)
    if (playerId) this.nameTags.setVoice(playerId, mark, onTap)
  }

  voiceMarkOf(sessionId: string): VoiceMark {
    return this.nameTags.voiceOf(this.players.get(sessionId) ?? '')
  }

  /** Whether a game object is a name that takes taps. */
  ownsName(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.nameTags.owns(gameObject)
  }

  /** Where a player's name is (world px), by their seat; undefined while it shows nowhere. */
  nameBoxOf(sessionId: string): Box | undefined {
    return this.nameTags.chipOf(this.players.get(sessionId) ?? '')
  }

  /** A player back on a new seat is still the same figure: it neither leaves nor arrives. */
  private cameBack(sessionId: string, playerId: string, now: Map<string, FarmerView>): RemoteFigure | undefined {
    for (const [oldId, farmer] of this.farmers) {
      if (this.players.get(oldId) !== playerId || now.has(oldId)) continue
      this.farmers.delete(oldId)
      this.players.delete(oldId)
      this.farmers.set(sessionId, farmer)
      this.players.set(sessionId, playerId)
      return farmer
    }
    return undefined
  }

  moving(id: string) {
    return (this.room.state as { farmers?: Map<string, FarmerView> }).farmers?.get(id)?.moving
  }
  figureOf(id: string) {
    return this.farmers.get(id)
  }

  /** Everyone drawn, by their seat. */
  get figures(): ReadonlyMap<string, RemoteFigure> {
    return this.farmers
  }

  get count(): number {
    return this.farmers.size
  }

  /** Keeps every name off a bar over the map; returns the top of this player's own name while it shows. */
  keepNamesOffBar(bounds: Phaser.Geom.Rectangle, sessionId: string): number | undefined {
    const { left, right, top, bottom } = bounds
    this.nameTags.keepOffBox({ left, right, top, bottom })
    return this.nameBoxOf(sessionId)?.top
  }

  /** Quiets the names of the players standing within `tiles` of `at` (tiles); null brings every one back. */
  quietNamesNear(at: Readonly<Vec2> | null, tiles: number): void {
    this.quiet.clear()
    if (!at) return
    for (const [sessionId, { ground }] of this.farmers)
      if (Math.hypot(ground.x - at.x, ground.y - at.y) <= tiles) this.quiet.add(sessionId)
  }

  /** Where one other player stands (world px), by their seat; undefined when not drawn. */
  footOf(sessionId: string): { x: number; y: number } | undefined {
    return this.farmers.get(sessionId)?.foot
  }

  /** Where the other players stand (world px): grass bends under their feet too. */
  appendFeet(feet: Vec2[]): void {
    for (const farmer of this.farmers.values()) feet.push(farmer.foot)
  }

  /** The names of the players drawn (scripted checks). */
  get names(): string[] {
    return [...this.farmers.values()].map((farmer) => farmer.name)
  }
}
