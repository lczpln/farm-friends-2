import {
  BUILD_ID,
  GARDEN_START,
  PIECE_REACH_TILES,
  SECOND_BICA_ID,
  SECOND_GARDEN_SIGN_ID,
  fieldZoneOrigin,
  gardenBica,
  gardenFencePieces,
  gardenOrigin,
  gardenPiece,
  gardenSizeFor,
  moveFieldZone,
  tileToWorld,
  vec2,
  withLayout,
  type Cell,
  type FarmLayout,
  type FarmRoomView,
  type FieldOrigin,
  type GardenId,
  type GroundPolygon,
  type MapPiece,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SCAFFOLD, scaffoldFoot } from '../../constants/carpentry'
import { DEPTH } from '../../constants/depth'
import { FARM_REFRESH_MS } from '../../constants/farm'
import { GARDEN_SIGN_TARGET } from '../../constants/interaction'
import { stand } from '../../edit/MoveView'
import { addPieceImage } from '../../world/PieceLayer'
import { GardenGate, type GardenSource } from '../GardenGate'
import { GardenObstacles } from '../GardenObstacles'
import type { FarmMap } from './FarmMap'
import type { FarmSections } from './FarmSections'
import { layoutOf } from './farmView'

type LiftedGarden = { group: Phaser.GameObjects.Container; bica: MapPiece | undefined; land: () => void }

/** The farm's two gardens: the fence of each and the sign by its gate, where the next steps are paid (#139). */
export class FarmGardens {
  first: GardenGate | undefined
  second: GardenGate | undefined
  /** The second garden as it stands or is being built, from the layout. */
  private secondPlan: FarmLayout['secondGarden']
  private scaffold: Phaser.GameObjects.Image | undefined
  private readonly obstacles: GardenObstacles

  constructor(
    private readonly scene: FarmMap,
    private readonly farm: FarmSections,
  ) {
    this.secondPlan = layoutOf(scene).secondGarden
    this.obstacles = new GardenObstacles({
      scene,
      imageOf: (id) => scene.interactions.imageOf(id),
      fence: () => farm.editing.fence,
      farmer: () => scene.player.sprite,
      lookAt: (x, y) => scene.walker.lookAt(x, y),
    })
  }

  /** The first garden's fence goes up; the second's comes with the layout (`syncSecond`). */
  stand(): void {
    const origin = fieldZoneOrigin(this.scene.map)
    this.first = origin && this.makeGate('first', origin)
  }

  get secondBicaLevel(): number {
    return this.secondPlan?.bica ?? 0
  }

  /** A paid step's show goes on. */
  get busy(): boolean {
    return this.gates.some((gate) => gate.busy)
  }

  /** A fence is about to carry the farmer off where it lands. */
  get movesFarmer(): boolean {
    return this.gates.some((gate) => gate.movesFarmer)
  }

  get guidesView(): boolean {
    return this.gates.some((gate) => gate.guidesView)
  }

  get gates(): readonly GardenGate[] {
    return [this.first, this.second].filter((gate) => gate !== undefined)
  }

  /** The gate whose sign, or whose bica, a map piece is. */
  gateOf(pieceId?: number): GardenGate | undefined {
    return pieceId === SECOND_BICA_ID || pieceId === SECOND_GARDEN_SIGN_ID ? this.second : this.first
  }

  /** The sign nearest a cell shows that the garden may grow there. */
  pulseSign(cell?: Cell): void {
    const { first, second } = this
    if (cell && second && first && second.distanceTo(cell) < first.distanceTo(cell)) second.pulse()
    else first?.pulse()
  }

  footprints(): GroundPolygon[] {
    const { secondPlan: plan } = this
    const footprints = [...(this.first?.footprints() ?? [])]
    // The server reserves every run as soon as the order is confirmed, even under the scaffold.
    if (this.second) footprints.push(...this.second.footprints())
    else if (plan) footprints.push(...gardenFencePieces(plan, plan.size ?? GARDEN_START).map((run) => run.footprint))
    return footprints
  }

  update(): void {
    for (const gate of this.gates) gate.update()
  }

