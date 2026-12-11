import { CLOCK, ENERGY_PER_SEGMENT, RING_LIGHT_STEPS, XP_RING, XP_RING_COLOURS } from '../../constants/hud'

/** How the energy bar shows `energy` of `max`: its segments, how many are full, and how much of the next one is. */
export interface EnergySegments {
  count: number
  full: number
  /** 0..1 of the segment after the full ones. */
  partial: number
}

export function energySegments(energy: number, max: number): EnergySegments {
  const count = Math.max(1, Math.ceil(max / ENERGY_PER_SEGMENT))
  const clamped = Math.min(Math.max(energy, 0), max)
  const full = Math.min(count, Math.floor(clamped / ENERGY_PER_SEGMENT))
  const partial = full >= count ? 0 : (clamped - full * ENERGY_PER_SEGMENT) / ENERGY_PER_SEGMENT
  return { count, full, partial }
}

/** One segment's place inside the bar's fill: its left edge and width, whole pixels. */
export interface Span {
  x: number
  width: number
}

/** Cuts `width` px into `count` segments `gap` px apart; the pixels left over widen the first segments by one. */
export function segmentSpans(width: number, count: number, gap: number): Span[] {
  const room = width - gap * (count - 1)
  const base = Math.floor(room / count)
  const extra = room - base * count
  const spans: Span[] = []
  let x = 0
  for (let i = 0; i < count; i++) {
    const segment = base + (i < extra ? 1 : 0)
    spans.push({ x, width: segment })
    x += segment + gap
  }
  return spans
}

/** The sun from 6h to 18h (Brasília), the moon the rest of the day. */
export function isDaytime(minuteOfDay: number): boolean {
  return minuteOfDay >= CLOCK.dayFromMinute && minuteOfDay < CLOCK.nightFromMinute
}

/** What one pixel of the XP ring is. */
export type RingPixel = 'none' | 'line' | 'goldLight' | 'gold' | 'goldShade' | 'goldDark' | 'grooveLit' | 'grooveShade'

const FULL_TURN = Math.PI * 2

/**
 * The XP ring, pixel by pixel: a dark line inside and out, and between them a band that is gold from the top
 * clockwise up to `share` of the turn and an empty dark groove after it. Gold is lit towards the upper left (the
 * art's light); the groove is a cut, so its upper left side is in shadow.
 */
export function ringPixel(x: number, y: number, share: number): RingPixel {
  const middle = XP_RING.size / 2
  const dx = x + 0.5 - middle
  const dy = y + 0.5 - middle
  const distance = Math.hypot(dx, dy)
  if (distance < XP_RING.innerLine || distance >= XP_RING.outerLine) return 'none'
  if (distance < XP_RING.bandFrom || distance >= XP_RING.bandTo) return 'line'
  // Outward direction against the light from the upper left: 1 faces the light.
  const light = -(dx + dy) / (distance * Math.SQRT2)
  // Clockwise from the top, 0..1 of the turn.
  const turn = ((Math.atan2(dx, -dy) + FULL_TURN) % FULL_TURN) / FULL_TURN
  if (turn >= share) return light > 0 ? 'grooveShade' : 'grooveLit'
  if (light > RING_LIGHT_STEPS.light) return 'goldLight'
  if (light > RING_LIGHT_STEPS.mid) return 'gold'
  if (light > RING_LIGHT_STEPS.shade) return 'goldShade'
  return 'goldDark'
}

const BYTE = 255
const CHANNELS = 4

/** Paints the XP ring at `share` into RGBA pixels XP_RING.size wide (the medal's ring, or a full one for the level-up). */
export function paintRing(data: Uint8ClampedArray, share: number): void {
  for (let y = 0; y < XP_RING.size; y++) {
    for (let x = 0; x < XP_RING.size; x++) {
      const i = (y * XP_RING.size + x) * CHANNELS
      const kind = ringPixel(x, y, share)
      if (kind === 'none') {
        data[i + 3] = 0
        continue
      }
      const colour = XP_RING_COLOURS[kind]
      data[i] = (colour >> 16) & BYTE
      data[i + 1] = (colour >> 8) & BYTE
      data[i + 2] = colour & BYTE
      data[i + 3] = BYTE
    }
  }
}
