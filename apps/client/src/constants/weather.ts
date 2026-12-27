import { atDensity, VISIBLE_RAIN_MM, FOG_SHARE, FROST_SHARE, type SkyReading } from '@ff2/shared'

/**
 * The weather on screen (#304): what the server's sky (#300, `FARM_MSG.sky`) looks like over a place.
 * Looks only: nothing here wets a plot or reaches the server. Art from atelier (#308): art/effects chuva-gota,
 * chuva-respingo, poca-*, geada, orvalho, neblina.
 */

/** Debug builds only: `?tempo=chuva|tempestade|neblina|geada` draws that sky on the client and nothing else. */
export const WEATHER_QUERY = 'tempo'

/** The sky in words, as the HUD (#306) and the debug option name it. */
export type WeatherKind = 'limpo' | 'poucas-nuvens' | 'nublado' | 'chuva' | 'tempestade' | 'neblina' | 'geada'

/** How a reading is named: the first that holds wins, in this order (storm, rain, frost, fog, cloud). */
export const WEATHER_KIND = {
  /** A storm share over this, raining, is a storm. */
  stormShare: 0.5,
  /** mm/h from which it rains on screen (the soil takes rain from 0.5 mm, RAIN_WETS_FROM_MM). */
  rainFromMm: VISIBLE_RAIN_MM,
  frostShare: FROST_SHARE,
  fogShare: FOG_SHARE,
  /** Loaded cloud share from which the sky is cloudy, and from which a few clouds show. */
  cloudyFrom: 0.6,
  fewCloudsFrom: 0.25,
} as const

/** Rain rate bands (mm/h): light under `medium`, heavy from `heavy`; drops grow longer and more with the rate. */
export const RAIN_RATE = { medium: 2, heavy: 6 } as const

/**
 * Raindrops over the screen: a pool of sprites falling in screen space, their count by the rain rate up to `max` at
 * `fullAtMm`, each one frame of the chuva-gota strip (1 short, 2 medium, 3 long). They fall `fallPx` screen px a
 * second; in wind they lean (the slanted strip, flipped for wind to the west) and drift `leanShare` of their fall sideways.
 * They fill the view and `marginPx` around it, so no drop is ever seen coming in or wrapping to the other side.
 */
export const RAIN_DROPS = {
  max: 480,
  fullAtMm: 8,
  /** Below this many drops a light rain still shows some. */
  min: 80,
  fallPx: atDensity(260),
  fallVary: 0.25,
  /** World px of rain kept past each side of the view: more than the longest drop. */
  marginPx: atDensity(24),
  /** A landing drop falls about this far (world px, half as much more or less), and comes in over `fadeInMs`. */
  landAfterPx: atDensity(150),
  fadeInMs: 90,
  /** Wind (km/h) from which drops lean. */
  leanFromKmh: 12,
  leanShare: 0.5,
  /** Frames of the strip by band: light, medium, heavy. */
  frameByBand: [1, 2, 3],
  /** Each drop is one frame shorter, the band's or one longer (critic r1: 2-3 lengths at once). */
  lengthSteps: [-1, 0, 0, 1],
} as const

/**
 * Depth in the rain: the drops share these layers in turn. Far ones are shorter, fainter and slower and land with a
 * splash; near ones are longer, quicker and fall past the view.
 */
export const RAIN_LAYERS = [
  { speed: 0.95, alpha: 0.5, lengthStep: -1, lands: true },
  { speed: 1.25, alpha: 0.7, lengthStep: 0, lands: true },
  { speed: 1.7, alpha: 0.9, lengthStep: 1, lands: false },
] as const

/** Splashes where drops land: one landing in `perDrops` leaves one (pool `pool`). */
export const RAIN_SPLASHES = { perDrops: 4, pool: 40, alpha: 0.8 } as const

/**
 * Puddles on paths after rain: up to `max` in the map, fading over `dryMs` (#304 default 2 h). Never on plots: rain
 * shows there as the wet tone.
 */
export const PUDDLES = {
  max: 14,
  /** Rain rate (mm/h) from which puddles form. */
  formFromMm: RAIN_RATE.medium,
  dryMs: 2 * 60 * 60 * 1000,
} as const

