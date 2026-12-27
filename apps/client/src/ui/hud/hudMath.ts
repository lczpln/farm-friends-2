import { HOUR_MS, MINUTE_MS, OVEN, levelSpan, type LevelProgress, type PlayerDoc } from '@ff2/shared'
import { CLOCK, ENERGY_PER_SEGMENT, RESTED_RING, RING_LIGHT_STEPS, XP_RING, XP_RING_COLOURS } from '../../constants/hud'
import { AREA_SLOT } from '../../constants/workArea'

/**
 * How the energy bar shows `energy` of `max`: its segments, how many are full, and how much of the next one is. A bar
 * that is not a whole number of segments (the bar grows 5 every 5 Níveis) ends in a short segment holding the rest.
 */
export interface EnergySegments {
  count: number
  full: number
  /** 0..1 of the segment after the full ones. */
  partial: number
  /** The last segment's size as a share of a whole one, 0..1. */
  lastShare: number
}

export function energySegments(energy: number, max: number): EnergySegments {
  const count = Math.max(1, Math.ceil(max / ENERGY_PER_SEGMENT))
  const lastHolds = max - (count - 1) * ENERGY_PER_SEGMENT
  const clamped = Math.min(Math.max(energy, 0), max)
  const full = Math.min(count - 1, Math.floor(clamped / ENERGY_PER_SEGMENT)) + (clamped >= max ? 1 : 0)
  const holds = full === count - 1 ? lastHolds : ENERGY_PER_SEGMENT
  const partial = full >= count ? 0 : (clamped - full * ENERGY_PER_SEGMENT) / holds
  return { count, full, partial, lastShare: lastHolds / ENERGY_PER_SEGMENT }
}

/**
 * Where the fan of work areas starts (its first slot's middle): over `centreX`, or moved left as a whole when its last
 * slot would come nearer to `rightX` than the slots stand to each other.
 */
export function fanFirstX(slots: number, centreX: number, rightX: number): number {
  const { fanStep, size } = AREA_SLOT
  const reach = (slots - 1) * fanStep
  const lastX = Math.min(centreX + reach / 2, rightX - (fanStep - size) - size / 2)
  return lastX - reach
}

/** One segment's place inside the bar's fill: its left edge and width, whole pixels. */
export interface Span {
  x: number
  width: number
}

/**
 * Cuts `width` px into `count` segments `gap` px apart, the last one `lastShare` of a whole one; the pixels left
 * over widen the first segments by one.
 */
export function segmentSpans(width: number, count: number, gap: number, lastShare = 1): Span[] {
  const room = width - gap * (count - 1)
  const lastWidth = count === 1 ? room : Math.round((room / (count - 1 + lastShare)) * lastShare)
  const evenRoom = room - lastWidth
  const even = count - 1
  const base = even > 0 ? Math.floor(evenRoom / even) : 0
  const extra = evenRoom - base * even
  const spans: Span[] = []
  let x = 0
  for (let i = 0; i < count; i++) {
    const segment = i === even ? lastWidth : base + (i < extra ? 1 : 0)
    spans.push({ x, width: segment })
    x += segment + gap
  }
  return spans
}

/** The sun from 6h to 18h (Brasília), the moon the rest of the day. */
export function isDaytime(minuteOfDay: number): boolean {
  return minuteOfDay >= CLOCK.dayFromMinute && minuteOfDay < CLOCK.nightFromMinute
}

/** What the XP ring shows: the gold's end and the rested lime's end (#143), each 0..1 of the level. */
export interface RingFill {
  share: number
  rested: number
}

/** What one pixel of the XP ring is. */
export type RingPixel =
  | 'none'
  | 'line'
  | 'goldLight'
  | 'gold'
  | 'goldShade'
  | 'goldDark'
  | 'restedLight'
  | 'rested'
  | 'restedShade'
  | 'restedDark'
  | 'grooveLit'
  | 'grooveShade'

/** Where the rested pool reaches on the ring (#143): from the XP had, 0..1 of the level; past its end the ring is full. */
export function restedReach(progress: Pick<LevelProgress, 'level' | 'xp' | 'restedXp'>): number {
  return Math.min(1, Math.max(0, (progress.xp + progress.restedXp) / levelSpan(progress.level)))
}

