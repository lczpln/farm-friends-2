import { BUILD_ID, parseFarmLayout, withLayout, type Build, type BuildWhat, type FarmLayout } from '@ff2/shared'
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
  /** The layout and Tio Cedinho's job, as the room writes them, and the works on show. */
  private layout: string
  private siteLayout: string | undefined
  private roomJob: string | undefined
  private sites: string | undefined
  private hadCompany: boolean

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
    if (this.roomJob !== state.job || this.sites !== JSON.stringify(this.works)) farm.works?.repairs.sync()
    this.roomJob = state.job
    this.followWork()
    if (state.arrumando && !farm.editing.mover?.tiesToGate) this.sign.show()
    else this.sign.hide()
    farm.visits?.waitAtGate(!scene.session.canWork && state.arrumando)
  }

  private followOwner(state: FarmRoomState): void {
    const { farm } = this
    const { session, bag } = this.scene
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

  /** What still shows as a work, a finished one until its show and the one under way, and the one just revealed. */
  private get works(): { under: BuildWhat[]; revealed?: Build } {
    const site = this.farm.works?.repairs.site
    return { under: (site?.sites ?? []).map(({ what }) => what), revealed: site?.revealed }
  }

  /** The site of each job stands, or what it built. */
  private followWork(): void {
    const { scene, farm, layout } = this
    const { map, pieceImages, shadows, occlusion } = scene
    const { works } = this
    const sites = JSON.stringify(works)
    if (this.sites === sites && this.siteLayout === layout) return
    this.sites = sites
    this.siteLayout = layout
    this.syncSecondGarden(works.under)
    syncBuildSite(map, pieceImages, works.under, works.revealed, shadows, occlusion)
    scene.buildingLights.sync(pieceImages)
    farm.works?.findBench()
    // Retire the progress bar and builder in the very frame the scaffold comes down.
    farm.works?.repairs.sync()
  }

  /** Keep the scaffold up until the builder strikes, including a job finished while offline. */
  private syncSecondGarden(works: readonly BuildWhat[]): void {
    const { gardens } = this.farm
    const layout = layoutOf(this.scene)
    const { secondGarden } = layout
    if (secondGarden && works.includes(BUILD_ID.secondGarden))
      gardens.syncSecond({ ...layout, secondGarden: { ...secondGarden, building: true } })
    else gardens.syncSecond(layout)
  }
}
