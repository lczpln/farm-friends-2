import { WORLD_COLS, WORLD_ROWS, type WorldCell } from '../world'
import { dewPoint, nextRng, rngUnit, saturation } from './weatherMath'
import {
  DAYS_PER_YEAR,
  SEASON_PEAK_DAY,
  SEASON_SWING,
  SUN_DAY_HOURS,
  SUN_RISE_HOUR,
  WEATHER_CONSTANTS,
  type WeatherConstants,
} from './weatherConstants'
import type { WeatherCalendar, WeatherCell, WeatherFront, WeatherState } from './weatherTypes'

const GW = WORLD_COLS
const GH = WORLD_ROWS
const N = GW * GH

/** Metres of cloud base per degree between temperature and dew point. */
const CLOUD_BASE_M_PER_DEGREE = 125
/** Tree cover regrowth per hour, towards the cell's own cover. */
const TREE_REGROWTH = 0.0004
const TREE_REGROWTH_FLOOR = 0.02

/** A new world at 1 January: everything neutral, the trees at the map's own cover, the cloud empty. */
export function createWeatherState(world: readonly WorldCell[], seed = 3): WeatherState {
  return {
    cells: world.map((cell) => ({
      T: 22,
      Tu: 12,
      q: 10,
      qu: 6,
      c: 0,
      cc: 0,
      s: 0.5,
      u: 0,
      v: 0,
      F: 0,
      cold: 0,
      w: 0,
      st: 0,
      f: cell.f0,
      held: false,
      storm: false,
      stormId: 0,
      base: 0,
      rainMm: 0,
      dew: false,
      fog: false,
      frost: false,
    })),
    fronts: [],
    pulse: 0,
    rng: seed >>> 0 || 1,
    stormCount: 0,
  }
}

/** A deep copy: a step never changes its input. */
export function cloneWeatherState(state: WeatherState): WeatherState {
  return {
    cells: state.cells.map((cell) => ({ ...cell })),
    fronts: state.fronts.map((front) => ({ ...front })),
    pulse: state.pulse,
    rng: state.rng,
    stormCount: state.stormCount,
  }
}

/** The season factor: 1.2 at the summer peak, 0.8 at the winter's. */
export function seasonFactor(day: number): number {
  return 1 + SEASON_SWING * Math.cos((2 * Math.PI * (day - SEASON_PEAK_DAY)) / DAYS_PER_YEAR)
}

/** How high the sun stands, 0 at night to 1 at noon. */
export function sunHeight(hour: number): number {
  return Math.max(0, Math.sin((Math.PI * (hour - SUN_RISE_HOUR)) / SUN_DAY_HOURS))
}

type CellKey = 'q' | 'qu' | 'c'

/**
 * One step of the sky over the whole grid: a pure function (same state, same calendar, same result), ported from the
 * map prototype with the terms of #300. `dtHours` is 1 in the game (the tuning step). Nothing here schedules rain: it
 * falls only when a cloud loads past its point.
 */
