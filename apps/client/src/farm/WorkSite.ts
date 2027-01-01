import { DURATION_ICON, isDurationCaption } from '../ui/duration'
import { ICONS_KEY } from '../constants/entry'
import { iconFrame } from '../ui/icons'
import {
  atDensity,
  SECOND_GARDEN_SIGN_ID,
  SECOND_BICA_ID,
  BUILD_ID,
  isBarnBuildId,
  isPlacedBuildId,
  buildHours,
  FARM_MSG,
  FARM_REFUSAL,
  HOUR_MS,
  isWorkTime,
  hasFarmRepairSite,
  isHouseRenovation,
  JOB_HELP_MINUTES,
  MINUTE_MS,
  tileToWorld,
  vec2,
  NPC,
  workLeft,
  type Build,
  type BuildHelp,
  type FarmRoomView,
  type RepairId,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import { FARMER_HEAD_ABOVE_FOOT } from '../constants/character'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { HUD_SCENE } from '../constants/entryArt'
import { HUD_FONT_KEY } from '../constants/entry'
import { houseScaffoldFrame, scaffoldFoot, SCAFFOLD } from '../constants/carpentry'
import { repairScaffold } from './repairFinish'
import { Builder, WITH_HIS_HAMMER, type BuilderParts } from './Builder'
import { WorkFinish } from './WorkFinish'
import type { NameNeighbour, NameSurroundings } from '../names/PlayerNames'
import { NpcFigure, type NpcNameContext } from '../npcs/NpcFigure'
import { onRoomMessage } from '../net/onRoomMessage'
import { FramedProgressBar } from '../ui/kit/FramedProgressBar'
import { PaperTag } from '../ui/PaperTag'

export const SITE = {
  gap: atDensity(6),
  offset: 1.17,
  stand: 1.9,
  bubbleLift: atDensity(46),
  rise: atDensity(18),
  thanksMs: 2400,
  riseMs: 1600,
  padX: atDensity(5),
  padY: atDensity(3),
}
const THANKS = 'Valeu!'
/** How long the dust takes to cover a building before the scaffold of its next size takes its place. */
const SCAFFOLD_DUST_MS = 220
type SitePiece = { repair: RepairId; piece: { id: number; position: Vec2 }; image: Phaser.GameObjects.Image }
const isSamePlace = (a: Build | null | undefined, b: Build | null | undefined) =>
  !!a?.place && a.place.x === b?.place?.x && a.place.y === b.place.y

interface SiteParts extends BuilderParts {
  ready: () => boolean
  /** The finished works the owner has not seen yet, oldest first. */
  deliveries: () => readonly Build[]

  scene: Phaser.Scene
  room: Room
  visitor: boolean
  playerId: string
  now: () => number
  impact: (at: Vec2) => void
  say: (text: string, iconId?: string) => void
  /** What Tio needs to know to show his name. */
  npcNames: () => NpcNameContext
  approach: (at: Vec2, arrived: () => void) => void
}

/** A repair is its own work site until a placed scaffold replaces it. All visitors follow the room's clock and job. */
export class WorkSite implements NameNeighbour {
  private pieces: readonly SitePiece[] = []
  private builder?: Builder
  private located(job: Build) {
    const what = job.what
    if (!hasFarmRepairSite(what)) return job
    if (isHouseRenovation(what)) return { ...job, place: this.parts.houseSite().place }
    const piece = this.pieces.find(
      (p) =>
        p.repair === what.repair && (p.piece.id === SECOND_BICA_ID) === ('garden' in what && what.garden === 'second'),
    )
    return piece ? { ...job, place: piece.piece.position } : job
  }

  /**
   * The works that still show as works: the finished ones until their own show, then the one under way. The prior frame
   * stays until the hammer hits, even if the room has already sent the new level.
   */
  get sites(): Build[] {
    const held = this.revealed ? undefined : this.show?.job
    const unseen = [...this.parts.deliveries(), this.job].filter((job) => job?.startedAt !== this.seen)
    const jobs = [held, this.builder?.scaffold, this.waiting, ...unseen].filter((job) => !!job)
    return jobs.filter(({ startedAt }, i) => jobs.findIndex((job) => job.startedAt === startedAt) === i)
  }

  /** The finished work on show, just revealed: it may already be under the next one's scaffold, as a coop that grows. */
  get revealed(): Build | undefined {
    return this.show?.isRevealed ? this.show.job : undefined
  }

  get repairsInProgress() {
    return this.sites.map(({ what }) => what).filter(hasFarmRepairSite)
  }

  /** The show of a finished work with no Tio in it, as he is already at work on another one (Lucas 2027-01-01). */
  private show?: WorkFinish
  /** How long the dust still has to thicken before the next scaffold shows behind it. */
  private dustLeft?: number
  private waiting?: Build
  private seen?: number
  private lastJob?: number
  get busy() {
    return !!this.show || !!this.builder?.busy
  }
  /** Moves Tio and the work on; his name shows by the rule of every NPC, but not over a room or while pieces are moved. */
  update(ms: number, inYard: boolean) {
    this.work(ms, inYard)
    const { parts, builder, tio } = this
    const names = parts.npcNames()
    const isHidden = !inYard || !parts.ready()
    builder?.showName(ms, names, isHidden)
    tio?.showName(ms, names, isHidden)
  }

  /** Out of the yard (`inYard` false) its bar and Tio's words are hidden: they would show over the room. */
  private work(ms: number, inYard: boolean) {
    this.inYard = inYard
    this.bar?.setVisible(inYard && !isSamePlace(this.revealed, this.job))
    this.builder?.showWords(inYard)
    if (!this.parts.ready()) return
    this.playShow(ms)
    const pending = this.parts.deliveries()[0]
    if (pending && pending.startedAt !== this.seen && pending.startedAt !== this.waiting?.startedAt)
      this.waiting = this.located(pending)
    const job = this.waiting
    if (job?.place && !this.busy) {
      this.waiting = undefined
      this.seen = job.startedAt
      this.finish(job)
    }
    const live = this.job
    if (
      !this.builder?.busy &&
      live?.place &&
      (isPlacedBuildId(live.what) || hasFarmRepairSite(live.what)) &&
      live.startedAt !== this.seen
    ) {
      const open = isWorkTime(this.parts.now())
      if (open && (!this.builder || this.builder.gone)) {
        const arrive = this.lastJob !== undefined || this.parts.now() - live.startedAt < 10000
        this.builder = new Builder(this.parts, live, arrive)
      }
      if (!open) this.builder?.leave(true)
      this.lastJob = live.startedAt
    }
    this.builder?.update(ms)
  }

  /** A work is done: Tio finishes it, unless he is already at another one. Then it shows by itself, as he works there. */
  private finish(job: Build): void {
    const isAtAnother = !!this.job && this.job.startedAt !== job.startedAt && this.parts.now() < this.job.readyAt
    const stays = isAtAnother ? this.builder?.job.startedAt === this.job?.startedAt : !this.builder?.leaving
    if (this.builder && !this.builder.gone && !stays) this.builder.destroy()
    if (isAtAnother) {
      this.show = new WorkFinish(this.parts, job, false)
      return
    }
    if (!this.builder || this.builder.gone) this.builder = new Builder(this.parts, job, false)
    this.builder.finish(job)
  }

  /** The next size's scaffold goes up over the work just seen: behind the dust of his first blow, as the work came. */
  private isScaffoldDue(ms: number): boolean {
    if (this.dustLeft === undefined) {
      this.dustLeft = SCAFFOLD_DUST_MS
      this.parts.lastBlow(this.job!)
      return false
    }
    this.dustLeft -= ms
    return this.dustLeft <= 0
  }

  private playShow(ms: number): void {
    if (!this.show) return
    this.show.update(ms)
    const isGrowing = isSamePlace(this.revealed, this.job)
    this.builder?.wait(isGrowing)
    if (!this.show.isOver) return
    if (isGrowing && !this.isScaffoldDue(ms)) return
    this.dustLeft = undefined
    this.builder?.wait(false)
    this.show.close()
    this.show = undefined
    this.parts.walker().recentre()
  }

  private encoded: string | undefined
  private job: Build | null = null
  private tio: NpcFigure | undefined
  private bar: FramedProgressBar | undefined
  private site: Vec2 | undefined
  private inYard = true
  private minute = -1
  constructor(private parts: SiteParts) {
    const off = onRoomMessage<BuildHelp>(parts.room, FARM_MSG.buildHelp, (answer) => this.hear(answer))
    parts.scene.events.once('shutdown', off)
  }

  sync(pieces: readonly SitePiece[]): void {
    this.pieces = pieces
    const encoded = (this.parts.room.state as FarmRoomView).job
    if (this.encoded !== encoded) {
      this.encoded = encoded
      const previous = this.job
      this.job = encoded ? (JSON.parse(encoded) as Build | null) : null
      if (this.job) this.job = this.located(this.job)
      if (
        previous?.place &&
        (isPlacedBuildId(previous.what) || hasFarmRepairSite(previous.what)) &&
        previous.startedAt !== this.job?.startedAt &&
        this.parts.visitor &&
        previous.startedAt !== this.seen
      )
        this.waiting = previous
      this.minute = -1
      // Help changes the clock and helper list without moving the work site or rebaking the figure.
      if (this.job?.startedAt !== previous?.startedAt) this.place(pieces)
    }
    if (!this.job || !this.site || !this.bar) return
    const now = this.parts.now()
    const open = isWorkTime(now)
    if (!isPlacedBuildId(this.job.what) && !hasFarmRepairSite(this.job.what)) this.showTio(open, this.site, now)
    const minute = Math.floor(now / MINUTE_MS)
    if (minute === this.minute) return
    this.minute = minute
    this.bar.setAlpha(open ? 1 : 0.55)
    this.bar.setProgress(1 - workLeft(this.job, now) / (buildHours(this.job.what) * HOUR_MS))
  }

  private place(pieces: readonly SitePiece[]): void {
    const what = this.job?.what
    const piece =
      typeof what === 'object'
        ? pieces.find((p) => p.repair === what.repair && (p.piece.id === SECOND_BICA_ID) === (what.garden === 'second'))
        : undefined
    this.site = this.job?.place ?? piece?.piece.position
    this.tio?.destroy()
    this.tio = undefined
    this.bar?.destroy()
    this.bar = undefined
    this.minute = -1
    if (this.site && this.job) {
      const foot = isPlacedBuildId(what) ? scaffoldFoot(this.site, what) : tileToWorld(this.site.x, this.site.y, vec2())
      const name = isPlacedBuildId(what)
        ? SCAFFOLD[what]
        : what && hasFarmRepairSite(what)
          ? isHouseRenovation(what)
            ? houseScaffoldFrame(this.parts.houseSite())
            : repairScaffold(what)
          : undefined
      const frame = name ? this.parts.scene.textures.getFrame(PIECES_ATLAS_KEY, name) : null
      const height = frame
        ? Math.max(frame.realHeight * frame.pivotY, piece ? piece.image.displayHeight * piece.image.originY : 0)
        : piece
          ? piece.image.displayHeight * piece.image.originY
          : FARMER_HEAD_ABOVE_FOOT
      this.bar = new FramedProgressBar(
        this.parts.scene,
        Math.round(foot.x),
        Math.round(foot.y - height - SITE.gap),
        HUD_SCENE.progress,
        HUD_SCENE.progressFill,
      ).setDepth(DEPTH.names + 1)
    }
  }

  /** The house's scaffold went elsewhere, as the owner moved things about (#201): its bar and Tio go along. */
  relocate(): void {
    if (!this.job) return
    this.job = this.located(this.job)
    this.place(this.pieces)
    this.builder?.destroy()
    this.builder = undefined
  }

  /** The players' names keep off Tio Cedinho's face while he works. */
  appendToNames(around: NameSurroundings): void {
    const tio = this.builder ? this.builder.figure : this.tio
    tio?.appendToNames(around)
  }

  private showTio(open: boolean, site: Vec2, now: number): void {
    if (open && !this.tio) {
      const stance = { x: site.x - SITE.offset, y: site.y + SITE.offset, facing: 'right', moving: false }
      this.tio = new NpcFigure(this.parts.scene, NPC.cedinho, stance, { ...WITH_HIS_HAMMER, now })
      this.tio.put(stance, now)
    } else if (!open && this.tio) {
      this.tio.destroy()
      this.tio = undefined
    }
  }

  get buildIcon() {
    if (this.job?.what === BUILD_ID.secondGarden) return 'cerca'
    if (this.job?.what === BUILD_ID.workbench) return 'desbloqueio-bancada'
    return isBarnBuildId(this.job?.what) ? 'desbloqueio-celeiro' : 'desbloqueio-galinheiro'
  }

  buildCaption(id?: number) {
    const live = this.job
    if (id === SECOND_GARDEN_SIGN_ID && live?.what === BUILD_ID.secondGarden) return this.timeCaption(live)
    const piece = this.parts.map.pieces.find((p) => p.id === id)
    if (
      !piece ||
      !live?.place ||
      !isPlacedBuildId(live.what) ||
      piece.position.x !== live.place.x ||
      piece.position.y !== live.place.y
    )
      return
    return this.timeCaption(live)
  }

  chooseBuild(id?: number) {
    if (!this.buildCaption(id)) return
    if (!this.parts.visitor) {
      const caption = this.timeCaption(this.job!)
      this.parts.say(caption, isDurationCaption(caption) ? DURATION_ICON : undefined)
      return
    }
    this.help()
  }

  caption(id: RepairId, pieceId?: number): string | undefined {
    const job = this.job
    if (
      !job ||
      typeof job.what === 'string' ||
      job.what.repair !== id ||
      (job.what.garden === 'second') !== (pieceId === SECOND_BICA_ID)
    )
      return
    return this.timeCaption(job)
  }
  private timeCaption(job: Build) {
    const now = this.parts.now()
    if (!isWorkTime(now)) return 'Obra - Tio volta às 5h'
    const mins = Math.ceil(workLeft(job, now) / MINUTE_MS)
    const time = mins >= 60 ? Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min' : mins + ' min'
    return 'Obra - ' + time
  }

  choose(id: RepairId, pieceId?: number): boolean {
    const { job, site, parts } = this
    if (!job || !site || !parts.visitor || !this.caption(id, pieceId)) return false
    this.help()
    return true
  }

  private help() {
    const { job, site, parts } = this
    if (!site || !job) return
    if (!isWorkTime(parts.now())) parts.say('O Tio volta às 5h.')
    else if (job.helpers.includes(parts.playerId)) parts.say('Você já ajudou nesta obra.')
    else parts.approach(site, () => parts.room.send(FARM_MSG.helpBuild, { startedAt: job.startedAt }))
  }

  private hear(answer: BuildHelp): void {
    const { scene, say, impact } = this.parts
    if ('refusal' in answer) {
      say(
        answer.refusal === FARM_REFUSAL.alreadyHelped
          ? 'Você já ajudou nesta obra.'
          : answer.refusal === FARM_REFUSAL.workClosed
            ? 'O Tio volta às 5h.'
            : 'Não foi possível ajudar agora.',
      )
      return
    }
    if (answer.startedAt !== this.job?.startedAt || !this.site || !this.bar) return
    impact(this.site)
    const saved = '-' + JOB_HELP_MINUTES + ' min'
    say(answer.name + ' ajudou na obra! ' + saved, DURATION_ICON)
    if (!this.inYard) return
    const label = scene.add
      .bitmapText(this.bar.x, this.bar.y - SITE.gap, HUD_FONT_KEY, saved)
      .setDepth(DEPTH.names + 2)
      .setOrigin(0.5, 1)
    const clock = scene.add
      .image(label.x - label.width / 2 - 2, label.y, ICONS_KEY, iconFrame(scene, DURATION_ICON))
      .setOrigin(1, 1)
      .setDisplaySize(label.height, label.height)
      .setDepth(DEPTH.names + 2)
    scene.tweens.add({
      targets: [label, clock],
      y: label.y - SITE.rise,
      duration: SITE.riseMs,
      onComplete: () => {
        label.destroy()
        clock.destroy()
      },
    })
    this.thank()
  }

  private thank(): void {
    if (this.builder && !this.builder.gone) return this.builder.speak(THANKS, SITE.thanksMs)
    if (!this.tio) return
    const { scene } = this.parts
    const { x, y } = this.tio.foot
    const thanks = new PaperTag(scene, THANKS, DEPTH.names + 2, SITE.padX, SITE.padY)
    thanks.placeFoot(x, y - FARMER_HEAD_ABOVE_FOOT - SITE.gap)
    thanks.setAlpha(1)
    scene.time.delayedCall(SITE.thanksMs, () => thanks.destroy())
  }
}
