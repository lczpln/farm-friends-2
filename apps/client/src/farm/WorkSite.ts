import {
  atDensity,
  isCoopBuildId,
  BUILD_ID,
  buildHours,
  FARM_MSG,
  FARM_REFUSAL,
  HOUR_MS,
  isWorkTime,
  JOB_HELP_MINUTES,
  MINUTE_MS,
  tileToWorld,
  vec2,
  VILLAGE_NPCS,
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
import { SCAFFOLD } from '../constants/carpentry'
import { CHARACTER_CYCLE } from '../constants/character'
import { RemoteFigure } from '../net/RemoteFarmers'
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
type SitePiece = { repair: RepairId; piece: { position: Vec2 }; image: Phaser.GameObjects.Image }
interface SiteParts {
  scene: Phaser.Scene
  room: Room
  visitor: boolean
  playerId: string
  now: () => number
  impact: (at: Vec2) => void
  say: (text: string) => void
  approach: (at: Vec2, arrived: () => void) => void
}

/** A repair is its own work site until a placed scaffold replaces it. All visitors follow the room's clock and job. */
export class WorkSite {
  private encoded: string | undefined
  private job: Build | null = null
  private tio: RemoteFigure | undefined
  private bar: FramedProgressBar | undefined
  private site: Vec2 | undefined
  private minute = -1
  constructor(private parts: SiteParts) {
    const off = onRoomMessage<BuildHelp>(parts.room, FARM_MSG.buildHelp, (answer) => this.hear(answer))
    parts.scene.events.once('shutdown', off)
  }

  sync(pieces: readonly SitePiece[]): void {
    const encoded = (this.parts.room.state as FarmRoomView).job
    if (this.encoded !== encoded) {
      this.encoded = encoded
      const previous = this.job
      this.job = encoded ? (JSON.parse(encoded) as Build | null) : null
      this.minute = -1
      // Help changes the clock and helper list without moving the work site or rebaking the figure.
      if (this.job?.startedAt !== previous?.startedAt) this.place(pieces)
    }
    if (!this.job || !this.site || !this.bar) return
    const now = this.parts.now()
    const open = isWorkTime(now)
    this.showTio(open, this.site, now)
    const minute = Math.floor(now / MINUTE_MS)
    if (minute === this.minute) return
    this.minute = minute
    this.bar.setAlpha(open ? 1 : 0.55)
    this.bar.setProgress(1 - workLeft(this.job, now) / (buildHours(this.job.what) * HOUR_MS))
  }

  private place(pieces: readonly SitePiece[]): void {
    const what = this.job?.what
    const piece = typeof what === 'object' ? pieces.find((p) => p.repair === what.repair) : undefined
    this.site = this.job?.place ?? piece?.piece.position
    this.tio?.destroy()
    this.tio = undefined
    this.bar?.destroy()
    this.bar = undefined
    this.minute = -1
    if (this.site && this.job) {
      const foot = tileToWorld(this.site.x, this.site.y, vec2())
      const frame = isCoopBuildId(what) ? this.parts.scene.textures.getFrame(PIECES_ATLAS_KEY, SCAFFOLD[what]) : null
      const height = frame
        ? frame.realHeight * frame.pivotY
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

  private showTio(open: boolean, site: Vec2, now: number): void {
    if (open && !this.tio) {
      const { name, look } = VILLAGE_NPCS.cedinho
      const what = this.job?.what
      const coop = isCoopBuildId(what)
      const front = what === BUILD_ID.silo ? 1.4 : 2.1
      this.tio = new RemoteFigure(
        this.parts.scene,
        {
          name,
          look: JSON.stringify({ ...look, wearing: [...look.wearing, { item: 'mao-martelo' }] }),
          x: site.x - SITE.offset,
          y: site.y + (coop ? front : SITE.offset),
          facing: 'right',
        },
        now,
        CHARACTER_CYCLE.hammer,
      )
      this.tio.hideName()
      this.tio.draw(now, false)
    } else if (!open && this.tio) {
      this.tio.destroy()
      this.tio = undefined
    }
  }

  caption(id: RepairId): string | undefined {
    const job = this.job
    if (!job || typeof job.what === 'string' || job.what.repair !== id) return
    const now = this.parts.now()
    if (!isWorkTime(now)) return 'Obra - Tio volta às 5h'
    const mins = Math.ceil(workLeft(job, now) / MINUTE_MS)
    const time = mins >= 60 ? Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min' : mins + ' min'
    return 'Obra - ' + time
  }

  choose(id: RepairId): boolean {
    const { job, site, parts } = this
    if (!job || !site || !parts.visitor || !this.caption(id)) return false
    if (!isWorkTime(parts.now())) parts.say('O Tio volta às 5h.')
    else if (job.helpers.includes(parts.playerId)) parts.say('Você já ajudou nesta obra.')
    else parts.approach(site, () => parts.room.send(FARM_MSG.helpBuild, { startedAt: job.startedAt }))
    return true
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
    say(answer.name + ' ajudou na obra! ' + saved)
    const label = scene.add
      .bitmapText(this.bar.x, this.bar.y - SITE.gap, HUD_FONT_KEY, saved)
      .setDepth(DEPTH.names + 2)
      .setOrigin(0.5, 1)
    scene.tweens.add({
      targets: label,
      y: label.y - SITE.rise,
      duration: SITE.riseMs,
      onComplete: () => label.destroy(),
    })
    if (this.tio) {
      const thanks = new PaperTag(scene, 'Valeu!', DEPTH.names + 2, SITE.padX, SITE.padY)
      thanks.placeFoot(this.tio.foot.x, this.tio.foot.y - FARMER_HEAD_ABOVE_FOOT - SITE.gap)
      thanks.setAlpha(1)
      scene.time.delayedCall(SITE.thanksMs, () => thanks.destroy())
    }
  }
}