/** The pixels of one lit stretch of the ring, from lit to dark. */
const GOLD_TONES = ['goldLight', 'gold', 'goldShade', 'goldDark'] as const
const RESTED_TONES = ['restedLight', 'rested', 'restedShade', 'restedDark'] as const

/** A lit stretch's tone (0 lit .. 3 dark) for a pixel whose outward direction meets the light by `light`. */
function litTone(light: number): 0 | 1 | 2 | 3 {
  if (light > RING_LIGHT_STEPS.light) return 0
  if (light > RING_LIGHT_STEPS.mid) return 1
  if (light > RING_LIGHT_STEPS.shade) return 2
  return 3
}

type RingShape = { size: number; innerLine: number; bandFrom: number; bandTo: number; outerLine: number }

/** One visible step per minute, matching the countdown shown when tapped. */
export function mealClock({ lastMeal, satisfiedUntil }: Pick<PlayerDoc, 'lastMeal' | 'satisfiedUntil'>, now: number) {
  if (!lastMeal || now >= satisfiedUntil) return null
  const remaining = satisfiedUntil - now
  const minutes = Math.ceil(remaining / MINUTE_MS)
  return { product: lastMeal, remaining, share: Math.min(1, (minutes * MINUTE_MS) / (OVEN.satietyHours * HOUR_MS)) }
}

const FULL_TURN = Math.PI * 2

/** The point `radius` px from a ring's `centre`, `turn` (0..1) of the way round it, clockwise from the top. */
export function ringPoint(centre: { x: number; y: number }, turn: number, radius: number): { x: number; y: number } {
  const angle = turn * FULL_TURN
  return { x: centre.x + Math.sin(angle) * radius, y: centre.y - Math.cos(angle) * radius }
}

/**
 * The XP ring, pixel by pixel: a dark line inside and out, and between them a band that is gold from the top
 * clockwise up to `share` of the turn, lime from there up to `restedTo` (the rested pool, #143) and an empty dark
 * groove after it. Gold and lime are lit towards the upper left (the art's light); the groove is a cut, so its upper
 * left side is in shadow. A dark line parts the gold from the lime (critic r1: the two are close in value, and the same
 * to some colour-blind eyes).
 */
export function ringPixel(
  x: number,
  y: number,
  share: number,
  restedTo: number = share,
  shape: RingShape = XP_RING,
): RingPixel {
  const middle = shape.size / 2
  const dx = x + 0.5 - middle
  const dy = y + 0.5 - middle
  const distance = Math.hypot(dx, dy)
  if (distance < shape.innerLine || distance >= shape.outerLine) return 'none'
  if (distance < shape.bandFrom || distance >= shape.bandTo) return 'line'
  // Outward direction against the light from the upper left: 1 faces the light.
  const light = -(dx + dy) / (distance * Math.SQRT2)
  // Clockwise from the top, 0..1 of the turn.
  const turn = ((Math.atan2(dx, -dy) + FULL_TURN) % FULL_TURN) / FULL_TURN
  if (turn < share) return GOLD_TONES[litTone(light)]
  if (turn < restedTo) {
    const pastGold = (turn - share) * FULL_TURN * distance
    if (share > 0 && pastGold < RESTED_RING.dividerPx) return 'line'
    return RESTED_TONES[litTone(light)]
  }
  return light > 0 ? 'grooveShade' : 'grooveLit'
}

const BYTE = 255
const CHANNELS = 4

/**
 * Paints the XP ring at `share`, rested lime up to `restedTo`, into RGBA pixels shape.size wide (the medal's ring,
 * or a full one for the level-up).
 */
export function paintRing(
  data: Uint8ClampedArray,
  share: number,
  restedTo: number = share,
  shape: RingShape = XP_RING,
): void {
  for (let y = 0; y < shape.size; y++) {
    for (let x = 0; x < shape.size; x++) {
      const i = (y * shape.size + x) * CHANNELS
      const kind = ringPixel(x, y, share, restedTo, shape)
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