  /** A growing fence can put its sign under a tree crown. Let a nearby farmer see it. */
  uncoverSigns(): void {
    const { player, occlusion } = this.scene
    for (const gate of this.gates) {
      if (!gate.fence.sign.visible) continue
      const { u, v } = gate.fence.signFoot
      if (Math.hypot(player.position.x - u, player.position.y - v) > PIECE_REACH_TILES) continue
      const { x, y } = gate.signCentre()
      occlusion.reveal(x, y, 2 * FARM_REFRESH_MS, true)
    }
  }

  /** The first garden is where the layout says; `landing`: it was just set down there by hand. */
  syncFirst(layout: FarmLayout, landing = false): void {
    const { scene, farm } = this
    const { map, shadows, pieceImages } = scene
    const raw = scene.session.wilds.map
    const original = raw && fieldZoneOrigin(raw)
    const current = fieldZoneOrigin(map)
    if (!original || !current) return
    const origin = gardenOrigin(layout, original)
    if (!landing && current.u === origin.u && current.v === origin.v) return
    const bica = gardenBica(raw, original, origin)
    const index = bica ? map.pieces.findIndex(({ id }) => id === bica.id) : -1
    const piece = map.pieces[index]
    if (bica && piece) {
      Object.assign(piece, layout.moved[bica.id] ? bica : raw.pieces.find(({ id }) => id === bica.id))
      stand(pieceImages[index]!.setVisible(true), piece, shadows)
      farm.pieceMoved(index)
    }
    moveFieldZone(map, origin)
    this.first?.moveTo(origin)
    farm.field.visitorPlots?.relocate()
  }

  /** The second garden is as the layout says: under its scaffold, standing, bigger or somewhere else. */
  syncSecond(layout: FarmLayout, landing = false): void {
    const { scene, farm, secondPlan: before } = this
    const { map, shadows, pieceImages } = scene
    const plan = layout.secondGarden
    const raw = scene.session.wilds.map
    if (!plan || !raw) return
    const relocating = landing || before?.u !== plan.u || before.v !== plan.v
    const resized = before?.size?.cols !== plan.size?.cols || before?.size?.rows !== plan.size?.rows
    if (!relocating && !resized && this.second && before.bica === plan.bica) return
    this.secondPlan = { ...plan }
    const laid = withLayout(raw, layout)
    const bica = laid.pieces.find(({ id }) => id === SECOND_BICA_ID)
    if (!bica) return
    map.zones = laid.zones
    const index = this.indexOfSecondBica(bica)
    const piece = map.pieces[index]!
    Object.assign(piece, bica)
    stand(pieceImages[index]!.setVisible(!plan.building), piece, shadows)
    farm.pieceMoved(index)
    if (plan.building) {
      shadows.replace(piece.id, null)
      this.scaffold ??= this.raiseScaffold(plan)
      return
    }
    this.scaffold?.destroy()
    this.scaffold = undefined
    // A size change is animated by GardenGate. Only a real move re-lays it immediately.
    if (!this.second) this.second = this.makeGate('second', plan)
    else if (relocating) this.second.moveTo(plan)
    farm.clearing?.reblockGround()
    farm.field.visitorPlots?.relocate()
    farm.works?.repairs.sync()
  }

  /** The second garden's bica joins the farm the first time it is heard of. */
  private indexOfSecondBica(bica: MapPiece): number {
    const { scene } = this
    const { map, pieceImages } = scene
    const index = map.pieces.findIndex(({ id }) => id === SECOND_BICA_ID)
    if (index >= 0) return index
    const added = map.pieces.push(bica) - 1
    const image = addPieceImage(scene, bica)
    pieceImages.push(image)
    scene.occlusion.add(image)
    this.farm.works?.repairs.register(bica, image, 'bica')
    return added
  }

  private raiseScaffold(plan: FieldOrigin): Phaser.GameObjects.Image {
    const { scene } = this
    const site = gardenPiece(plan, GARDEN_START, 'second')
    const at = scaffoldFoot(site.position, BUILD_ID.secondGarden)
    const scaffold = addPieceImage(scene, site, SCAFFOLD[BUILD_ID.secondGarden]).setPosition(at.x, at.y)
    scene.interactions.addPiece(site, scaffold, GARDEN_SIGN_TARGET)
    return scaffold
  }

