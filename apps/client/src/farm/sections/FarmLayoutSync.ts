import { BUILD_ID, parseFarmLayout, withLayout, type Build, type FarmLayout } from '@ff2/shared'
import { ACTION } from '../../constants/interaction'
import { syncBuildSite, syncDecorations } from '../../edit/DecorationLayer'
import { stand } from '../../edit/MoveView'
import { machineCountdown } from '../../edit/machineActions'
import { GateWorkSign } from '../GateWorkSign'
import type { FarmMap } from './FarmMap'
import type { FarmSections } from './FarmSections'
import { gateDoorOf } from './farmGate'
import { hasCompany, layoutOf, type FarmRoomState } from './farmView'

/** Keeps the farm on the screen, for its owner and for late arrivals, on the layout and the work the server has. */
export class FarmLayoutSync {
  private readonly sign: GateWorkSign
  /** The layout and Tio Cedinho's job on show, as the room writes them. */
  private layout: string
  private siteLayout: string | undefined
  private siteJob: string | undefined
  private hadCompany: boolean
  private isPlanOffered = false

  constructor(
    private readonly scene: FarmMap,
    private readonly farm: FarmSections,
  ) {
    const door = gateDoorOf(scene.map)
    this.sign = new GateWorkSign(scene, door ? scene.interactions.gatesOf(door.name) : [])
    this.layout = this.state.layout
    this.hadCompany = hasCompany(scene)
  }

  private get state(): FarmRoomState {
    return this.scene.room!.state as FarmRoomState
  }

  update(): void {
    const { scene, farm, state } = this
    if (scene.session.canWork) this.followOwner(state)
    else this.followRoom(state)
    if (this.siteJob !== state.job) farm.works?.repairs.sync()
    this.followWork(state)
    if (state.arrumando && !farm.editing.mover?.tiesToGate) this.sign.show()
    else this.sign.hide()
    farm.visits?.waitAtGate(!scene.session.canWork && state.arrumando)
  }

  private followOwner(state: FarmRoomState): void {
    const { farm } = this
    const { session, bag } = this.scene
    this.offerPlan()
    const company = hasCompany(this.scene)
    if (this.hadCompany !== company) {
      this.hadCompany = company
      bag.refresh()
    }
    this.lockBubbles(company)
    if (this.layout === state.layout || farm.editing.isActive || session.pendingCommands) return
    this.layout = state.layout
    this.lay(parseFarmLayout(state.layout))
    farm.works?.repairs.relocate()
    if (farm.interior?.inside) farm.interior.syncPlaced()
  }

  /** What was planned at the carpentry is in hand as its owner comes home. */
  private offerPlan(): void {
    const { scene, farm } = this
    const { session } = scene
    const plan = session.store.doc.buildPlan
    if (this.isPlanOffered || !plan || !scene.hasArrived || farm.isStopped) return
    if (farm.interior?.inside || session.pendingCommands) return
    this.isPlanOffered = true
    farm.editing.mover?.build(plan)
  }

  /** Nothing moves with a friend about, nor a machine at work. */
  private lockBubbles(company: boolean): void {
    const { bubbles, session } = this.scene
    if (!bubbles.isOpen) return
    const timer = machineCountdown(session.store.doc, bubbles.selectedPiece, session.store.now())
    bubbles.setActionLocked(ACTION.move, company || !!timer, timer)
    bubbles.setActionLocked(ACTION.storeDecoration, company || !!timer, timer)
  }

  /** The waiting visitor built this map before the owner confirmed the move. */
  private followRoom(state: FarmRoomState): void {
    const { scene, farm } = this
    const { map, pieceImages, shadows } = scene
    const raw = scene.session.wilds.map
    if (this.layout === state.layout || !raw) return
    this.layout = state.layout
    const layout = parseFarmLayout(state.layout)
    this.lay(layout)
    farm.editing.fence.show(layout.fence)
    withLayout(raw, layout).pieces.forEach((next, index) => {
      const piece = map.pieces[index]
      if (piece?.id !== next.id) return
      if (piece.position.x === next.position.x && piece.position.y === next.position.y) return
      Object.assign(piece, next)
      stand(pieceImages[index]!, piece, shadows)
      farm.pieceMoved(index)
    })
    farm.works?.repairs.relocate()
  }

  private lay(layout: FarmLayout): void {
    const { scene, farm } = this
    const { map, pieceImages, shadows, occlusion, interactions, session } = scene
    farm.gardens.syncFirst(layout)
    if (!syncDecorations(scene, map, pieceImages, layout, shadows, occlusion, interactions, session.canWork)) return
    farm.decorations?.refresh()
    farm.clearing?.reblockGround()
  }

  /** The site of the job under way stands, or what it built. */
  private followWork(state: FarmRoomState): void {
    const { scene, farm, layout } = this
    const { session, map, pieceImages, shadows, occlusion } = scene
    const held =
      farm.works?.repairs.site?.scaffold ?? (session.canWork ? session.store.doc.buildDeliveries?.[0] : undefined)
    const job = held ? JSON.stringify(held) : state.job
    if (this.siteJob === job && this.siteLayout === layout) return
    this.siteJob = job
    this.siteLayout = layout
    this.syncSecondGarden(held)
    syncBuildSite(map, pieceImages, job, shadows, occlusion)
    scene.buildingLights.sync(pieceImages)
    farm.works?.findBench()
    // Retire the progress bar and builder in the very frame the scaffold comes down.
    farm.works?.repairs.sync()
  }

  /** Keep the scaffold up until the builder strikes, including a job finished while offline. */
  private syncSecondGarden(held: Build | undefined): void {
    const { gardens } = this.farm
    const layout = layoutOf(this.scene)
    const { secondGarden } = layout
    if (secondGarden && held?.what === BUILD_ID.secondGarden)
      gardens.syncSecond({ ...layout, secondGarden: { ...secondGarden, building: true } })
    else gardens.syncSecond(layout)
  }
}
