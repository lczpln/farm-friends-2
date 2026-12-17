/** One sky cell's state. Static facts (elevation, water, starting cover) come from the world map (#299), not from here. */
export interface WeatherCell {
  /** Ground temperature (°C) and temperature aloft. */
  T: number
  Tu: number
  /** Humidity at the ground and aloft. */
  q: number
  qu: number
  /** Cloud water, and the share of it that is loaded (0 to 1). */
  c: number
  cc: number
  /** Soil moisture 0 to 1. */
  s: number
  /** Wind (cells per hour, east and south). */
  u: number
  v: number
  /** Front field and the cold left behind fronts. */
  F: number
  cold: number
  /** Rising air this step, and the air settled by recent rain (`st`). */
  w: number
  st: number
  /** Tree cover now. A held cell never grows back by itself. */
  f: number
  held: boolean
  /** In a storm (condensation rain), and which one. */
  storm: boolean
  stormId: number
  /** Cloud base in metres. */
  base: number
  /** What fell this step (mm), the same as a rate in mm/h at a one hour step. */
  rainMm: number
  /** This step's dew, fog and frost. */
  dew: boolean
  fog: boolean
  frost: boolean
}

/** A cold front: a wavy line born in the south-west that crosses the map and fades. */
export interface WeatherFront {
  /** How far it has travelled, its strength now and at birth, its wave phase and its slope. */
  p: number
  s: number
  s0: number
  ph: number
  sl: number
}

export interface WeatherState {
  /** One entry per world cell, row by row (index = y * WORLD_COLS + x). */
  cells: WeatherCell[]
  fronts: WeatherFront[]
  /** Slow random swing of the sea's moisture. */
  pulse: number
  /** The model's own random generator (xorshift), so a step is a pure function of the state. */
  rng: number
  /** Storms started so far; the next storm's id. */
  stormCount: number
}

/** The real calendar at a step: whole days since the year's start (any year; the season is periodic) and the Brasília hour. */
export interface WeatherCalendar {
  day: number
  hour: number
}
