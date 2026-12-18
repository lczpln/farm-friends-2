import {
  HOUR_MS,
  INSTRUMENT_NIVEL,
  WEATHER_INSTRUMENT,
  WEATHER_INSTRUMENTS,
  type EpochMs,
  type SkyReading,
  type WeatherGauges,
  type WeatherInstrument,
} from '@ff2/shared'
import { CALM_WIND_KMH, WEATHER_TEXT } from '../../constants/hud'
import { weatherKindOf, windKmh, windOnScreen } from '../../world/weatherLook'

/** One text line of the panel: a label at the left and its value at the right. */
export interface WeatherText {
  label: string
  value: string
}

/** One instrument's place on the panel: its icon, and its lines, or a locked line naming it and its Nível. */
export interface InstrumentLine {
  instrument: WeatherInstrument
  locked: boolean
  texts: WeatherText[]
}

/** What the panel reads: what stands on the farm, the sky of now and the gauges the server read. */
export interface WeatherPanelInput {
  have: ReadonlySet<WeatherInstrument>
  sky: SkyReading | undefined
  gauges: WeatherGauges | undefined
  now: EpochMs
}

const T = WEATHER_TEXT
/** Under this many mm a rain total shows a decimal, so a drizzle never reads as nothing. */
const MM_DECIMALS_BELOW = 10

/** The panel's lines, top to bottom: every instrument, the ones the farm lacks locked with the Nível that opens them. */
export function weatherLines(input: WeatherPanelInput): InstrumentLine[] {
  return WEATHER_INSTRUMENTS.map((instrument) =>
    input.have.has(instrument)
      ? { instrument, locked: false, texts: readingsOf(instrument, input) }
      : { instrument, locked: true, texts: [{ label: T.instrument[instrument], value: lockedValue(instrument) }] },
  )
}

function lockedValue(instrument: WeatherInstrument): string {
  return instrument === WEATHER_INSTRUMENT.thermometer ? '' : T.locked(INSTRUMENT_NIVEL[instrument])
}

function readingsOf(instrument: WeatherInstrument, { sky, gauges, now }: WeatherPanelInput): WeatherText[] {
  switch (instrument) {
    case WEATHER_INSTRUMENT.thermometer:
      return [
        sky
          ? { label: T.sky[weatherKindOf(sky)], value: T.celsius(Math.round(sky.temperature)) }
          : { label: T.sky.limpo, value: T.unknown },
      ]
    case WEATHER_INSTRUMENT.vane:
      return [{ label: T.wind, value: sky ? windText(sky) : T.unknown }]
    case WEATHER_INSTRUMENT.barometer:
      return [{ label: T.rainChance, value: maybe(gauges?.rainChance, (share) => T.percent(roundTo10(share * 100))) }]
    case WEATHER_INSTRUMENT.rainGauge:
      return [
        { label: T.rainToday, value: maybe(gauges?.rainTodayMm, mmText) },
        { label: T.rainWeek, value: maybe(gauges?.rainWeekMm, mmText) },
      ]
    case WEATHER_INSTRUMENT.hygrometer:
      return [
        { label: T.humidity, value: sky ? T.percent(Math.round(sky.humidity * 100)) : T.unknown },
        { label: T.wetFor, value: maybe(gauges?.wetUntil, (until) => T.hours(Math.round((until - now) / HOUR_MS))) },
      ]
  }
}

function maybe<V>(value: V | undefined, show: (value: V) => string): string {
  return value === undefined ? T.unknown : show(value)
}

const roundTo10 = (percent: number): number => Math.round(percent / 10) * 10

function mmText(mm: number): string {
  if (mm >= MM_DECIMALS_BELOW || mm === 0) return T.mm(Math.round(mm))
  return T.mm(Number(mm.toFixed(1))).replace('.', ',')
}

/** The wind as an arrow the way it blows on the screen and its speed, or calm. */
export function windText(sky: SkyReading): string {
  const kmh = Math.round(windKmh(sky))
  if (kmh < CALM_WIND_KMH) return T.calm
  return `${arrowOf(windOnScreen(sky))} ${T.kmh(kmh)}`
}

function arrowOf({ x, y }: { x: number; y: number }): string {
  if (Math.abs(x) >= Math.abs(y)) return x >= 0 ? '→' : '←'
  return y >= 0 ? '↓' : '↑'
}
