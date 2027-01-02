import {
  FARM_PIECE,
  REPAIR_ID,
  WORKBENCH_FRAME,
  doorCentre,
  isBuildingFrame,
  isHouseRenovation,
  isMovablePiece,
  type Build,
  type MapPiece,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../../constants/audio'
import { REVEAL_MS, revealOf } from '../../constants/carpentry'
import { EFFECT } from '../../constants/effects'
import { fixtureNamed } from '../../scenes/base/fixture'
import { TagNote } from '../../ui/kit/TagNote'
import { playGateSwing } from '../GateArrival'
import { dustCover, DUST_SCALE } from '../dustCover'
import { HouseWork } from '../HouseWork'
import { Monjolo } from '../Monjolo'
import { Nursery } from '../Nursery'
import { Oven } from '../Oven'
import { RepairPieces } from '../RepairPieces'
import { SITE, WorkSite } from '../WorkSite'
import { Workbench } from '../Workbench'
import { FarmBica } from './FarmBica'
import type { FarmMap } from './FarmMap'
import type { FarmSections } from './FarmSections'
import { farmEntrance, gateDoorOf, visitorStart } from './farmGate'
import { repairsOf } from './farmView'

/** Over the building's door, which hangs on its front. */
const DUST_OVER_BUILDING = 1

/** What Tio Cedinho mends and builds on the farm: his site while he is at it, and the machines that then work. */
export class FarmWorks {
  readonly repairs: RepairPieces
  readonly oven: Oven | undefined
  readonly nursery: Nursery | undefined
  readonly monjolo: Monjolo | undefined
  bench: Workbench | undefined
  private readonly bica: FarmBica
  private readonly house: HouseWork

  constructor(
    private readonly scene: FarmMap,
    private readonly farm: FarmSections,
  ) {
    this.bica = new FarmBica(scene, farm)
    this.house = this.makeHouseWork()
    const site = this.makeSite()
    scene.remote.keepNamesOff(site)
    this.repairs = this.makeRepairs(site)
    this.oven = this.makeOven()
    this.nursery = this.makeNursery()
    this.monjolo = this.makeMonjolo()
  }

  /** The bench works from the moment it stands. */
  findBench(): void {
    const { scene } = this
    if (this.bench) return
    const bench = fixtureNamed(scene, WORKBENCH_FRAME)
    if (!bench) return
    const { session, ui, feel } = scene
    const { image, piece } = bench
    this.bench = new Workbench(scene, session, ui, feel.space, image, piece.id, () => repairsOf(scene).bench)
  }

  /** `isIdle`: nobody uses the machines now, as the owner is away from the yard or has a piece in hand. */
  update(isIdle: boolean): void {
    const { selectedPiece } = this.scene.bubbles
    this.oven?.update(isIdle, selectedPiece)
    this.nursery?.update(isIdle, selectedPiece)
    this.monjolo?.update(isIdle, selectedPiece)
    this.bench?.update(isIdle, selectedPiece)
  }

  private readonly makeTappable = (piece: MapPiece, image: Phaser.GameObjects.Image, target?: string): void => {
    const { interactions, session } = this.scene
    interactions.addPiece(piece, image, target, session.canWork && isMovablePiece(piece))
  }

  private makeHouseWork(): HouseWork {
    const { scene } = this
    return new HouseWork({
      scene,
      map: scene.map,
      images: scene.pieceImages,
      gate: visitorStart(scene.map),
      shadows: scene.shadows,
      tappable: this.makeTappable,
      untappable: ({ id }) => scene.interactions.removePiece(id),
    })
  }

  private makeRepairs(site: WorkSite): RepairPieces {
    const { scene, farm } = this
    const { map, pieceImages, shadows, session, store, hud, feel } = scene
    return new RepairPieces({
      house: this.house,
      site,
      secondLevel: () => farm.gardens.secondBicaLevel,
      openBica: (garden) => this.bica.open(garden),
      estufaCount: () => this.countEstufaCrops(),
      map,
      pieceImages,
      shadows,
      view: () => repairsOf(scene),
      tappable: this.makeTappable,
      reblock: () => farm.clearing?.reblockGround(),
      reader: () => (session.canWork ? { owner: true, nivel: store.doc.progress.level } : { owner: false }),
      note: new TagNote(scene, () => hud.bottom),
      toScreen: (world) => feel.space.toScreen(world),
    })
  }

  private countEstufaCrops(): number {
    const { session, store, room } = this.scene
    if (session.canWork) return Object.values(store.doc.estufa ?? {}).filter((tile) => tile.crop).length
    let count = 0
    room?.state.estufaPlots?.forEach((plot: { cropId: string }) => {
      if (plot.cropId) count++
    })
    return count
  }

  private makeSite(): WorkSite {
    const { scene, farm } = this
    const { map, session, store, audio, effects, lighting, bubbles, toast } = scene
    const door = gateDoorOf(map)
    return new WorkSite({
      scene,
      room: scene.room!,
      map,
      walker: () => scene.walker,
      gate: visitorStart(map),
      exit: door ? doorCentre(door) : farmEntrance(map),
      houseSite: () => this.house.site,
      crossGate: () => {
        if (!door) return
        playGateSwing({ scene, gates: scene.interactions.gatesOf(door.name), play: (id) => audio.play(id) })
      },
      carryLights: (target, lights) => lighting.carryLights(target, lights),
      ready: () => scene.hasArrived && !farm.interior?.inside && !farm.interior?.busy && !farm.editing.isActive,
      deliveries: () => (session.canWork ? (session.store.doc.buildDeliveries ?? []) : []),
      closeBubbles: () => bubbles.close(),
      lastBlow: (job) => this.strikeLastBlow(job),
      reveal: (job) => this.reveal(job),
      blowOver: (job) => this.blowOver(job),
      visitor: !session.canWork,
      playerId: store.doc.id,
      now: () => store.now(),
      say: (text, iconId) => toast.show(text, iconId),
      impact: ({ x, y }) => {
        audio.play(SOUND.fenceKnock)
        effects.playAtPoint(EFFECT.chips, x, y)
        effects.playAtPoint(EFFECT.dust, x, y)
      },
      npcNames: () => scene.npcNames(),
      approach: (at, arrived) => this.approach(at, arrived),
    })
  }

  private approach(at: Vec2, arrived: () => void): void {
    const { walkUp, session, player, toast } = this.scene
    const started = walkUp.beside({ position: at, gap: SITE.stand }, () => {
      session.reportPosition(player.position, player.facing, false)
      arrived()
    })
    if (!started) toast.show('Chegue mais perto da obra.')
  }

  private strikeLastBlow({ what, place }: Build): void {
    const { audio, effects } = this.scene
    audio.play(SOUND.fenceKnock)
    effects.shake(2, 140)
    const clouds = isHouseRenovation(what) ? this.house.dust : [place!]
    for (const { x, y } of clouds) effects.playAtPoint(EFFECT.constructionDust, x, y, DUST_SCALE)
  }

  /** His first blow at a building that stands and is to grow: no flash covers the change, so dust hides all of it. */
  private blowOver({ place }: Build): void {
    const { scene } = this
    const { audio, effects } = scene
    audio.play(SOUND.fenceKnock)
    effects.shake(2, 140)
    const image = scene.pieceImages[this.indexOfBuilding(place!)]
    if (!image) return
    const { left, top, width, height } = image.getBounds()
    for (const { x, y, flipX } of dustCover({ left, top, width, height }))
      effects.burst(
        EFFECT.constructionDust,
        { x, y },
        {
          depth: image.depth + DUST_OVER_BUILDING,
          fromFrame: 0,
          flipX,
          scale: DUST_SCALE,
        },
      )
  }

  private indexOfBuilding(at: Vec2): number {
    return this.scene.map.pieces.findIndex(
      ({ piece, position }) => position.x === at.x && position.y === at.y && isBuildingFrame(piece),
    )
  }

  /** What he built shows behind the dust of his last blow, with a flash. */
  private reveal({ what, place, startedAt }: Build): void {
    const { scene } = this
    const { map, audio, effects, session } = scene
    const at = place!
    const isHouse = isHouseRenovation(what)
    const look = revealOf(what)
    const index = isHouse ? map.pieces.findIndex(({ piece }) => piece === FARM_PIECE.house) : this.indexOfBuilding(at)
    const camera = scene.cameras.main
    audio.play(SOUND.buildDone)
    camera.flashEffect.alpha = look.flash
    camera.flash(330, 255, 213, 137)
    effects.playAtPoint(EFFECT.sparkle, at.x, at.y, 1.4)
    const image = scene.pieceImages[index]
    if (image) {
      image.setScale(look.from)
      scene.tweens.add({ targets: image, scaleX: 1, scaleY: 1, duration: REVEAL_MS, ease: 'Back.easeOut' })
    }
    if (session.canWork) session.run({ type: 'readBuild', startedAt })
  }

  private pieceIdOf(image: Phaser.GameObjects.Image): number {
    const { map, pieceImages } = this.scene
    return map.pieces[pieceImages.indexOf(image)]!.id
  }

  private makeOven(): Oven | undefined {
    const { scene } = this
    const { session, ui, feel, lighting } = scene
    const { space, feedback } = feel
    const image = this.repairs.imageOf(REPAIR_ID.forno)
    if (!image) return undefined
    const parts = { scene, session, ui, space, feedback }
    return new Oven(parts, image, this.pieceIdOf(image), lighting, () => repairsOf(scene).oven)
  }

  private makeNursery(): Nursery | undefined {
    const { scene } = this
    const { session, ui, feel } = scene
    const image = this.repairs.imageOf(REPAIR_ID.viveiro)
    if (!image) return undefined
    return new Nursery(
      scene,
      session,
      ui,
      feel.space,
      image,
      this.pieceIdOf(image),
      () => repairsOf(scene).nursery,
      () => feel.feedback.emit('bagFull', { toast: true }),
    )
  }

  private makeMonjolo(): Monjolo | undefined {
    const { scene } = this
    const image = this.repairs.imageOf(REPAIR_ID.monjolo)
    if (!image) return undefined
    const { session, ui, feel } = scene
    return new Monjolo(scene, session, ui, feel.space, image, this.pieceIdOf(image), () => repairsOf(scene).mill)
  }
}
