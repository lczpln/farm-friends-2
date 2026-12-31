import { brejoTideAt, BREJO_MSG, MAP_ID, type MapId, type SpotId, type Vec2 } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { isNightMinute } from '../audio/PlaceSoundscape'
import type { CharacterCycle } from '../constants/character'
import { ACTION } from '../constants/interaction'
import type { FarmSession } from '../farm/FarmSession'
import type { ActionExtras } from '../interaction/ActionBubbles'
import type { Interactable } from '../interaction/Interactable'
import { joinRiverRoom, type JoinedRoom } from '../net/joinRoom'
import { onRoomMessage } from '../net/onRoomMessage'
import { FISHING_CYCLES, type RemoteFarmersParts } from '../net/RemoteFarmers'
import { RiverSession } from '../net/RiverSession'
import { AmbientLife } from '../world/AmbientLife'
import { landscape } from '../world/brejo/land'
import { TidalPath } from '../world/brejo/TidalPath'
import { GrassBends } from '../world/GrassBends'
import { sceneOfMap } from '../world/travel'
import { weatherKindOf } from '../world/weatherLook'
import type { LaidMap } from './base/layTiledMap'
import { MapScene } from './base/MapScene'
import type { MapChores, MapUi, Over } from './base/mapTypes'
import { OpenAir, type WaterLook } from './base/OpenAir'
import type { Seat } from './base/takeSeat'

/** Everything of the tide a map of its water has: the Rio da estrada and the Brejo do Sapo, one room each, one clock. */
export abstract class TideScene extends MapScene {
  protected approach: TidalPath | undefined
  private outdoors: OpenAir | undefined
  /** The water took the farmer before the map was on show. */
  private isRescued = false

  /** `spot`: what bites there. */
  constructor(
    private readonly place: 'rio' | 'brejo',
    mapId: MapId,
    private readonly spot: SpotId,
  ) {
    super(mapId)
  }

  /** How the water is painted; the ground is already laid. */
  protected abstract waterLook(): WaterLook
  /** Where the fireflies gather, where not over the grass. */
  protected fireflyBank(): readonly Vec2[] | undefined {
    return undefined
  }

  protected override reset(): void {
    this.approach = undefined
    this.outdoors = undefined
    this.isRescued = false
  }

  protected override join(): Promise<JoinedRoom> {
    return joinRiverRoom(this.place)
  }

  protected override listen(room: Room): void {
    // A stone can go under between reserving a place and seeing the river.
    onRoomMessage(room, BREJO_MSG.rescued, () => {
      if (!this.hasArrived) this.isRescued = true
      else if (room === this.room) this.approach?.rescue()
    })
  }

  protected override belongsElsewhere({ doc }: Seat): MapId | undefined {
    return this.isRescued || doc.doc.location.mapId === MAP_ID.clinic ? MAP_ID.clinic : undefined
  }

  protected override lay({ clock }: Seat): LaidMap {
    return landscape(this, this.place, brejoTideAt(clock.now()))
  }

  protected override openSession({ room, clock, sync, doc }: Seat): FarmSession {
    return new RiverSession(room, clock, sync, this.reporter, doc, this.ground, this.spot)
  }

  protected override makeAir(): OpenAir {
    const bank = this.fireflyBank()
    this.outdoors = new OpenAir({
      scene: this,
      sky: this.sky!,
      audio: this.audio,
      lighting: this.lighting,
      pieces: this.pieceImages,
      groundLayer: this.groundLayer,
      float: () => this.fishing?.float,
      water: this.waterLook(),
      ambient: new AmbientLife(this, this.pieceImages, bank && { bank }),
      grass: new GrassBends(this, this.pieceImages),
    })
    return this.outdoors
  }

  protected override othersParts(): Partial<RemoteFarmersParts> {
    return { hideOthers: () => !!this.approach?.drowning, hides: (view) => !!this.approach?.hides(view) }
  }

  protected override cyclesOf(): readonly CharacterCycle[] {
    return FISHING_CYCLES
  }

  protected override furnish(seat: Seat): void {
    const { store, map, audio, player, walker, bubbles, reporter, feel, toast } = this
    this.approach = new TidalPath({
      scene: this,
      marsh: this.place === 'brejo',
      store,
      room: seat.room,
      map,
      audio,
      player,
      walker,
      bubbles,
      reporter,
      ...(this.outdoors?.water && { water: this.outdoors.water }),
      pins: this.pins.all,
      band: this.freeBand,
      feedback: feel.feedback,
      space: feel.space,
      close: () => {
        this.closeSheets()
        this.fishing?.cancel()
        this.fishing?.hideChip()
        this.dropWork()
        toast.hide()
      },
      rescue: () => {
        this.leaving = true
        this.scene.start(sceneOfMap(MAP_ID.clinic))
      },
    })
  }

  protected override chores(): MapChores {
    const finds = this.approach?.finds
    return finds ? { clearing: finds, things: finds } : {}
  }

  protected override ownUi(): readonly MapUi[] {
    return this.approach ? [this.approach] : []
  }

  protected override arrived(_seat: Seat): void {
    if (this.isRescued) this.approach?.rescue()
    else this.approach?.arrive()
  }

  protected override get isShowing(): boolean {
    return !!this.approach?.blocked
  }

  protected override get isCarried(): boolean {
    return !!this.approach?.drowning || !!this.approach?.leaping
  }

  protected override get isGoing(): boolean {
    return this.leaving || !!this.approach?.drowning
  }

  protected override works(deltaMs: number, isStill: boolean): void {
    this.approach?.advance()
    this.approach?.finds?.update(deltaMs, this.isRaining, isStill)
  }

  protected override stirWater() {
    return this.approach?.update(
      isNightMinute(this.lighting.hour.minute),
      this.isRaining,
      this.weatherNow === 'tempestade',
    )
  }

  private get weatherNow() {
    return this.sky?.reading ? weatherKindOf(this.sky.reading) : 'limpo'
  }

  private get isRaining(): boolean {
    return this.weatherNow === 'chuva' || this.weatherNow === 'tempestade'
  }

  /** The stones and planks over the water are for walking, not for the line. */
  protected override isFooting(tile: Vec2, world: Vec2): boolean {
    return !!this.approach?.at(tile, world.x, world.y)
  }

  protected override targetAt(tile: Vec2, world: Vec2, over: Over): Interactable | undefined {
    return this.approach?.at(tile, world.x, world.y) ?? super.targetAt(tile, world, over)
  }

  protected override nearest(): Interactable | undefined {
    return this.approach?.nearest() ?? super.nearest()
  }

  protected override offer(target: Interactable): Interactable | undefined {
    const isUnderWater = target.actions.includes(ACTION.travel) && !this.approach?.canTravel(target.target)
    return isUnderWater ? undefined : target
  }

  protected override extrasOf(target: Interactable): ActionExtras {
    return this.approach?.extras(target) ?? {}
  }
}