  /** The owner takes a whole garden in hand by its sign: soil, fence, crops and bica go along as one picture. */
  lift(sign: MapPiece): LiftedGarden {
    const { scene, farm } = this
    const { player, groundLayer, session } = scene
    const { crops, plots } = farm.field
    player.setRaised(DEPTH.bubbles + 1)
    const foot = tileToWorld(sign.position.x, sign.position.y, vec2())
    const group = scene.add.container(foot.x, foot.y)
    const restore = groundLayer.liftGarden(group, sign)
    const garden = sign.id === SECOND_GARDEN_SIGN_ID ? 'second' : 'first'
    const gate = this[garden]!
    const level = garden === 'second' ? this.secondBicaLevel : (farm.works?.repairs.bicaLevel ?? 0)
    gate.showBicaRange(level, group)
    const images = [...gate.lift(), ...crops.lift(sign)]
    const bica = this.liftBica(garden, level, group, foot)
    for (const image of images.sort((a, b) => a.depth - b.depth))
      group.add(this.copyOf(image, image.x - foot.x, image.y - foot.y).setScale(image.scaleX, image.scaleY))
    const land = () => {
      player.setRaised(undefined)
      restore()
      crops.land()
      plots?.refresh()
      const { layout } = session.store.doc
      if (garden === 'second') this.syncSecond(layout, true)
      else this.syncFirst(layout, true)
    }
    return { group, bica, land }
  }

  /** The bica of a garden in hand goes along with it, drawn where it will stand. */
  private liftBica(
    garden: GardenId,
    level: number,
    group: Phaser.GameObjects.Container,
    foot: Phaser.Types.Math.Vector2Like,
  ): MapPiece | undefined {
    const { scene, farm } = this
    const { session, shadows } = scene
    const image = farm.works?.repairs.imageOf('bica', garden === 'second' ? SECOND_BICA_ID : undefined)
    const raw = session.wilds.map
    const { fieldOrigin } = session
    if (!raw || !fieldOrigin) return undefined
    const origin = garden === 'second' ? this.secondPlan! : gardenOrigin(session.store.doc.layout, fieldOrigin)
    const bica = gardenBica(raw, fieldOrigin, origin, level, garden)
    if (!bica || !image) return bica
    image.setVisible(false)
    shadows.replace(bica.id, null)
    const at = tileToWorld(bica.position.x, bica.position.y, vec2())
    group.add(this.copyOf(image, at.x - foot.x!, at.y - foot.y!))
    return bica
  }

  private copyOf(image: Phaser.GameObjects.Image, x: number, y: number): Phaser.GameObjects.Image {
    return this.scene.add.image(x, y, image.texture, image.frame.name).setOrigin(image.originX, image.originY)
  }

  /** A garden's fence and its gate's sign: the owner's from the doc, a visitor's from the room. */
  private makeGate(garden: GardenId, { u, v }: FieldOrigin): GardenGate {
    const { scene, farm } = this
    const { session, map, shadows, player, audio, effects, feel, pan, interactions, walkUp, walker } = scene
    const { store, hud, toast } = scene
    return new GardenGate({
      garden,
      scene,
      origin: { u, v },
      shadows,
      player,
      audio,
      effects,
      space: feel.space,
      source: this.sizeOf(garden),
      reblock: () => farm.clearing?.reblockGround(),
      collision: () => map.collision,
      panned: () => pan.consumedGesture,
      tappable: {
        add: (piece, image) => interactions.addPiece(piece, image, GARDEN_SIGN_TARGET, session.canWork),
        moved: (pieceId, foot) => interactions.moveFoot(pieceId, foot),
      },
      owner: session.canWork
        ? {
            session,
            store,
            hud,
            flying: feel.flying,
            toast,
            walkBeside: (place, use) => walkUp.beside(place, use),
            lookAt: (x, y, ms) => walker.lookAt(x, y, ms),
            recentre: () => walker.recentre(),
            viewFollows: () => walker.viewFollows,
            pointOut: (things) => this.obstacles.show(things),
          }
        : undefined,
    })
  }

  private sizeOf(garden: GardenId): GardenSource {
    const { room, session, store } = this.scene
    if (session.canWork) return { size: () => gardenSizeFor(store.doc, garden) }
    if (garden === 'second') return { size: () => this.secondPlan?.size ?? GARDEN_START }
    const view = room?.state as Partial<FarmRoomView> | undefined
    return {
      size: () => ({
        cols: view?.gardenCols || GARDEN_START.cols,
        rows: view?.gardenRows || GARDEN_START.rows,
      }),
    }
  }
}
