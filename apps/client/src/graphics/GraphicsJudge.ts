import { GRAPHICS_LEVELS, GRAPHICS_RULES, type GraphicsLevel } from '../constants/graphics'

/** What the device showed of itself, as it is kept for the next time the game opens. */
export interface GraphicsRecord {
  /** The level it plays at. */
  level: GraphicsLevel
  /** The fuller level to go to as the next map opens. */
  next?: GraphicsLevel | undefined
  /** The levels that did not hold or did not help: how many times, and until when they are left alone. */
  failed: Partial<Record<GraphicsLevel, { times: number; until: number }>>
}

interface Trial {
  from: GraphicsLevel
  isFuller: boolean
  /** The frames a second of the level it came from. */
  fps: number
  stretches: number
  total: number
}

const R = GRAPHICS_RULES

/**
 * Finds the level a device plays well at, from nothing but how long its frames take (GRAPHICS_RULES). A browser does not
 * tell how much work is left in a frame: it never draws more than the screen shows, and a phone saving its battery draws
 * thirty a second at any level. So the next level is tried, and it stays only if the frames say so.
 *
 * The player should never see it at work: the game gets fuller only as a map opens, and lighter in the middle of one,
 * never while they are busy unless it can hardly be played.
 */
export class GraphicsJudge {
  private readonly frames: number[] = []
  private lastedMs = 0
  private waitsMs: number = R.settleMs
  /** Stretches in a row that could hardly be played, that were slow, and with room to spare. */
  private tooSlow = 0
  private slow = 0
  private spare = 0
  private trial: Trial | undefined

  /** `keep` is told what to remember for the next time the game opens, as soon as it changes. */
  constructor(
    private readonly kept: GraphicsRecord,
    private readonly keep: (record: GraphicsRecord) => void,
  ) {}

  /** The level to draw now. */
  get level(): GraphicsLevel {
    return this.kept.level
  }

  /** A map is about to be laid behind the loading hen, at `now`. */
  mapOpens(now: number): void {
    const { next, level } = this.kept
    const { trial } = this
    this.startOver(R.settleMs)
    // A lighter level is only worth what it is beside the other one on the same map.
    if (trial && !trial.isFuller) return this.settleOn(trial.from)
    if (!next) return
    // A level that did not help only gives the other one back.
    if (!this.mayTry(level, now)) return this.settleOn(next)
    // Kept as one that failed until it holds: a phone that closes the page over it must not open on it again.
    this.leaveAlone(next, now)
    this.kept.next = undefined
    this.keep(this.kept)
    this.goTo(next)
    this.waitsMs = R.settleMs
    this.trial = { from: level, isFuller: true, fps: 0, stretches: 0, total: 0 }
  }

  /** One more frame took `ms`, at `now`; `isBusy`: the player is at something a change of the picture would disturb. */
  sawFrame(ms: number, now: number, isBusy: boolean): void {
    if (ms > R.awayMs) return this.startOver(R.settleMs)
    if (this.waitsMs > 0) {
      this.waitsMs -= ms
      return
    }
    this.frames.push(ms)
    this.lastedMs += ms
    if (this.lastedMs < R.stretchMs) return
    const fps = fpsOf(this.frames)
    this.startOver(0)
    this.tooSlow = fps < R.tooSlowFps ? this.tooSlow + 1 : 0
    const lighter = this.beside(-1)
    if (lighter && this.tooSlow >= R.tooSlowStretches) {
      if (!this.trial?.isFuller) this.leaveAlone(this.level, now)
      return this.settleOn(lighter)
    }
    if (isBusy) return
    if (this.trial?.isFuller) this.judgeFuller(this.trial, fps)
    else if (this.trial) this.judgeLighter(this.trial, fps, now)
    else this.judge(fps, now)
  }

  private judge(fps: number, now: number): void {
    this.slow = fps < R.slowFps ? this.slow + 1 : 0
    this.spare = fps >= R.spareFps ? this.spare + 1 : 0
    const lighter = this.beside(-1)
    // At a level that did not help, waiting to be given the other back, one more step down would help no more.
    if (lighter && this.slow >= R.slowStretches && this.mayTry(lighter, now) && this.mayTry(this.level, now)) {
      this.trial = { from: this.level, isFuller: false, fps, stretches: 0, total: 0 }
      return this.goTo(lighter)
    }
    const fuller = this.beside(1)
    if (!fuller || fuller === this.kept.next || this.spare < R.spareStretches || !this.mayTry(fuller, now)) return
    this.kept.next = fuller
    this.keep(this.kept)
  }

  private judgeFuller(trial: Trial, fps: number): void {
    if (fps < R.holdsFps) return this.settleOn(trial.from)
    trial.stretches += 1
    if (trial.stretches < R.trialStretches) return
    delete this.kept.failed[this.level]
    this.settleOn(this.level)
  }

  private judgeLighter(trial: Trial, fps: number, now: number): void {
    trial.stretches += 1
    trial.total += fps
    if (trial.stretches < R.trialStretches) return
    if (trial.total / trial.stretches >= trial.fps * R.worthIt) {
      this.leaveAlone(trial.from, now)
      return this.settleOn(this.level)
    }
    this.leaveAlone(this.level, now)
    this.kept.next = trial.from
    this.settleOn(this.level)
  }

  private mayTry(level: GraphicsLevel, now: number): boolean {
    return now >= (this.kept.failed[level]?.until ?? 0)
  }

  private settleOn(level: GraphicsLevel): void {
    this.trial = undefined
    if (level !== this.level) this.goTo(level)
    this.keep(this.kept)
  }

  private goTo(level: GraphicsLevel): void {
    this.kept.level = level
    this.kept.next = undefined
    this.tooSlow = 0
    this.slow = 0
    this.spare = 0
    this.waitsMs = R.changeSettleMs
  }

  private leaveAlone(level: GraphicsLevel, now: number): void {
    const times = (this.kept.failed[level]?.times ?? 0) + 1
    const until = now + Math.min(R.retryMostMs, R.retryMs * 2 ** (times - 1))
    this.kept.failed[level] = { times, until }
  }

  /** The stretch under way counts for nothing; the next one starts in `waitMs`. */
  private startOver(waitMs: number): void {
    this.frames.length = 0
    this.lastedMs = 0
    this.waitsMs = waitMs
  }

  private beside(step: number): GraphicsLevel | undefined {
    return GRAPHICS_LEVELS[GRAPHICS_LEVELS.indexOf(this.level) + step]
  }
}

/** Frames a second of a stretch, its slowest frames left out. */
function fpsOf(frames: readonly number[]): number {
  const counted = [...frames].sort((a, b) => a - b).slice(0, Math.ceil(frames.length * (1 - R.hitchShare)))
  return (1000 * counted.length) / counted.reduce((sum, ms) => sum + ms, 0)
}
