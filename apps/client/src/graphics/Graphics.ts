import {
  FIRST_GRAPHICS_LEVEL,
  GRAPHICS_LOOK,
  GRAPHICS_STORAGE_KEY,
  type GraphicsLevel,
  type GraphicsLook,
} from '../constants/graphics'
import { deviceStorage, keepOnDevice } from '../state/deviceStorage'
import { GraphicsJudge } from './GraphicsJudge'
import { readGraphicsRecord } from './graphicsRecord'

/**
 * How much the game draws on this device now. Whatever can be drawn lighter or fuller asks `look` as it draws, so a
 * change of level needs to tell nobody; what has to be made again (the canvas) watches it. The level is kept on the
 * device, as it is the device's and not the player's.
 */
export class Graphics {
  private current: GraphicsLevel = FIRST_GRAPHICS_LEVEL
  private judge: GraphicsJudge | undefined
  private lastFrameAt = 0
  private readonly listeners = new Set<() => void>()

  get level(): GraphicsLevel {
    return this.current
  }

  get look(): GraphicsLook {
    return GRAPHICS_LOOK[this.current]
  }

  /** Once, as the game starts: from the level this device was left at, or for good at the one it is `held` at. */
  start(held?: GraphicsLevel): void {
    if (held) return this.show(held)
    this.judge = new GraphicsJudge(readGraphicsRecord(deviceStorage()?.getItem(GRAPHICS_STORAGE_KEY) ?? null), (kept) =>
      keepOnDevice(GRAPHICS_STORAGE_KEY, JSON.stringify(kept)),
    )
    this.show(this.judge.level)
  }

  /** A map is about to be laid behind the loading hen. */
  mapOpens(): void {
    this.judge?.mapOpens(Date.now())
    if (this.judge) this.show(this.judge.level)
  }

  /**
   * Once a frame of a map on show, `at` its time (ms): what is drawn then is what tells how much the device can.
   * `isBusy`: the player is at something that a change of the picture would disturb.
   */
  sawFrame(at: number, isBusy: boolean): void {
    const { judge } = this
    if (!judge) return
    judge.sawFrame(at - this.lastFrameAt, Date.now(), isBusy)
    this.lastFrameAt = at
    this.show(judge.level)
  }

  /** Calls `listener` on every change of level; returns the way to stop. */
  watch(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private show(level: GraphicsLevel): void {
    if (level === this.current) return
    this.current = level
    for (const listener of this.listeners) listener()
  }
}

/** The page has one game, and so one level. */
export const graphics = new Graphics()
