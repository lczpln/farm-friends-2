import { createDocUpgrader, type VersionedDoc } from '../docs'
import type { WeatherState } from './weatherTypes'

export const WEATHER_DOC_KEY = 'weather'
export const WEATHER_DOC_VERSION = 1

/** The world's sky as stored in `world_docs`: the model state and the last game hour it has been stepped to. */
export interface WeatherDoc extends VersionedDoc {
  state: WeatherState
  /** The game hour the state is at (`weatherHourOf`): hours up to and including it have been stepped. */
  hour: number
}

export const upgradeWeatherDoc = createDocUpgrader<WeatherDoc>({
  kind: 'weather doc',
  currentVersion: WEATHER_DOC_VERSION,
  migrations: {},
})
