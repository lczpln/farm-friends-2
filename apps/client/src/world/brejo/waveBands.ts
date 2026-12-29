import { BREJO_EXIT, BREJO_PAD, TILE_HEIGHT } from '@ff2/shared'
import { threshold } from './floodFinish'

export const waveSpan = 128
export const waveHeight = 106
const pivot = 90
const bankY = (BREJO_PAD + BREJO_EXIT.y) * TILE_HEIGHT
const rightY = bankY + (1 + BREJO_PAD) * TILE_HEIGHT

export function bankLimit(x: number) {
  const dx = Math.abs(x - threshold.x)
  const lip = dx <= TILE_HEIGHT ? threshold.y + (TILE_HEIGHT - dx) / 2 : 0
  return Math.max(lip, Math.min(bankY + x / 2, rightY - x / 2))
}

export function bend(x: number, age: number) {
  return Math.round(3 * Math.sin(x / 44 + age / 510) + 2 * Math.sin(x / 79 - age / 670))
}

interface Band {
  x: number
  top: number
  source: number
  width: number
  start: number
  end: number
}

/** Join neighbouring columns as long as the bend, the bank cut and the source pixels agree.
 * The sheet repeats in world coordinates, independently of the camera. Reuse the runs every frame. */
export class WaveBands {
  readonly runs: Band[] = []
  count = 0

  update(left: number, width: number, y: number, age: number) {
    this.count = 0
    const first = Math.floor(left)
    const right = Math.ceil(left + width)
    const offset = Math.round(5 * Math.sin(age / 925))
    let source = (((first - offset) % waveSpan) + waveSpan) % waveSpan
    let last: Band | undefined
    for (let x = first; x < right; x++, source++) {
      if (source === waveSpan) source = 0
      const top = y - pivot + bend(x, age)
      const start = Math.max(0, Math.ceil(Math.abs(x + 0.5) / 2 - top - 0.5))
      const end = Math.min(waveHeight, Math.floor(bankLimit(x + 0.5) - top + 0.5))
      if (end <= start) {
        last = undefined
        continue
      }
      if (last && source && top === last.top && start === last.start && end === last.end) {
        last.width++
        continue
      }
      last = this.runs[this.count] ??= { x, top, source, start, end, width: 1 }
      last.x = x
      last.top = top
      last.source = source
      last.start = start
      last.end = end
      last.width = 1
      this.count++
    }
  }
}
