import { WATER_RINGS } from '../../constants/water'

/** A fishing float on the water (world px). */
export interface WaterFloat {
  x: number
  y: number
  /** A fish has it: its rings come quick and wide. */
  biting: boolean
}

/** A ring on the water now (world px). */
export interface WaterRing {
  x: number
  y: number
  radius: number
  /** 1 = full, 0 = none. */
  strength: number
}

interface RingKind {
  seconds: number
  reachPx: number
  belowPx: number
}

/** Two rings follow each other from every source. */
const HALF_WAY = 0.5
/** Neighbouring jets fall out of step by this share of a ring's life. */
const JET_STEP = 0.37

/** The rings spreading from a float `seconds` into the water's clock. */
export function floatRings({ x, y, biting }: WaterFloat, seconds: number): WaterRing[] {
  const kind = biting ? WATER_RINGS.bite : WATER_RINGS.float
  return [ringAt(x, y, kind, seconds, 0), ringAt(x, y, kind, seconds, HALF_WAY)]
}

/** The rings spreading from where a fountain's jets fall. */
export function jetRings(jets: readonly { x: number; y: number }[], seconds: number): WaterRing[] {
  return jets.flatMap(({ x, y }, i) =>
    [0, HALF_WAY].map((later) => ringAt(x, y, WATER_RINGS.jet, seconds, i * JET_STEP + later)),
  )
}

function ringAt(x: number, y: number, kind: RingKind, seconds: number, phase: number): WaterRing {
  const age = (seconds / kind.seconds + phase) % 1
  return {
    x,
    y: y + kind.belowPx,
    radius: WATER_RINGS.startPx + age * kind.reachPx,
    strength: age < WATER_RINGS.fullShare ? 1 : WATER_RINGS.faint,
  }
}