export function stepWeather(
  input: WeatherState,
  dtHours: number,
  world: readonly WorldCell[],
  calendar: WeatherCalendar,
  K: WeatherConstants = WEATHER_CONSTANTS,
): WeatherState {
  const state = cloneWeatherState(input)
  const { cells, fronts } = state
  const dt = dtHours
  let rng = state.rng
  const rnd = (): number => {
    rng = nextRng(rng)
    return rngUnit(rng)
  }
  const at = (x: number, y: number): WeatherCell =>
    cells[Math.max(0, Math.min(GH - 1, y)) * GW + Math.max(0, Math.min(GW - 1, x))] as WeatherCell
  const staticAt = (x: number, y: number): WorldCell =>
    world[Math.max(0, Math.min(GH - 1, y)) * GW + Math.max(0, Math.min(GW - 1, x))] as WorldCell
  const sample = (key: CellKey, px: number, py: number): number => {
    const x = Math.max(0, Math.min(GW - 1, px))
    const y = Math.max(0, Math.min(GH - 1, py))
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = x - x0
    const fy = y - y0
    return (
      at(x0, y0)[key] * (1 - fx) * (1 - fy) +
      at(x0 + 1, y0)[key] * fx * (1 - fy) +
      at(x0, y0 + 1)[key] * (1 - fx) * fy +
      at(x0 + 1, y0 + 1)[key] * fx * fy
    )
  }
  const sampleElevation = (px: number, py: number): number => {
    const x = Math.max(0, Math.min(GW - 1, px))
    const y = Math.max(0, Math.min(GH - 1, py))
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = x - x0
    const fy = y - y0
    return (
      staticAt(x0, y0).elevation * (1 - fx) * (1 - fy) +
      staticAt(x0 + 1, y0).elevation * fx * (1 - fy) +
      staticAt(x0, y0 + 1).elevation * (1 - fx) * fy +
      staticAt(x0 + 1, y0 + 1).elevation * fx * fy
    )
  }

  const S = seasonFactor(calendar.day)
  const sun = sunHeight(calendar.hour)
  const win = Math.max(0, (1 - S) / SEASON_SWING)
  const sum = Math.max(0, (S - 1) / SEASON_SWING)
  const seasonLean = (S - 1) / SEASON_SWING

  state.pulse += dt * (-state.pulse / 96) + Math.sqrt(dt) * 0.1 * (rnd() * 2 - 1)
  const qx = K.qm * (K.qxB + K.qxA * seasonLean + K.qxN * state.pulse)

  // Fronts: born in the south-west, they travel, fade and leave.
  if (rnd() < K.fr0 * (K.fw0 + K.fwW * win + K.fwS * sum) * dt) {
    const s0 = 0.6 + 0.7 * rnd()
    const ph = rnd() * 6
    const sl = (rnd() - 0.3) * 0.25
    fronts.push({ p: 0, s: 0, s0, ph, sl })
  }
  for (const f of fronts) {
    f.p += K.fs * dt
    f.s = f.s0 * Math.exp(-f.p / K.fd)
  }
  for (let i = fronts.length - 1; i >= 0; i--) {
    const f = fronts[i] as WeatherFront
    if (f.p > GH + 6 || f.s < 0.05) fronts.splice(i, 1)
  }
  const frontY = (f: WeatherFront, x: number): number =>
    GH + 1 - f.p + 1.6 * Math.sin(x * 0.28 + f.ph) + (x - GW / 2) * f.sl

  // Wind and front field per cell, read from the temperatures of the last step.
  for (let i = 0; i < N; i++) {
    const c = cells[i] as WeatherCell
    const wc = world[i] as WorldCell
    let F = 0
    let cold = 0
    for (const f of fronts) {
      const dy = wc.y - frontY(f, wc.x)
      F += f.s * Math.exp(-((dy / K.fw) ** 2))
      if (dy > 0) cold += f.s * Math.exp(-dy / 6)
    }
    c.F = F
    c.cold = cold
    const dTx = (at(wc.x + 1, wc.y).T - at(wc.x - 1, wc.y).T) / 2
    const dTy = (at(wc.x, wc.y + 1).T - at(wc.x, wc.y - 1).T) / 2
    let u = -K.u0 * (1 + 0.4 * seasonLean) * (1 - Math.min(0.8, cold)) + K.wb * dTx
    let v = K.wb * dTy - K.fv * (F + cold * 0.5)
    const de = (staticAt(wc.x + 1, wc.y).elevation - staticAt(wc.x - 1, wc.y).elevation) / 2
    const dn = (staticAt(wc.x, wc.y + 1).elevation - staticAt(wc.x, wc.y - 1).elevation) / 2
    const into = u * de + v * dn
    if (into > 0) {
      u -= de * into * 1.2
      v -= dn * into * 1.2
    }
    const speed = 1 - 0.4 * wc.elevation
    c.u = u * speed
    c.v = v * speed
  }

  // Each cell: temperature, humidity, uplift, condensation, rain, dew.
  for (let i = 0; i < N; i++) {
    const c = cells[i] as WeatherCell
    const wc = world[i] as WorldCell
    const cc = Math.min(1, c.c / K.thr)
    c.cc = cc
    const Tb = 11 + K.tb - K.ec * wc.elevation + 4 * K.sa * (S - 1) * 5
    c.T +=
      dt *
      (2.3 * K.sh * sun * S * (1 - 0.6 * cc) -
        0.12 * (c.T - Tb) * (1 - 0.45 * cc) -
        (sun ? 0 : 0.25 * (1 - cc) * (1 - Math.min(1, c.q / 12))) -
        K.fcool * c.cold * 0.3)
    const TuE = Tb - 6 + 2 * wc.elevation
    c.Tu += dt * 0.06 * (TuE - c.Tu)
    let Q = saturation(c.T)
    const rh = c.q / Q
    const source = wc.water + K.tr * c.f * (0.5 + 0.5 * Math.min(1, c.s * 1.6)) + 0.4 * c.s * (1 - c.f)
    const evaporated = K.ev * source * Math.max(0, 1 - rh) * (0.25 + sun) * dt
    c.q += evaporated
    if (wc.water < 0.5) c.s = Math.max(0, c.s - evaporated * 0.012)
    c.T -= evaporated * 0.6
    c.q += K.rx * (qx - c.q) * dt
    c.qu += K.rx * (qx * 0.55 - c.qu) * dt

    // Uplift: afternoon heat (stronger over trees and water), slopes, fronts, and the storm's own draught.
    const upwindElevation = sampleElevation(wc.x - c.u, wc.y - c.v)
    const w =
      Math.min(
        0.5,
        K.wt *
          (1 + K.fl * c.f + K.rw * wc.water) *
          Math.max(0, c.T - c.Tu - K.stab - c.st) *
          sun *
          (0.6 + 0.8 * rnd()) +
          K.wo * Math.max(0, wc.elevation - upwindElevation) * Math.hypot(c.u, c.v) * 3 +
          K.wf * c.F,
      ) + (c.storm ? K.ws : 0)
    const flux = (w + K.mix) * dt * (c.q - c.qu)
    c.q -= flux
    c.qu += flux
    c.w = w

    // Condensation aloft.
    const Qu = saturation(c.Tu)
    if (c.qu > Qu) {
      const x = (c.qu - Qu) * 0.7
      c.qu -= x
      c.c += x
      c.Tu += x * 0.8
    } else if (c.c > 0) {
      const e = Math.min(c.c, K.ce * (1 - c.qu / Qu) * c.c * dt * (1 + 2 * (1 - w * 2)))
      c.c -= e
      c.qu += e
    }

    // Rain: a front rains steadily; away from fronts a storm starts when the cloud passes its point.
    let rain = 0
    const underFront = K.cv === 1 && c.F > K.fF
    if (K.cv === 1 && !underFront) {
      const I = Math.max(0, c.T - c.Tu - K.sI - c.st + K.kq * (c.q - K.qref))
      const startAt = K.thr * Math.max(K.pmin, K.bh - K.kw * w - K.kI * I)
      const stormRain = (): number => Math.min(c.c, Math.max(0, c.c - K.thr * K.bl) * K.rkS * dt)
      if (!c.storm && c.c > startAt) {
        c.storm = true
        c.stormId = ++state.stormCount
      }
      if (c.storm) {
        const R = stormRain()
        rain = R
        if (c.c - R <= K.thr * K.bl * 1.02 || (4 * R) / dt < K.rmin || (K.ws > 0 && I <= 0)) c.storm = false
      }
    } else {
      if (underFront) c.storm = false
      if (c.c > K.thr) rain = (c.c - K.thr * 0.45) * K.rk * dt
    }
    let mm = 0
    if (rain > 0) {
      c.c -= rain
      Q = saturation(c.T)
      const evaporatedBelow = rain * K.virga * Math.max(0, 1 - c.q / Q)
      c.q += evaporatedBelow
      c.T -= evaporatedBelow * 0.6
      const reached = rain - evaporatedBelow
      c.s = Math.min(1, c.s + reached * 0.06)
      c.T -= reached * 0.4
      mm = reached * 4
    }
    c.rainMm = mm
    if (rain > 0 && K.cv === 1) {
      c.st += K.kst * mm
      c.q -= Math.min(0.3 * c.q, K.kdq * mm)
      c.qu *= 1 - Math.min(0.5, K.kdu * mm)
    }
    c.st *= Math.exp(-dt / K.tst)

    // Surface condensation: dew at night, fog.
    Q = saturation(c.T)
    c.fog = false
    c.dew = false
    if (c.q > Q) {
      const x = (c.q - Q) * 0.7
      c.q -= x
      c.T += x * 0.5
      if (!sun && x > K.dwT) {
        c.dew = true
        c.s = Math.min(1, c.s + x * 0.01)
      }
      if (x > 0.25) c.fog = true
    }
    c.base = Math.max(0, CLOUD_BASE_M_PER_DEGREE * (c.T - dewPoint(c.q)))
    c.frost = c.T <= K.frostT && cc < 0.3 && !sun
    if (!c.held) c.f = Math.min(wc.f0, c.f + TREE_REGROWTH * dt * (wc.f0 - c.f + TREE_REGROWTH_FLOOR))
  }

  // Advection: the ground humidity with the ground wind; the humidity and cloud aloft with the faster wind aloft.
  const A = new Float64Array(N)
  const B = new Float64Array(N)
  const C = new Float64Array(N)
  for (let i = 0; i < N; i++) {
    const c = cells[i] as WeatherCell
    const wc = world[i] as WorldCell
    const sx = wc.x - c.u * dt
    const sy = wc.y - c.v * dt
    const ux = wc.x - c.u * K.uUp * dt
    const uy = wc.y - c.v * K.uUp * dt
    A[i] =
      sx > GW - 1
        ? c.q + (qx - c.q) * K.inflow
        : sy > GH - 1
          ? c.q + (qx + K.cfq * c.F - c.q) * K.inflow
          : sample('q', sx, sy)
    B[i] = ux > GW - 1 ? c.qu + (qx * 0.55 - c.qu) * K.inflow : sample('qu', ux, uy)
    C[i] = ux > GW - 1 ? Math.max(c.c * 0.6, K.cin * (0.5 + 0.5 * S)) : sample('c', ux, uy)
  }
  for (let i = 0; i < N; i++) {
    const c = cells[i] as WeatherCell
    c.q = A[i] as number
    c.qu = B[i] as number
    c.c = C[i] as number
  }
  for (const key of ['q', 'qu', 'c'] as const) {
    for (let i = 0; i < N; i++) {
      const wc = world[i] as WorldCell
      const own = (cells[i] as WeatherCell)[key]
      const around =
        (at(wc.x - 1, wc.y)[key] + at(wc.x + 1, wc.y)[key] + at(wc.x, wc.y - 1)[key] + at(wc.x, wc.y + 1)[key]) / 4
      A[i] = own + K.dif * dt * (around - own)
    }
    for (let i = 0; i < N; i++) (cells[i] as WeatherCell)[key] = A[i] as number
  }

  state.rng = rng
  return state
}
