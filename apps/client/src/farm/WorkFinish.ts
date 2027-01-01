import { BUILD_ID, FARM_PIECE, helperList, isBarnBuildId, type Build, type BuildWhat, type GameMap } from '@ff2/shared'
import type Phaser from 'phaser'
import { buildingCentre, finishView, revealOf } from '../constants/carpentry'
import { DEPTH } from '../constants/depth'
import { PaperTag } from '../ui/PaperTag'
import { RepairSeal } from '../ui/repair/RepairSeal'
import type { WorldWalker } from '../world/WorldWalker'
import { repairFinishLine, repairSealText } from './repairFinish'

export interface WorkFinishParts {
  scene: Phaser.Scene
  map: GameMap
  walker: () => WorldWalker
  /** The view leaves for the finished work: what the farmer had open about it is out of date. */
  closeBubbles: () => void
  /** The last blow raises the dust that the finished work comes out of (`reveal`). */
  lastBlow: (job: Build) => void
  reveal: (job: Build) => void
  say: (text: string) => void
}

/** When the last blow lands, from the start of the show. */
export const LAST_BLOW_MS = 680
/** When a repair's helpers are thanked, once its first words were read. */
const THANKS_MS = 3280
const SHOW_MS = 3800
/** A tap hurries the show: to just before the blow, then to its end, which never comes sooner than this. */
const HURRIED = { toBlowMs: 640, toEndMs: 3650, leastMs: 1450 }
const ZOOM_MS = { in: 680, out: 460 }

const thanksTo = (names: readonly string[]) => 'Valeu pela mãozinha, ' + helperList(names) + '!'

export function completionLine(names: readonly string[]) {
  return names.length ? thanksTo(names) : 'Pronto! Agora deixa eu voltar pra minha rede.'
}

function buildTitle(what: BuildWhat): string {
  if (what === BUILD_ID.secondGarden) return 'Segunda horta pronta'
  if (what === BUILD_ID.workbench) return 'Bancada pronta'
  if (what === BUILD_ID.silo) return 'Silo pronto'
  if (isBarnBuildId(what)) return what === BUILD_ID.barn4 ? 'Celeiro pronto' : 'Celeiro ampliado'
  return what === BUILD_ID.coop4 ? 'Galinheiro pronto' : 'Galinheiro ampliado'
}

/**
 * The show of a finished work: the view goes to it, the last blow raises the dust, it stands there with a flash and its
 * seal. `hasTio` says whether Tio Cedinho is there to give the blow and say his words (`Builder`); already at work on
 * another job, he is not, and only the helpers are thanked.
 */
export class WorkFinish {
  elapsed = 0
  isRevealed = false
  private hasLanded = false
  private isHurried = false
  private hasThanked = false
  private isClosed = false
  private seal?: PaperTag
  private repairSeal?: RepairSeal
  private readonly zoom: number

  constructor(
    private readonly parts: WorkFinishParts,
    readonly job: Build,
    private readonly hasTio: boolean,
  ) {
    const { scene, map, walker, closeBubbles } = parts
    closeBubbles()
    const house = map.pieces.find(({ piece }) => piece === FARM_PIECE.house)!
    const view = finishView(job.what, job.place!, house.position)
    walker().lookAt(view.x, view.y)
    const camera = scene.cameras.main
    this.zoom = camera.zoom
    // The HUD shares this camera. Keep the push inside the six-pixel safe margin on every display.
    const push = 12 / Math.max(camera.width, camera.height)
    // The full barn spans 358 art pixels, almost the entire narrow view.
    const scale = job.what === BUILD_ID.barn12 ? Math.min(1 + push, camera.width / 370) : 1 + push
    camera.zoomTo(this.zoom * scale, ZOOM_MS.in, 'Sine.easeInOut')
    scene.input.on('pointerdown', this.hurry, this)
  }

  get isOver(): boolean {
    return this.elapsed > SHOW_MS || (this.isHurried && this.elapsed > HURRIED.leastMs)
  }

  update(ms: number): void {
    this.elapsed += ms
    const { job, parts } = this
    if (this.elapsed >= LAST_BLOW_MS && !this.hasLanded) {
      this.hasLanded = true
      parts.lastBlow(job)
    }
    const revealAt = LAST_BLOW_MS + revealOf(job.what).dustMs
    if (this.elapsed >= revealAt && !this.isRevealed) {
      this.isRevealed = true
      parts.reveal(job)
      this.putSeal()
      this.sayFirst()
    }
    this.repairSeal?.update(this.elapsed - revealAt)
    if (this.repairSeal && this.elapsed >= THANKS_MS) this.thank()
  }

  /** The show ends and the camera goes back to its zoom; whoever ran it says where the view goes next. */
  close(): void {
    if (this.isClosed) return
    this.isClosed = true
    const { scene } = this.parts
    scene.input.off('pointerdown', this.hurry, this)
    scene.cameras.main.zoomTo(this.zoom, ZOOM_MS.out, 'Sine.easeInOut', true)
    this.dropSeal()
  }

  dropSeal(): void {
    this.seal?.destroy()
    this.repairSeal?.destroy()
    this.seal = this.repairSeal = undefined
  }

  private hurry(): void {
    this.elapsed = Math.max(this.elapsed, this.isRevealed ? HURRIED.toEndMs : HURRIED.toBlowMs)
    this.isHurried = true
  }

  private putSeal(): void {
    const { what, place } = this.job
    const { scene } = this.parts
    const { x, y } = buildingCentre(what, place!)
    if (typeof what === 'object') {
      const text = repairSealText(what)
      if (text) this.repairSeal = new RepairSeal(scene, x, y - (what.repair === 'estufa' ? 112 : 60), text)
      return
    }
    this.seal = new PaperTag(scene, buildTitle(what), DEPTH.names + 2, 10, 6)
    this.seal.placeFoot(x, y - (isBarnBuildId(what) ? 232 : 170))
    this.seal.setAlpha(1)
  }

  private sayFirst(): void {
    const { what, helperNames = [] } = this.job
    if (!this.hasTio) return this.thank()
    this.parts.say(typeof what === 'object' ? repairFinishLine(what) : completionLine(helperNames))
    this.hasThanked = typeof what !== 'object'
  }

  private thank(): void {
    const { helperNames } = this.job
    if (this.hasThanked || !helperNames?.length) return
    this.hasThanked = true
    this.parts.say(thanksTo(helperNames))
  }
}
