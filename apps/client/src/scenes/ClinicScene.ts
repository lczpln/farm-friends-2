import { brejoTideAt, doorAt, MAP_ID, RIVER_SPOT, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { ORDER_VOICE, SOUND } from '../constants/audio'
import { CHARACTER_CYCLE, type CharacterCycle } from '../constants/character'
import { ACUPUNCTURE_SOUNDS } from '../constants/clinic'
import { ROOM_LAYER } from '../constants/interiors'
import type { FarmSession } from '../farm/FarmSession'
import type { ActionExtras } from '../interaction/ActionBubbles'
import type { ChosenAction, Interactable } from '../interaction/Interactable'
import { joinRiverRoom, type JoinedRoom } from '../net/joinRoom'
import type { RemoteFarmersParts } from '../net/RemoteFarmers'
import { RiverSession } from '../net/RiverSession'
import type { MapLoading } from '../ui/MapLoading'
import { roomFloorOf } from '../view/roomView'
import { ClinicVisit } from '../world/brejo/ClinicVisit'
import { indoors } from '../world/brejo/Clinic'
import { landscape } from '../world/brejo/land'
import type { WorldLighting } from '../world/WorldLighting'
import type { LaidMap } from './base/layTiledMap'
import { MapScene } from './base/MapScene'
import type { MapUi, Over, PlaceName } from './base/mapTypes'
import type { Seat } from './base/takeSeat'

/** The dark round the room. */
const ROUND_THE_ROOM = '#241826'

/** Wilso's clinic (#880): one room, where he treats who asks and who the water took wakes up. */
export class ClinicScene extends MapScene {
  private visit: ClinicVisit | undefined

  constructor() {
    super(MAP_ID.clinic)
  }

  protected override reset(): void {
    this.visit = undefined
  }

  protected override placeName(): PlaceName {
    return { style: 'clinica', name: 'Clínica do Wilso' }
  }

  protected override join(): Promise<JoinedRoom> {
    return joinRiverRoom('clinica')
  }

  protected override lay({ clock }: Seat): LaidMap {
    return landscape(this, 'clinica', brejoTideAt(clock.now()))
  }

  protected override openSession({ room, clock, sync, doc }: Seat): FarmSession {
    return new RiverSession(room, clock, sync, this.reporter, doc, this.ground, RIVER_SPOT)
  }

  protected override dress(): void {
    indoors(this.groundLayer, this.pieceImages)
    this.visit = new ClinicVisit(this, this.map, this.pieceImages, this.store.doc.rescue)
    this.cameras.main.setBackgroundColor(ROUND_THE_ROOM)
  }

  protected override makeLighting(): WorldLighting {
    const lighting = super.makeLighting()
    lighting.setInterior([lighting.addLight(49, 80, 'lantern'), lighting.addLight(-69, 30, 'lanternGround')])
    return lighting
  }

  protected override coveringPieces(): readonly Phaser.GameObjects.Image[] {
    return []
  }

  protected override othersParts(): Partial<RemoteFarmersParts> {
    return { hideOthers: () => !!this.visit?.isPrivate }
  }

  protected override cyclesOf(): readonly CharacterCycle[] {
    return [CHARACTER_CYCLE.lieDown, CHARACTER_CYCLE.wake]
  }

  protected override ownSounds(): readonly string[] {
    return [ORDER_VOICE.wilso.id, SOUND.doorClose, SOUND.coin, ...ACUPUNCTURE_SOUNDS]
  }

  /** Indoors there is no music, only Wilso. */
  protected override playPlace(): void {}

  protected override furnish(): void {
    this.walker.changeArea(this.map.collision, ROOM_LAYER.walkTarget)
    this.walker.frameRoom(roomFloorOf(this.map))
    this.walker.snapCamera()
  }

  protected override ownUi(): readonly MapUi[] {
    return this.visit ? [this.visit] : []
  }

  protected override waitsFor(loading: MapLoading): Promise<unknown> | undefined {
    return this.visit?.waitForLook(loading)
  }

  protected override arrived({ room, look }: Seat): void {
    if (!this.store.doc.rescue) this.audio.play(SOUND.doorClose)
    this.visit?.arrive({
      room,
      player: this.player,
      walker: this.walker,
      remote: this.remote,
      body: look.body,
      audio: this.audio,
      store: this.store,
      hud: this.hud,
      reportPosition: () => this.tellPosition(),
      bottom: () => this.voice.top,
    })
  }

  protected override get isShowing(): boolean {
    return !!this.visit?.blocked
  }

  protected override get isCarried(): boolean {
    return !!this.visit?.care?.isLyingDown
  }

  protected override frame(deltaMs: number): void {
    this.visit?.update(deltaMs)
  }

  protected override targetAt(tile: Vec2, world: Vec2, over: Over): Interactable | undefined {
    if (this.visit && doorAt(this.map, tile)) return this.visit.exit()
    return this.visit?.care?.among(over) ?? super.targetAt(tile, world, over)
  }

  protected override nearest(): Interactable | undefined {
    const near = super.nearest()
    if (this.visit && near && doorAt(this.map, near.tile)) return this.visit.exit()
    return this.visit?.care?.near(this.player.position) ?? near
  }

  protected override extrasOf(target: Interactable): ActionExtras {
    return this.visit?.care?.extras(target) ?? {}
  }

  protected override refuse(choice: ChosenAction): void {
    this.bubbles.close()
    this.visit?.care?.refuse(choice)
  }

  protected override chooseFirst(choice: ChosenAction): boolean {
    return this.visit?.care?.choose(choice) ?? false
  }
}
