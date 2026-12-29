import type { Facing, Vec2 } from '@ff2/shared'
import { HOOF_EVENT, HORSE_FRONT_SUFFIX, SADDLE_POINT, type HorseCycle } from '../constants/horses'
import type { AsepriteSheet } from '../entities/asepriteSheet'

export interface HorseFrame {
  name: string
  durationMs: number
  /** What of it passes in front of the rider; undefined for a cycle no one rides in. */
  front: string | undefined
  /** Where the rider sits, from the horse's foot (px). */
  saddle: Vec2
  /** A hoof lands on it. */
  hoof: boolean
}

/** What the game reads of a horse's sheet: each cycle's frames, by cycle and facing. */
export class HorseSheetFrames {
  private readonly byTag = new Map<string, HorseFrame[]>()

  constructor(sheet: AsepriteSheet) {
    const { frameTags, points = [], events = [], pivot } = sheet.meta
    const names = Object.keys(sheet.frames)
    const [footX, footY] = pivot ? [pivot.x, pivot.y] : [0, 0]
    const saddles = new Map(points.filter(({ name }) => name === SADDLE_POINT).map((point) => [point.frame, point]))
    const hooves = new Set(events.filter(({ name }) => name === HOOF_EVENT).map(({ frame }) => frame))
    const tags = new Map(frameTags.map((tag) => [tag.name, tag]))
    for (const tag of frameTags) {
      if (tag.name.includes(`${HORSE_FRONT_SUFFIX}-`)) continue
      const front = tags.get(frontTagOf(tag.name))
      const frames: HorseFrame[] = []
      for (let at = tag.from; at <= tag.to; at++) {
        const saddle = saddles.get(at)
        const name = names[at]!
        frames.push({
          name,
          durationMs: sheet.frames[name]!.duration,
          front: front && names[front.from + at - tag.from],
          saddle: saddle ? { x: saddle.x - footX, y: saddle.y - footY } : { x: 0, y: 0 },
          hoof: hooves.has(at),
        })
      }
      this.byTag.set(tag.name, frames)
    }
  }

  of(cycle: HorseCycle, facing: Facing): readonly HorseFrame[] {
    const frames = this.byTag.get(`${cycle}-${facing}`)
    if (!frames) throw new Error(`a horse's sheet has no "${cycle}-${facing}": run pnpm art:export`)
    return frames
  }
}

/** The tag of what passes in front of the rider in a tag: `walk-up-left` has `walk-frente-up-left`. */
function frontTagOf(tag: string): string {
  const cycleEnds = tag.indexOf('-')
  return `${tag.slice(0, cycleEnds)}${HORSE_FRONT_SUFFIX}${tag.slice(cycleEnds)}`
}

const parsed = new WeakMap<AsepriteSheet, HorseSheetFrames>()

/** Read once however many horses wear the sheet. */
export function horseFramesOf(sheet: AsepriteSheet): HorseSheetFrames {
  const known = parsed.get(sheet)
  if (known) return known
  const frames = new HorseSheetFrames(sheet)
  parsed.set(sheet, frames)
  return frames
}
