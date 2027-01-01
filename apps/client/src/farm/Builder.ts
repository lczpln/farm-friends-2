import {
  BUILD_ID,
  isBarnBuildId,
  isHouseRenovation,
  BUSY_WALK_SPEED,
  NPC,
  NpcBody,
  FOOTPRINT_HALF_SIZE_TILES,
  findPath,
  type Build,
  type HouseWorkSite,
  type Vec2,
} from '@ff2/shared'
import { CHARACTER_CYCLE, FARMER_HEAD_ABOVE_FOOT } from '../constants/character'
import { DEPTH } from '../constants/depth'
import { NpcFigure, type NpcNameContext } from '../npcs/NpcFigure'
import { PaperTag } from '../ui/PaperTag'
import { DaniloLantern, type CarryLights } from './DaniloLantern'
import { HAMMER_IMPACT_MS } from './NextScaffold'
import { LAST_BLOW_MS, WorkFinish, type WorkFinishParts } from './WorkFinish'

export interface BuilderParts extends WorkFinishParts {
  gate: Vec2
  exit: Vec2
  /** Where the farmhouse is worked at (#201): it depends on what stands round it today. */
  houseSite: () => HouseWorkSite
  crossGate: () => void
  carryLights: CarryLights
  impact: (at: Vec2) => void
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
/** When he swings for the last blow, from the start of the show. */
const LAST_SWING_MS = LAST_BLOW_MS - HAMMER_IMPACT_MS

/** Tio Cedinho at work, on the site or beside a repair. */
export const WITH_HIS_HAMMER = { holding: ['mao-martelo'], pose: CHARACTER_CYCLE.hammer }

export class Builder {
  readonly figure: NpcFigure
  private readonly body: NpcBody
  private lantern?: DaniloLantern
  private phase: Phase
  private elapsed = 0
  private show?: WorkFinish
  /** What he says now, over his head, and for how much longer. */
  private label?: PaperTag
  private labelMs = 0
  private wordsShown = true
  private focus = false
  private swung = false
  private isWaiting = false
  private readonly stand: Vec2
  private readonly site: Vec2
  constructor(
    private p: BuilderParts,
    public job: Build,
    arrive: boolean,
  ) {
    this.site = job.place!
    this.stand = edge(p, this.site, job)
    this.phase = arrive ? 'arrive' : 'work'
    const at = arrive ? p.gate : this.stand
    const stance = { x: at.x, y: at.y, facing: 'right', moving: false }
    this.body = new NpcBody(stance, p.map.collision, BUSY_WALK_SPEED, 'right')
    this.figure = new NpcFigure(p.scene, NPC.cedinho, stance, WITH_HIS_HAMMER)
    if (arrive) {
      this.p.crossGate()
      this.body.setOff([this.stand])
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
    return this.phase === 'show' && !this.show?.isRevealed ? this.job : null
  }

  /** He stands by what he is about to make bigger for as long as it is on show, with no scaffold to hammer at yet. */
  wait(isWaiting: boolean) {
    this.isWaiting = isWaiting
  }

  private draw() {
    const hammer = (this.phase === 'work' && !this.isWaiting) || !!this.scaffold
    if (hammer) this.body.face(this.site)
    this.figure.drawn.work(hammer ? CHARACTER_CYCLE.hammer : undefined)
    this.figure.put(this.body.state)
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

  /** His name, but while he says something or finishes the work: his words and the show stand there then. */
  showName(ms: number, context: NpcNameContext, isHidden: boolean) {
    if (!this.gone) this.figure.showName(ms, context, isHidden || !!this.label || this.busy || this.phase === 'fade')
  }

  /** Says one thing at a time: it takes the place of what he was saying, and goes along with him as he walks. */
  speak(line: string, ms = Infinity) {
    this.hush()
    // At once: his words come where the name was.
    this.figure.tag.setAlpha(0)
    this.label = new PaperTag(this.p.scene, line, DEPTH.names + 4, 8, 5)
    this.labelMs = ms
    this.placeLabel()
    this.showWords(this.wordsShown)
  }

  private hush() {
    this.label?.destroy()
    this.label = undefined
  }

  /** The work is done: he gives the last blow, turns to whoever looks, and goes home. */
  finish(job: Build) {
    this.job = job
    this.body.placeAt(this.stand)
    this.phase = 'show'
    this.elapsed = 0
    this.hush()
    this.show = new WorkFinish(this.p, job, true)
  }

  /** A tap while the view goes along with him brings it back to the farmer. */
  private stopFollowing() {
    if (!this.focus) return
    this.focus = false
    this.p.walker().recentre()
    this.p.scene.input.off('pointerdown', this.stopFollowing, this)
  }

  leave(night: boolean) {
    if (this.leaving || this.gone) return
    this.phase = 'leave'
    this.elapsed = 0
    if (night) {
      this.figure.hold('lampiao')
      this.lantern = new DaniloLantern(this.p.scene, this.figure.drawn, this.p.carryLights)
      this.speak('Até amanhã!')
    } else {
      this.show?.close()
      this.focus = true
      this.p.scene.input.on('pointerdown', this.stopFollowing, this)
      this.hush()
      this.p.walker().track(this.figure.foot)
    }
    this.body.setOff([this.p.exit])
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
      this.playShow(ms)
    } else if (this.body.isOnTheWay) {
      if (this.body.walk(ms)) {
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

  private playShow(ms: number) {
    const show = this.show!
    const wasRevealed = show.isRevealed
    show.update(ms)
    if (!this.swung && show.elapsed >= LAST_SWING_MS) {
      this.swung = true
      this.figure.drawn.strike()
    }
    if (show.isRevealed && !wasRevealed) this.body.turnTo('down')
    if (show.isOver) this.leave(false)
  }

  destroy() {
    this.stopFollowing()
    this.phase = 'gone'
    this.lantern?.destroy()
    this.hush()
    this.show?.close()
    this.figure.destroy()
  }
}
