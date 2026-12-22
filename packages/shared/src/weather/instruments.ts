import { MAP_ID } from '../maps/mapIds'
import { REPAIRS } from '../constants/repairs'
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
  barometro: REPAIRS.estacao[0]!.nivel,
  pluviometro: REPAIRS.estacao[1]!.nivel,
  higrometro: REPAIRS.estacao[2]!.nivel,
}

/** Only the installed vane and completed station levels unlock live readings. */
export function farmInstruments(doc: PlayerDoc): ReadonlySet<WeatherInstrument> {
  const have = new Set<WeatherInstrument>([WEATHER_INSTRUMENT.thermometer])
  const vane = doc.layout.placed.some((piece) => piece.map === MAP_ID.farm && piece.frame === 'galo-cata-vento')
  const level = doc.repairs.estacao ?? 0
  if (vane) have.add(WEATHER_INSTRUMENT.vane)
  if (level >= 1) have.add(WEATHER_INSTRUMENT.barometer)
  if (level >= 2) have.add(WEATHER_INSTRUMENT.rainGauge)
  if (level >= 3) have.add(WEATHER_INSTRUMENT.hygrometer)
  return have
}
