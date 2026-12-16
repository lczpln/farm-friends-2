import { brazilClock, DEV_CLOCK_PATH, isNightHour } from '@ff2/shared'
import { expect } from '@playwright/test'
import { api, openGame } from './game'
import { test } from './online'

const HOUR_MS = 3_600_000
const BRAZIL_UTC_OFFSET_MS = -3 * HOUR_MS
const DAY_MS = 24 * HOUR_MS
const NIGHT_HOUR = 22
const MIDDAY_HOUR = 12
const NIGHT_AMBIENT = '#3e4f8e'
const NO_OFFSET = 0
const unique = () => Math.random().toString(36).slice(2, 6)

/** How far the server's clock must move for it to be `hour` o'clock in Brasília now. */
function offsetToBrazilHour(hour: number): number {
  const now = Date.now()
  const brazilNow = now + BRAZIL_UTC_OFFSET_MS
  const target = Math.floor(brazilNow / DAY_MS) * DAY_MS + hour * HOUR_MS - BRAZIL_UTC_OFFSET_MS
  return target - now
}

/**
 * The dev hooks (Lucas 2026-12-15) change what the whole server sees, so this file runs in its own project, after the
 * others (playwright.config.ts), and puts the clock back when it is done.
 */
test('dev: a player starts at the Nível and with the réis the query asks', async ({ newFarmer }) => {
  const tag = unique()
  const owner = await newFarmer(`Nivel${tag}`, `Sitio Nivel ${tag}`)
  const errors = await openGame(owner, 'debug&nivel=5&reis=500')
  expect(await api(owner, () => window.__ff2!.player())).toMatchObject({ level: 5, xp: 0, reis: 500 })
  expect(errors).toEqual([])
})

test('dev: the server clock jumps to an hour of the day and the farm shows its light', async ({ newFarmer }) => {
  const tag = unique()
  const owner = await newFarmer(`Hora${tag}`, `Sitio Hora ${tag}`)
  const setOffset = (offsetMs: number) =>
    owner.evaluate(
      ([path, offset]) =>
        fetch(path as string, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ offsetMs: offset }),
        }).then((response) => response.status),
      [DEV_CLOCK_PATH, offsetMs],
    )
  // Jump to the hour the real clock is not at, so the jump is what the light shows.
  const nightNow = isNightHour(brazilClock(Date.now()).hour)
  try {
    expect(await setOffset(offsetToBrazilHour(nightNow ? MIDDAY_HOUR : NIGHT_HOUR))).toBe(200)
    // An empty `hora=` leaves the light to the game clock, which follows the server's.
    const errors = await openGame(owner, 'debug&hora=')
    await owner.waitForFunction(
      ([ambient, night]) => {
        const light = window.__ff2world?.lighting()
        return light !== undefined && (light.ambient === ambient) === night
      },
      [NIGHT_AMBIENT, !nightNow] as const,
    )
    expect(errors).toEqual([])
  } finally {
    await setOffset(NO_OFFSET)
  }
})