/** Rain reaching the farm darkens the plots one by one in a random sweep over this long (#304). */
export const WET_SWEEP_MS = 3000

/**
 * The light under clouds: the hour's colour is multiplied by this grey as the sky loads (cloud share 0..1), more in
 * rain, most in a storm. Cool, never black (critic step 3: shade stays alive).
 */
export const CLOUD_LIGHT = {
  colour: 0x8a92a6,
  /** Share of the way to the grey at full cloud, in rain and in a storm. */
  cloud: 0.35,
  rain: 0.55,
  storm: 0.75,
  /** A new sky eases in over this long (the server's sky moves once a game hour). */
  easeMs: 8000,
} as const

/**
 * How much of the moon the clouds hide at night (0..1), by how far they grey the day (0..1, of a storm's): bent by this
 * power, as a grey sky that leaves the day bright already hides most of the moon.
 */
export const MOON_COVER_CURVE = 0.6

/**
 * A storm by day has a light of its own over the clouds' (Lucas 2026-12-24): dark blue, no sun to cast crisp shadows,
 * and the houses lit. Of the storm and the hour the darker light wins, so a stormy night is no darker than any night.
 */
export const STORM_LIGHT = {
  colour: 0x7482a6,
  /** How far windows and lamps are lit in the middle of the day (1 = as at night). */
  lamps: 0.35,
  /** Share of their strength the sun's shadows keep. */
  sunShadow: 0.3,
} as const

/** Cloud shadows over the ground: how many of the drifting clouds show and how dark, by the cloud share. */
export const CLOUD_SHADOWS = {
  /** Share of the clouds shown under a clear sky (a few always drift by day, beauty pass step 3). */
  clearShare: 0.4,
  /** Their opacity scale under a clear sky and under a full one. */
  clearAlpha: 0.8,
  fullAlpha: 1.4,
  /** Drift in world px per second per km/h of wind; at least the calm drift of CLOUD_SHADOW.velocity. */
  pxPerKmh: atDensity(0.9),
} as const

/** Grass, crowns and leaves move more in wind: sway speed and leaves by wind (km/h), from calm to `fullKmh`. */
export const WIND_SWAY = {
  calmKmh: 6,
  fullKmh: 40,
  /** Sway animation speed at full wind (1 = the drawn loop), and in a storm's gusts. */
  fullSpeed: 2.2,
  stormSpeed: 3,
  /** Leaves fall this many times as often at full wind. */
  fullLeaves: 4,
} as const

/**
 * A storm's lightning. Each strike has a distance (0 overhead, 1 far): light, bolt, thunder and shake all follow it.
 * The light jumps up, dips, jumps again and dies away; only strikes nearer than `boltWithin` show their bolt.
 */
export const LIGHTNING = {
  /** Added over the view: more blue than red, so the flash reads cold over any hour's warm light (critic r2). */
  colour: 0x98b0ff,
  /** Peak opacity of the light overhead (by day, and at night), and far away. */
  nearAlpha: 0.45,
  nearNightAlpha: 0.55,
  farAlpha: 0.22,
  /** The light over time: [ms, share of the peak], straight lines between. */
  curve: [
    [0, 1],
    [70, 0.75],
    [120, 0.12],
    [170, 0.9],
    [260, 0.4],
    [650, 0],
  ],
  /** The bolt goes with the second pulse, long before the light has died away (critic r1). */
  boltEndsMs: 260,
  /** Reduced motion: one soft swell, no flicker, no bolt, no shake. */
  calmCurve: [
    [0, 0],
    [250, 0.4],
    [900, 0],
  ],
  everyMs: { min: 7000, max: 22_000 },
  /** A storm one walks towards (the trail) is heard this soon after coming near. */
  approachMs: { min: 1200, max: 4000 },
  boltWithin: 0.35,
  /** Near thunder shakes the view as it arrives. */
  shakeMs: 260,
  shakePx: atDensity(1),
} as const

