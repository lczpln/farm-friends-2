/**
 * The weather model's constants, in one place (#300). Names follow the prototype's `K`
 * (docs/design/prototypes/clima-mapa.html). `WEATHER_CONSTANTS` holds the owner's approved sky of 2026-12-16 (#301);
 * `PROTOTYPE_CONSTANTS` holds the values that reproduce the prototype's first model. Rain is never scripted: change a
 * number only with the owner, because the yearly baseline was tuned on exactly these.
 */
export interface WeatherConstants {
  /** Evaporation from water, trees and soil. */
  ev: number
  /** Transpiration from tree cover (the trees are the main source of the rain's moisture). */
  tr: number
  /** Base moisture coming in from the sea, its seasonal swing and its random pulse. */
  qxB: number
  qxA: number
  qxN: number
  /** Multiplies all moisture coming in from the sea. */
  qm: number
  /** Share of the sea's moisture mixed in per hour. */
  rx: number
  /** Moisture that enters at the grid edge on the wind. */
  inflow: number
  /** Base wind to the west, and how much faster the wind aloft carries clouds. */
  u0: number
  uUp: number
  /** Breeze from cold to warm cells, and diffusion of humidity and cloud. */
  wb: number
  dif: number
  /** Rising air: afternoon heat, mixing, slopes, fronts, tree cover (`fl`) and water (`rw`). */
  wt: number
  mix: number
  wo: number
  wf: number
  fl: number
  rw: number
  /** How warm the ground must be over the air aloft before the air rises. */
  stab: number
  /** Base temperature: added °C, °C lost per unit of elevation, and the swing with the season. */
  tb: number
  ec: number
  sa: number
  /** Multiplies the sun's heating. */
  sh: number
  /** Cloud coming in at the east edge (scaled by season). */
  cin: number
  /** Cloud evaporation aloft, the cloud needed before rain falls, and the rain rate. */
  ce: number
  thr: number
  rk: number
  /** Share of falling rain that evaporates below the cloud in dry air. */
  virga: number
  /** Fronts: birth rate, speed, how far one travels, width, wind turn and cold behind it. */
  fr0: number
  fs: number
  fd: number
  fw: number
  fcool: number
  fv: number
  /** Moisture a front pulls in from the south. */
  cfq: number
  /** Birth weights by season: a base, a winter weight and a summer weight. */
  fw0: number
  fwW: number
  fwS: number
  /** Dew: the least condensation at night that counts as dew; frost: the temperature at or below which it freezes. */
  dwT: number
  frostT: number
  /** Rain mode: 0 keeps the prototype's rain, 1 turns the condensation rain on. */
  cv: number
  /** Front field above which a cell rains steadily as a front. */
  fF: number
  /** Instability a storm needs. */
  sI: number
  /** Moist air is more unstable: its weight and the reference humidity. */
  kq: number
  qref: number
  /** The cloud a storm needs: `pt = thr * max(pmin, bh - kw * w - kI * I)`. */
  bh: number
  kI: number
  kw: number
  pmin: number
  /** A storm rains `min(c, max(0, c - thr * bl) * rkS * dt)` and ends under `rmin` mm/h. */
  rkS: number
  bl: number
  rmin: number
  /** After rain the air settles (`kst`, decaying with `tst` hours). */
  kst: number
  tst: number
  /** Rain dries the air (`kdq`) and the air aloft (`kdu`). */
  kdq: number
  kdu: number
  /** Extra rising air while a storm lasts. After the beta; keep 0. */
  ws: number
}

/** The prototype's first model: every term added in #300 at the value that keeps the old behaviour. */
export const PROTOTYPE_CONSTANTS: Readonly<WeatherConstants> = Object.freeze({
  ev: 1.81332,
  tr: 2.02552,
  qxB: 8.0176,
  qxA: 5.44958,
  qxN: 4.0,
  qm: 1,
  rx: 0.00081,
  inflow: 0.45429,
  u0: 0.45,
  uUp: 1.6,
  wb: 0.08,
  dif: 0.08,
  wt: 0.01354,
  mix: 0.00281,
  wo: 0.13725,
  wf: 0.31791,
  fl: 3.39342,
  rw: 0,
  stab: 12.40835,
  tb: 0,
  ec: 8,
  sa: 1,
  sh: 1,
  cin: 0,
  ce: 0.38372,
  thr: 0.98593,
  rk: 0.36917,
  virga: 0.5758,
  fr0: 0.01065,
  fs: 0.3,
  fd: 14.0,
  fw: 1.6,
  fcool: 0.5,
  fv: 0.6,
  cfq: 24.87264,
  fw0: 0.25,
  fwW: 0.75,
  fwS: 0,
  dwT: 0.182,
  frostT: 3.0,
  cv: 0,
  fF: Infinity,
  sI: 12.40835,
  kq: 0,
  qref: 16,
  bh: 2,
  kI: 0,
  kw: 0,
  pmin: 1,
  rkS: 0.6,
  bl: 0.3,
  rmin: 0,
  kst: 0,
  tst: 30,
  kdq: 0,
  kdu: 0,
  ws: 0,
})

/** The approved sky of the beta (owner, 2026-12-16, #301). Anything not listed keeps the prototype's value. */
export const WEATHER_CONSTANTS: Readonly<WeatherConstants> = Object.freeze({
  ...PROTOTYPE_CONSTANTS,
  qxB: 6.81496,
  qm: 1.4,
  tb: 4.344,
  sh: 1.123,
  sa: 1.562,
  ec: 6.296,
  cin: 0.232,
  rw: 4.619,
  wf: 0.251,
  wo: 0.048,
  stab: 12.191,
  thr: 0.995,
  tr: 6,
  fd: 25,
  fw0: 0.3,
  fwW: 0.1,
  fwS: 0.6,
  cv: 1,
  fF: 0.1,
  sI: 8,
  kq: 1.5,
  qref: 16,
  bh: 1.7,
  kI: 0.15,
  kw: 0,
  pmin: 1,
  rkS: 0.6,
  bl: 0.3,
  rmin: 1,
  kst: 0.5,
  tst: 30,
  kdq: 0.02,
  kdu: 0.01,
  ws: 0,
})

/** The model is tuned for a fixed one hour sub-step; the server steps it every game hour and interpolates. */
export const WEATHER_STEP_HOURS = 1
/** The sun: rises at 6h, sets at 18h (Brasília hour). */
export const SUN_RISE_HOUR = 6
export const SUN_DAY_HOURS = 12
/** The season factor swings 20 % around 1, with its summer peak at this day of the year (21 December). */
export const SEASON_SWING = 0.2
export const SEASON_PEAK_DAY = 355
export const DAYS_PER_YEAR = 365
