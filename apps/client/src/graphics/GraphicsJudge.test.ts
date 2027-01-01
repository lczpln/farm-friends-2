import { describe, expect, it } from 'vitest'
import { GRAPHICS_RULES, type GraphicsLevel } from '../constants/graphics'
import { GraphicsJudge, type GraphicsRecord } from './GraphicsJudge'

const MINUTE_MS = 60_000

/** A device that draws each level at so many frames a second, playing since `now`. */
class Device {
  now = 0
  readonly seen: GraphicsLevel[] = []
  kept: GraphicsRecord | undefined
  private judge: GraphicsJudge

  constructor(
    public fps: Record<GraphicsLevel, number>,
    private record: GraphicsRecord = { level: 'high', failed: {} },
  ) {
    this.judge = this.open()
  }

  /** Opens the game again, from what it kept. */
  open(): GraphicsJudge {
    this.judge = new GraphicsJudge(structuredClone(this.kept ?? this.record), (record) => {
      this.kept = structuredClone(record)
    })
    return this.judge
  }

  get level(): GraphicsLevel {
    return this.judge.level
  }

  play(ms: number, isBusy = false): this {
    for (const until = this.now + ms; this.now < until;) this.draw(1000 / this.fps[this.level], isBusy)
    return this
  }

  /** So many minutes, going to another map after each. */
  travel(minutes: number): this {
    for (let n = 0; n < minutes; n++) {
      this.play(MINUTE_MS)
      this.judge.mapOpens(this.now)
      this.draw(4000)
    }
    return this
  }

  draw(ms: number, isBusy = false): void {
    this.now += ms
    this.judge.sawFrame(ms, this.now, isBusy)
    if (this.seen.at(-1) !== this.level) this.seen.push(this.level)
  }
}

describe('GraphicsJudge', () => {
  it('goes down, whatever the player is at, until the game is over 24 frames a second', () => {
    const phone = new Device({ low: 31, medium: 22, high: 12, ultra: 5 })
    expect(phone.play(15_000, true).level).toBe('low')
    expect(phone.seen).toEqual(['high', 'medium', 'low'])
    expect(phone.kept?.level).toBe('low')
  })

  it('goes up to all a strong phone draws, only as a map opens, and stays there', () => {
    const phone = new Device({ low: 60, medium: 60, high: 60, ultra: 60 }, { level: 'medium', failed: {} })
    expect(phone.play(20 * MINUTE_MS).seen).toEqual(['medium'])
    expect(phone.travel(30).seen).toEqual(['medium', 'high', 'ultra'])
  })

  it('goes up as the game opens again, where it stayed on one map', () => {
    const phone = new Device({ low: 60, medium: 60, high: 60, ultra: 60 })
    phone
      .play(5 * MINUTE_MS)
      .open()
      .mapOpens(phone.now)
    expect(phone.level).toBe('ultra')
  })

  it('takes a level back that does not hold, and waits twice as long each time before it is tried again', () => {
    const phone = new Device({ low: 60, medium: 60, high: 60, ultra: 38 })
    expect(phone.travel(5 * 60).seen).toEqual(['high', 'ultra', 'high'])
    phone.open()
    const tries = [5, 6, 6].map((hours) => phone.travel(hours * 60).seen.filter((l) => l === 'ultra').length)
    expect(tries).toEqual([2, 2, 3])
  })

  it('does not open again on a level that closed the page as it was tried', () => {
    const phone = new Device({ low: 60, medium: 60, high: 60, ultra: 60 }).play(MINUTE_MS)
    phone.open().mapOpens(phone.now)
    expect(phone.level).toBe('ultra')
    phone.open().mapOpens(phone.now)
    expect(phone.play(5 * MINUTE_MS).travel(5).level).toBe('high')
  })

  it('keeps a lighter level where it makes a game that lags clearly smoother, once the player is free', () => {
    const phone = new Device({ low: 60, medium: 58, high: 36, ultra: 15 })
    expect(phone.play(5 * MINUTE_MS, true).seen).toEqual(['high'])
    expect(phone.travel(60).seen).toEqual(['high', 'medium'])
  })

  it('tries a lighter level once where it changes nothing (a phone saving its battery), and gives the other back', () => {
    const phone = new Device({ low: 30, medium: 30, high: 30, ultra: 30 })
    expect(phone.play(10 * MINUTE_MS).seen).toEqual(['high', 'medium'])
    expect(phone.travel(5 * 60).seen).toEqual(['high', 'medium', 'high'])
  })

  it('goes down when a phone that held its level gets hot', () => {
    const phone = new Device({ low: 60, medium: 60, high: 60, ultra: 60 }).travel(5)
    phone.fps = { low: 60, medium: 60, high: 57, ultra: 21 }
    expect(phone.play(MINUTE_MS).level).toBe('high')
  })

  it('does not take a map loading, a page that was hidden or a hitch for a slow device', () => {
    const phone = new Device({ low: 60, medium: 60, high: 52, ultra: 20 })
    for (let n = 0; n < 50; n++) {
      phone.draw(GRAPHICS_RULES.awayMs * 4)
      // The first frames after it are slow, as all is made anew.
      for (let k = 0; k < 20; k++) phone.draw(100)
      phone.play(3000)
      phone.draw(300)
      phone.play(3000)
    }
    expect(phone.seen).toEqual(['high'])
  })
})
