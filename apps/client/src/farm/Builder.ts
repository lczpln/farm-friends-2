import {
  BUILD_ID,
  FARM_PIECE,
  isBarnBuildId,
  isHouseRenovation,
  DANILO_WALK_SPEED_TILES_PER_SECOND,
  NpcWalker,
  VILLAGE_NPCS,
  facingOfTileDelta,
  FOOTPRINT_HALF_SIZE_TILES,
  findPath,
  type Build,
  type GameMap,
  type HouseWorkSite,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { CHARACTER_CYCLE, FARMER_HEAD_ABOVE_FOOT } from '../constants/character'
import { buildingCentre, finishView, revealOf } from '../constants/carpentry'
import { DEPTH } from '../constants/depth'
import { RemoteFigure } from '../net/RemoteFarmers'
import { RepairSeal } from '../ui/repair/RepairSeal'
import { repairFinishLine, repairSealText } from './repairFinish'
import { PaperTag } from '../ui/PaperTag'
import { DaniloLantern, type CarryLights } from './DaniloLantern'
import type { WorldWalker } from '../world/WorldWalker'

export interface BuilderParts {
  scene: Phaser.Scene
  map: GameMap
  gate: Vec2
  exit: Vec2
  /** Where the farmhouse is worked at (#201): it depends on what stands round it today. */
  houseSite: () => HouseWorkSite
  crossGate: () => void
  walker: () => WorldWalker
  carryLights: CarryLights
  impact: (at: Vec2) => void
  /** The view leaves for the finished work: what the farmer had open about it is out of date. */
  closeBubbles: () => void
  /** Tio's last blow raises the dust that the finished work comes out of (`reveal`). */
  lastBlow: (job: Build) => void
  reveal: (job: Build) => void
  say: (text: string) => void
}

export function completionLine(names: readonly string[]) {
  if (names.length === 0) return 'Pronto! Agora deixa eu voltar pra minha rede.'
  const who = names.length > 2 ? names[0] + ' e mais ' + (names.length - 1) : names.join(' e ')
  return 'Valeu pela mãozinha, ' + who + '!'
}

/** A reachable scaffold edge, preferring the front corner. */
function edge({ map, gate, houseSite }: BuilderParts, site: Vec2, job: Build) {
  if (isHouseRenovation(job.what)) return houseSite().stand
  const greenhouse = typeof job.what === 'object' && job.what.repair === 'estufa'
  const smallRepair = typeof job.what === 'object' && !greenhouse
  // Leave enough room for the builder to clear the greenhouse's collision box.
  const front = greenhouse
    ? 2.75
    : smallRepair || job.what === BUILD_ID.silo || job.what === BUILD_ID.workbench
      ? 1.4
      : 2.1
  const wide = isBarnBuildId(job.what) || greenhouse
  const corners = smallRepair ? [0, -1.17, 1.17] : wide ? [1.17, 0, -1.17] : [-1.17, 0, 1.17]
  for (const dx of corners) {
    const point = { x: site.x + dx, y: site.y + front }
    if (
      !map.collision.isSquareBlocked(point.x, point.y, FOOTPRINT_HALF_SIZE_TILES) &&
      findPath(map.collision, gate, point).length
    )
      return point
  }
  return findPath(map.collision, gate, site).at(-1) ?? gate
}

type Phase = 'arrive' | 'work' | 'show' | 'leave' | 'fade' | 'gone'

/** How long his greeting stays over his head as he sets to work. */
const GREETING_MS = 2100
/** When his last blow lands, from the start of the show. */
const LAST_BLOW_MS = 680

export class Builder {
  readonly figure: RemoteFigure
  private body
  private path: NpcWalker
  private lantern?: DaniloLantern
  private phase: Phase
  private elapsed = 0
  private seal?: PaperTag
  private repairSeal?: RepairSeal
  private thanked = false
  /** What he says now, over his head, and for how much longer. */
  private label?: PaperTag
  private labelMs = 0
  private wordsShown = true
  private focus = false
  private zoom = 1
  private revealed = false
  private swung = false
  private struck = false
  private accelerated = false
  private readonly stand: Vec2
  private readonly site: Vec2
  constructor(
    private p: BuilderParts,
    private job: Build,
    arrive: boolean,
  ) {
    this.site = job.place!
    this.stand = edge(p, this.site, job)
    this.phase = arrive ? 'arrive' : 'work'
    const { name, look } = VILLAGE_NPCS.cedinho
    this.body = {
      name,
      look: JSON.stringify({ ...look, wearing: [...look.wearing, { item: 'mao-martelo' }] }),
      ...(arrive ? p.gate : this.stand),
      facing: 'right',
    }
    this.figure = new RemoteFigure(p.scene, this.body, performance.now(), CHARACTER_CYCLE.hammer)
    this.path = new NpcWalker(p.map.collision, DANILO_WALK_SPEED_TILES_PER_SECOND)
    if (arrive) {
      this.p.crossGate()
      this.path.setOff([this.stand])
    }
    this.draw()
  }

  get gone() {
    return this.phase === 'gone'
  }
  get busy() {
    return this.phase === 'show' || this.focus
  }
  get leaving() {
    return this.phase === 'leave' || this.phase === 'fade'
  }
  get scaffold() {
    return this.phase === 'show' && !this.revealed ? this.job : null
  }

  private draw() {
    const now = performance.now()
    const hammer = this.phase === 'work' || (this.phase === 'show' && !this.revealed)
    if (hammer) this.body.facing = facingOfTileDelta(this.site.x - this.body.x, this.site.y - this.body.y, 'right')
    this.figure.work(hammer)
    this.figure.take(this.body, now)
    this.figure.draw(now, this.path.walking)
    this.lantern?.follow()
    this.placeLabel()
  }

  private placeLabel() {
    this.label?.placeFoot(this.figure.foot.x, this.figure.foot.y - FARMER_HEAD_ABOVE_FOOT - 10)
  }

  /** His words over his head, but where a room covers the yard he is in. */
  showWords(shown: boolean) {
    this.wordsShown = shown
    this.label?.setAlpha(shown ? 1 : 0)
  }

  /** Says one thing at a time: it takes the place of what he was saying, and goes along with him as he walks. */
  speak(line: string, ms = Infinity) {
    this.hush()
    this.label = new PaperTag(this.p.scene, line, DEPTH.names + 4, 8, 5)
    this.labelMs = ms
    this.placeLabel()
    this.showWords(this.wordsShown)
  }

  private hush() {
    this.label?.destroy()
    this.label = undefined
  }

  finish(job: Build) {
    this.job = job
    this.body.x = this.stand.x
    this.body.y = this.stand.y
    this.path.setOff([])
    this.phase = 'show'
    this.elapsed = 0
    this.hush()
    this.p.closeBubbles()
    const house = this.p.map.pieces.find(({ piece }) => piece === FARM_PIECE.house)!
    const view = finishView(job.what, this.site, house.position)
    this.p.walker().lookAt(view.x, view.y)
    const camera = this.p.scene.cameras.main
    this.zoom = camera.zoom
    // The HUD shares this camera. Keep the push inside the six-pixel safe margin on every display.
    const push = 12 / Math.max(camera.width, camera.height)
    // The full barn spans 358 art pixels, almost the entire narrow view.
    const scale = job.what === BUILD_ID.barn12 ? Math.min(1 + push, camera.width / 370) : 1 + push
    camera.zoomTo(this.zoom * scale, 680, 'Sine.easeInOut')
    this.p.scene.input.on('pointerdown', this.hurry, this)
  }

  private hurry() {
    if (this.phase === 'show') this.elapsed = Math.max(this.elapsed, this.revealed ? 3650 : 640)
    else if (this.focus) {
      this.focus = false
      this.p.walker().recentre()
      this.p.scene.input.off('pointerdown', this.hurry, this)
    }
    this.accelerated = true
  }

  leave(night: boolean) {
    if (this.leaving || this.gone) return
    this.phase = 'leave'
    this.elapsed = 0
    if (night) {
      const { look } = VILLAGE_NPCS.cedinho
      this.figure.lantern({
        ...this.body,
        look: JSON.stringify({ ...look, wearing: [...look.wearing, { item: 'lampiao' }] }),
      })
      this.lantern = new DaniloLantern(this.p.scene, this.figure, this.p.carryLights)
      this.speak('Até amanhã!')
    } else {
      this.p.scene.cameras.main.zoomTo(this.zoom, 460, 'Sine.easeInOut', true)
      this.focus = true
      this.seal?.destroy()
      this.seal = undefined
      this.repairSeal?.destroy()
      this.repairSeal = undefined
      this.hush()
      this.p.walker().track(this.figure.foot)
    }
    this.path.setOff([this.p.exit])
  }

  update(ms: number) {
    if (this.gone) return
    this.elapsed += ms
    this.labelMs -= ms
    if (this.labelMs <= 0) this.hush()
    if (this.phase === 'fade') {
      this.figure.sprite.setAlpha(Math.max(0, 1 - this.elapsed / 300))
      if (this.elapsed >= 300) this.destroy()
      return
    }
    if (this.phase === 'show') {
      // The atelier impact is frame 4, 245 ms into the six-frame swing.
      if (!this.swung && this.elapsed >= 435) {
        this.swung = true
        this.figure.strike()
      }
      if (this.elapsed >= LAST_BLOW_MS && !this.struck) {
        this.struck = true
        this.p.lastBlow(this.job)
      }
      const revealAt = LAST_BLOW_MS + revealOf(this.job.what).dustMs
      if (this.elapsed >= revealAt && !this.revealed) {
        this.revealed = true
        this.p.reveal(this.job)
        this.body.facing = 'down'
        const pt = buildingCentre(this.job.what, this.site)
        if (typeof this.job.what === 'object') {
          const text = repairSealText(this.job.what)
          if (text)
            this.repairSeal = new RepairSeal(
              this.p.scene,
              pt.x,
              pt.y - (this.job.what.repair === 'estufa' ? 112 : 60),
              text,
            )
          this.p.say(repairFinishLine(this.job.what))
        } else {
          const title =
            this.job.what === BUILD_ID.secondGarden
              ? 'Horta 2 pronta'
              : this.job.what === BUILD_ID.workbench
                ? 'Bancada pronta'
                : this.job.what === BUILD_ID.silo
                  ? 'Silo pronto'
                  : isBarnBuildId(this.job.what)
                    ? this.job.what === BUILD_ID.barn4
                      ? 'Celeiro pronto'
                      : 'Celeiro ampliado'
                    : this.job.what === BUILD_ID.coop4
                      ? 'Galinheiro pronto'
                      : 'Galinheiro ampliado'
          this.seal = new PaperTag(this.p.scene, title, DEPTH.names + 2, 10, 6)
          this.seal.placeFoot(pt.x, pt.y - (isBarnBuildId(this.job.what) ? 232 : 170))
          this.seal.setAlpha(1)
          this.p.say(completionLine(this.job.helperNames ?? []))
        }
      }
      this.repairSeal?.update(this.elapsed - revealAt)
      if (this.repairSeal && !this.thanked && this.elapsed >= 3280 && this.job.helperNames?.length) {
        this.thanked = true
        this.p.say(completionLine(this.job.helperNames))
      }
      if (this.elapsed > 3800 || (this.accelerated && this.elapsed > 1450)) this.leave(false)
    } else if (this.path.walking) {
      if (this.path.step(this.body, ms, 'right')) {
        if (this.phase === 'arrive') {
          this.phase = 'work'
          this.elapsed = 0
          this.speak('Deixa com o tio!', GREETING_MS)
        } else {
          this.draw()
          this.p.crossGate()
          this.phase = 'fade'
          this.elapsed = 0
          return
        }
      }
    }
    this.draw()
  }

  destroy() {
    this.p.scene.input.off('pointerdown', this.hurry, this)
    if (this.focus) this.p.walker().recentre()
    this.focus = false
    this.phase = 'gone'
    this.lantern?.destroy()
    this.hush()
    this.seal?.destroy()
    this.repairSeal?.destroy()
    this.figure.destroy()
  }
}
