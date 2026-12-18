import type { PlayerDoc } from '../player/PlayerDoc'

/**
 * The weather instruments a farm can have (#306, #307): the thermometer on the house from day one, the galo cata-vento
 * (a decoration), and the three levels of Tio Cedinho's weather station (barometer, rain gauge, hygrometer). Each one
 * adds lines to the weather panel. Ids are the instruments' icon ids too.
 */
export const WEATHER_INSTRUMENT = {
  thermometer: 'termometro',
  vane: 'galo',
  barometer: 'barometro',
  rainGauge: 'pluviometro',
  hygrometer: 'higrometro',
} as const
export type WeatherInstrument = (typeof WEATHER_INSTRUMENT)[keyof typeof WEATHER_INSTRUMENT]

/** The panel's order, top to bottom. */
export const WEATHER_INSTRUMENTS: readonly WeatherInstrument[] = Object.values(WEATHER_INSTRUMENT)

/**
 * The Nível that opens each instrument the farm does not start with (owner 2026-12-17, #307: barometer 7, rain gauge
 * 15, hygrometer 29; the galo is a Nível 7 decoration, #205). The panel shows it on a locked line.
 */
export const INSTRUMENT_NIVEL: Readonly<Record<Exclude<WeatherInstrument, 'termometro'>, number>> = {
  galo: 7,
  barometro: 7,
  pluviometro: 15,
  higrometro: 29,
}

/**
 * The instruments standing on a farm. The thermometer is on every house; the galo and the station's levels join when
 * #307 places them (a placed galo, `doc.repairs` of the station), so until then every farm has the thermometer only.
 */
export function farmInstruments(_doc: PlayerDoc): ReadonlySet<WeatherInstrument> {
  return new Set([WEATHER_INSTRUMENT.thermometer])
}