/** The bolt of a near strike: a jagged line of square art pixels from over the view to the ground, with branches. */
export const BOLT = {
  core: 0xffffff,
  glow: 0x9db8ff,
  glowAlpha: 0.35,
  corePx: atDensity(1),
  glowPx: atDensity(3),
  /** It breaks every so many px, swinging up to `swingPx` each side. */
  stepPx: atDensity(9),
  swingPx: atDensity(7),
  /** Chance of a branch at each break; it lasts 2 or 3 breaks, thin and wilder than the trunk. */
  branchChance: 0.16,
  branchSteps: { min: 2, max: 3 },
  branchPx: 1,
  /** The low flat glow where it meets the ground. */
  footWidthPx: atDensity(7),
  footHeightPx: atDensity(3),
  /** Where it may land: shares of the view from its middle and its top, on `tries` throws; none good = only the light. */
  landAside: 0.44,
  landDown: { min: 0.2, max: 0.85 },
  tries: 60,
  /** Open ground only: this far (tiles) from any piece's foot and from anybody. */
  pieceTiles: 1.5,
  peopleTiles: 4,
  /** Pieces lower than this (tufts, twigs) do not count. */
  lowPiecePx: atDensity(12),
  /** The room a person takes, world px: no part of a bolt crosses it. */
  personPx: { halfWidth: atDensity(24), height: atDensity(34) },
} as const

/** Fog at dawn: bands of the neblina strip lying low over the ground, gone by mid-morning. */
export const FOG = {
  /** Wide bands over the view at once (critic r1: two or three, wide and slow). */
  bandsInView: 3,
  alpha: 0.4,
  /** A band over the middle of the view keeps this share of its alpha, rising to all of it at the view's edge, so the
   * farmer and what is around them read through the fog (critic r1). */
  centreShare: 0.35,
  /** A pale wash over the whole view under the bands: fog takes the contrast away, not only the ground. */
  hazeColour: 0xe4e6e2,
  hazeAlpha: 0.22,
  /** Brasília minutes: full until `fullUntil`, gone at `goneAt` (mid-morning). */
  fullUntil: 7 * 60,
  goneAt: 9 * 60 + 30,
  /** Drift in world px per second per km/h of wind. */
  pxPerKmh: atDensity(0.15),
} as const

/** The weather sends the crops a new frost share only when the melt advances. */
export const RIME_CHANGE = 'rime-change'
export const FROST = {
  alpha: 0.75,
  /** Rime lies in patches on grass: a smooth noise over cells this wide... */
  patchCells: 6,
  /** ...frosts a grass cell whose frostiness (noise, plus the shade by a standing piece) is at least this. */
  patchFrom: 0.6,
  /** Shade at the foot of a tree or fence (within this many cells of a piece's foot) adds this frostiness. */
  shadeCells: 1,
  /** Pieces (by name start) whose shade keeps the rime: trees, bushes, fences, buildings. */
  shadeOf: ['arvore', 'pinheiro', 'arbusto', 'cerca', 'casa', 'celeiro'],
  shadeBonus: 0.5,
  /** Share of the melt one cell takes to fade once its turn comes: the thin, sunny patches go first, the shade last. */
  meltSpan: 0.3,
  meltFrom: 7 * 60,
  meltUntil: 9 * 60,
} as const

/** Dew: a faint glint on the plots at dawn (pool of glints over the plots in view). */
export const DEW = {
  pool: 16,
  alpha: 0.8,
  from: 4 * 60 + 30,
  fullFrom: 5 * 60 + 30,
  until: 8 * 60,
} as const

/** The debug skies of `?tempo=` (debug builds only): drawn on the client, never sent anywhere. */
export const DEBUG_SKIES: Record<string, Omit<SkyReading, 'temperature' | 'humidity'>> = {
  limpo: { rainMm: 0, cloud: 0, windU: 1, windV: 0, fog: 0, storm: 0, dew: 0, frost: 0 },
  nublado: { rainMm: 0, cloud: 1, windU: 1, windV: 0, fog: 0, storm: 0, dew: 0, frost: 0 },
  chuva: { rainMm: 3, cloud: 0.9, windU: 1.5, windV: 0.5, fog: 0, storm: 0, dew: 0, frost: 0 },
  tempestade: { rainMm: 14, cloud: 1, windU: 7, windV: 2, fog: 0, storm: 1, dew: 0, frost: 0 },
  neblina: { rainMm: 0, cloud: 0.3, windU: 0.3, windV: 0, fog: 1, storm: 0, dew: 1, frost: 0 },
  geada: { rainMm: 0, cloud: 0.05, windU: 0.2, windV: 0, fog: 0, storm: 0, dew: 0, frost: 1 },
}

