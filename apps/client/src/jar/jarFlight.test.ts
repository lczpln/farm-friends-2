import { JAR_MAX_HOURS } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { HUD_MARGIN, XP_RING } from '../constants/hud'
import { BONUS_BRINGER, JAR_FLIGHT, JAR_LANDING, PORCH_JAR, RING_SITTER } from '../constants/porchJar'
import {
  bringerPoint,
  comesInAt,
  farewellPoint,
  flockOf,
  homePoint,
  homeShare,
  hopsAt,
  landingNote,
  lastLandsAt,
  mannerOf,
  perchOf,
  ringSeat,
  roundPoint,
  type Spot,
} from './jarFlight'

/** Every flock the jar can hold, one an hour. */
const COUNTS = Array.from({ length: JAR_MAX_HOURS }, (_, i) => i + 1)
const FRAME_MS = 1000 / 60
/** The Nível medal where the phone has it. */
const MEDAL = { x: HUD_MARGIN + XP_RING.size / 2, y: HUD_MARGIN + XP_RING.size / 2 }

const between = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y)

describe('the flock', () => {
  it('lands within the same few seconds however many there are', () => {
    const [nine, full] = [lastLandsAt(flockOf(9)), lastLandsAt(flockOf(JAR_MAX_HOURS))]
    expect(nine).toBeLessThan(3500)
    expect(Math.abs(full - nine)).toBeLessThan(150)
  })

  it('takes one or two straight to the ring, with no round of the farmer', () => {
    expect(hopsAt(flockOf(2))).toBeUndefined()
    expect(lastLandsAt(flockOf(2))).toBeLessThan(lastLandsAt(flockOf(3)))
    expect(hopsAt(flockOf(3))).toBeGreaterThan(JAR_FLIGHT.stirMs)
  })

  it('flies from the jar to the ring without a jump, and ends right on it', () => {
    const jar = { x: 300, y: 260 }
    const farmer = { x: 180, y: 400 }
    for (const count of [1, 9, JAR_MAX_HOURS]) {
      const flock = flockOf(count)
      for (const i of [0, count - 1]) {
        const manner = mannerOf(i)
        let last: Spot = jar
        for (let age = 0, share = 0; share < 1; age += FRAME_MS) {
          share = homeShare(age, flock)
          const over = roundPoint(age, { from: jar, rises: true }, farmer, manner, flock)
          const at = homePoint(share, over, MEDAL, manner)
          expect(between(at, last)).toBeLessThan(24)
          last = at
        }
        expect(between(last, MEDAL)).toBeLessThan(0.001)
      }
    }
  })

  it('comes in past the edge the porch is behind when it is out of view', () => {
    const view = { left: 0, right: 360, top: 0, bottom: 740 }
    expect(comesInAt(0, { x: 180, y: 300 }, view)).toBeUndefined()
    for (const i of COUNTS) {
      const { past, scatter } = JAR_FLIGHT.offScreen
      const above = comesInAt(i, { x: 180, y: -900 }, view)!
      expect(above.y).toBeLessThanOrEqual(-past + scatter.y)
      expect(above.y).toBeGreaterThanOrEqual(-past - scatter.y)
      expect(Math.abs(above.x - 180)).toBeLessThanOrEqual(scatter.x)
    }
  })
})

describe('the jar', () => {
  it('shows a dozen by day, the rest inside until they leave, and every firefly by night', () => {
    const shown = (night: boolean) => COUNTS.filter((_, i) => !perchOf(i, night).hidden).length
    expect(shown(false)).toBe(PORCH_JAR.outside)
    expect(shown(true)).toBe(JAR_MAX_HOURS)
  })
})

describe('the landings', () => {
  it('climb a note at a time and always end on the last one, as the last of them lands', () => {
    for (const count of COUNTS) {
      const heard = COUNTS.slice(0, count).map((landed) => landingNote(landed, count, JAR_LANDING.notes))
      expect(heard.at(-1)).toBe(JAR_LANDING.notes.at(-1))
      const notes = heard.filter((note) => note !== undefined)
      expect(notes).toEqual(JAR_LANDING.notes.slice(-count))
    }
  })
})

describe('the one by the ring', () => {
  it('sits on the screen, outside the ring and clear of the energy bar wherever the lime ends', () => {
    for (let rested = 0; rested <= 1; rested += 0.01) {
      const seat = ringSeat(rested, MEDAL)
      expect(Math.min(seat.x, seat.y)).toBeGreaterThanOrEqual(RING_SITTER.margin)
      expect(between(seat, MEDAL)).toBeGreaterThan(XP_RING.bandTo)
      const besideBar = seat.x > MEDAL.x + XP_RING.bandTo && Math.abs(seat.y - MEDAL.y) < XP_RING.size / 4
      expect(besideBar).toBe(false)
    }
  })

  it('flies off the screen as the bonus ends', () => {
    const seat = ringSeat(0.5, MEDAL)
    expect(farewellPoint(0, seat)).toEqual(seat)
    expect(farewellPoint(1, seat).y).toBeLessThan(0)
  })
})

it('brings the bonus from the plant to the corner of its "+XP" on time, and stays there', () => {
  const plant = { x: 100, y: 300 }
  const corner = { x: 160, y: 270 }
  const { sits, bob } = BONUS_BRINGER
  const seat = { x: corner.x + sits.x, y: corner.y + sits.y }
  expect(between(bringerPoint(0, 300, plant, corner, BONUS_BRINGER), plant)).toBeLessThan(BONUS_BRINGER.round.wide)
  for (const age of [300, 450, 900]) {
    expect(between(bringerPoint(age, 300, plant, corner, BONUS_BRINGER), seat)).toBeLessThanOrEqual(bob.px)
  }
})