/** The minute of the day a `?tempo=` sky shows when no `?hora=` is given: fog and frost at dawn, rain at midday. */
export const DEBUG_SKY_MINUTE: Record<string, number> = { neblina: 6 * 60 + 30, geada: 7 * 60 }

/** Texture keys of the weather drawn in code. */
export const WEATHER_TEXTURE = { flash: 'tempo-clarao' } as const

/** The weather's sound loops (#309, audio/clima.cx.js), mixed by `weatherMix`. */
export const WEATHER_LOOP = {
  lightRain: 'chuva_fraca_loop',
  heavyRain: 'chuva_forte_loop',
  roofRain: 'chuva_telhado_loop',
  lightWind: 'vento_fraco_loop',
  strongWind: 'vento_forte_loop',
  frogs: 'sapos_loop',
} as const
export type WeatherLoopId = (typeof WEATHER_LOOP)[keyof typeof WEATHER_LOOP]

/** The weather's one-shots (#309, #305): thunder after a flash, a storm-felled tree's crack and its trunk's thud. */
export const WEATHER_SOUND = {
  thunderNear: 'trovao_perto',
  thunderFar: 'trovao_longe',
  treeCracks: 'arvore_estala',
  trunkLands: 'tronco_baque',
} as const

/**
 * How the weather sounds (#309): loops follow the rain rate (mm/h) and the wind (km/h), each easing to its level over
 * `fadeMs`; the rain on the roof only near the farmhouse; frogs at night while it rains and up to `frogsAfterRainMs`
 * after; the place's ambience ducks under heavy rain; thunder comes a random while after a flash, near when soon.
 */
export const WEATHER_AUDIO = {
  fadeMs: 3000,
  /** Light rain rises from the rain on screen to full at `lightFullMm`; heavy rain takes over from medium to heavy. */
  lightFullMm: 1,
  heavyFromMm: RAIN_RATE.medium,
  heavyFullMm: RAIN_RATE.heavy,
  /** Under heavy rain the light loop keeps this share (the heavy one carries it). */
  lightUnderHeavy: 0.3,
  /** Light wind from calm air to `lightWindFullKmh`; strong wind from `strongWindFromKmh` to `strongWindFullKmh`. */
  lightWindFromKmh: WIND_SWAY.calmKmh,
  lightWindFullKmh: 15,
  strongWindFromKmh: 20,
  strongWindFullKmh: WIND_SWAY.fullKmh,
  /** Rain on the roof (the farmhouse's foot, tiles): full within `roofFullTiles`, gone at `roofGoneTiles` (#309 default 6). */
  roofFullTiles: 3,
  roofGoneTiles: 6,
  /** #309 default: frogs sing until 2 h after the last rain, at night only. */
  frogsAfterRainMs: 2 * 60 * 60 * 1000,
  /** The place's ambience at full heavy rain keeps this share of its volume. */
  ambienceUnderHeavyRain: 0.4,
  /** Thunder comes this long after a flash; sooner than `nearUnderMs` it is near (crack and all), later it is far and softer. */
  thunderDelayMs: { min: 300, max: 5000 },
  nearUnderMs: 1500,
  /**
   * Thunder's volume over its bus, overhead and at the longest delay (over 1: heard over the rain). Far thunder is the near one lowered
   * `farSemitones`, without its crack (`farSkipS`) and swelling in: `trovao_longe` alone sits under 300 Hz, which a
   * phone's speaker cannot play, so it only adds its weight beneath.
   */
  nearThunderGain: 1.5,
  farthestThunderGain: 1.4,
  farSemitones: -4,
  farSkipS: 0.12,
  farSwellMs: 350,
  /** No two thunders alike: each is up to this many semitones higher or lower. */
  thunderVarySemitones: 2,
  /** Rain and wind drop to this share as thunder comes and rise again over `thunderCoverMs`, so it is heard over them. */
  underThunder: 0.45,
  thunderDropMs: 120,
  thunderCoverMs: 3500,
} as const
