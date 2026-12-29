import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { BUILD_HOURS, BUILD_ID, JOB_HELP_MINUTES } from '../constants/builds'
import { HOUR_MS, MINUTE_MS } from '../constants/time'
import { FARM_REFUSAL } from '../farming/plots'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { BRAZIL_UTC_OFFSET_MS } from '../time/brazilTime'
import { addWorkingTime, isWorkTime, workingTimeBetween } from './workClock'
import { helpBuild, isTioOnJob, settleBuilds, startBuild } from './builds'

/** A Brasília wall-clock instant on 2026-12-10 (UTC-3). */
const at = (hour: number, minute = 0, day = 10) => Date.UTC(2026, 11, day, hour, minute) - BRAZIL_UTC_OFFSET_MS

function farm(now = at(10)) {
  return createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now,
  })
}

describe('the work clock', () => {
  it('runs from 05:00 to 19:00 only', () => {
    expect(isWorkTime(at(4, 59))).toBe(false)
    expect(isWorkTime(at(5))).toBe(true)
    expect(isWorkTime(at(18, 59))).toBe(true)
    expect(isWorkTime(at(19))).toBe(false)
  })

  it('adds working time within a day and across the night', () => {
    expect(addWorkingTime(at(10), 6 * HOUR_MS)).toBe(at(16))
    // 6 h from 15:00: 4 h until 19:00, then 2 h from 05:00.
    expect(addWorkingTime(at(15), 6 * HOUR_MS)).toBe(at(7, 0, 11))
    expect(addWorkingTime(at(15), 6 * HOUR_MS)).not.toBe(at(21))
    // Ending exactly at closing time stays at 19:00.
    expect(addWorkingTime(at(13), 6 * HOUR_MS)).toBe(at(19))
  })

  it('starts a job ordered at night at 05:00, and skips whole nights', () => {
    expect(addWorkingTime(at(22), 2 * HOUR_MS)).toBe(at(7, 0, 11))
    expect(addWorkingTime(at(2), 2 * HOUR_MS)).toBe(at(7))
    // A working day is 14 h: 28 h from 05:00 end at 19:00 the second day, 30 h at 07:00 the third.
    expect(addWorkingTime(at(5), 28 * HOUR_MS)).toBe(at(19, 0, 11))
    expect(addWorkingTime(at(5), 30 * HOUR_MS)).toBe(at(7, 0, 12))
  })

  it('measures the working time between two instants', () => {
    expect(workingTimeBetween(at(10), at(16))).toBe(6 * HOUR_MS)
    expect(workingTimeBetween(at(15), at(7, 0, 11))).toBe(6 * HOUR_MS)
    expect(workingTimeBetween(at(20), at(23))).toBe(0)
    expect(workingTimeBetween(at(16), at(10))).toBe(0)
  })
})

describe('Tio Cedinho`s jobs', () => {
  it('a coop ordered at 10:00 is built at 16:00 and not at 15:59, and applies its effect once', () => {
    const doc = farm()
    expect(startBuild(doc, BUILD_ID.coop4, null, at(10))).toBeNull()
    expect(doc.builds[0]!.readyAt).toBe(at(10) + BUILD_HOURS[BUILD_ID.coop4] * HOUR_MS)
    expect(settleBuilds(doc, at(15, 59))).toEqual([])
    expect(doc.coop.size).toBe(0)
    const done = settleBuilds(doc, at(16))
    expect(done.map((build) => build.what)).toEqual([BUILD_ID.coop4])
    expect(doc.coop.size).toBe(4)
    expect(doc.builds).toEqual([])
    doc.coop.size = 8
    expect(settleBuilds(doc, at(17))).toEqual([])
    expect(doc.coop.size).toBe(8)
  })

  it('a coop ordered at 15:00 is ready at 07:00 the next day, not at 21:00', () => {
    const doc = farm(at(15))
    startBuild(doc, BUILD_ID.coop4, null, at(15))
    expect(settleBuilds(doc, at(21))).toEqual([])
    expect(settleBuilds(doc, at(6, 59, 11))).toEqual([])
    expect(settleBuilds(doc, at(7, 0, 11))).toHaveLength(1)
  })

  it('sets the silo and the barn sizes when they finish', () => {
    const doc = farm()
    startBuild(doc, BUILD_ID.silo, null, at(5))
    settleBuilds(doc, at(9))
    expect(doc.coop.silo.built).toBe(true)
    startBuild(doc, BUILD_ID.barn4, null, at(5, 0, 11))
    settleBuilds(doc, at(5, 0, 12))
    expect(doc.barn.size).toBe(4)
  })

  it('keeps Tio from the village until the job is done, nights too, even before the farm settles it', () => {
    const doc = farm(at(15))
    expect(isTioOnJob(doc, at(15))).toBe(false)
    startBuild(doc, BUILD_ID.coop4, null, at(15))
    expect(isTioOnJob(doc, at(15))).toBe(true)
    expect(isTioOnJob(doc, at(22))).toBe(true)
    expect(isTioOnJob(doc, at(7, 0, 11))).toBe(false)
    expect(doc.builds).toHaveLength(1)
  })

  it('refuses a second job while one runs', () => {
    const doc = farm()
    expect(startBuild(doc, BUILD_ID.silo, null, at(10))).toBeNull()
    expect(startBuild(doc, BUILD_ID.coop4, null, at(10))).toBe(FARM_REFUSAL.workBusy)
    expect(doc.builds).toHaveLength(1)
  })
})

describe('a visitor`s help', () => {
  it('takes 10 working minutes off, once per visitor', () => {
    const doc = farm()
    startBuild(doc, BUILD_ID.coop4, null, at(10))
    const before = doc.builds[0]!.readyAt
    expect(helpBuild(doc, 'ana', at(11))).toBeNull()
    expect(doc.builds[0]!.readyAt).toBe(before - JOB_HELP_MINUTES * MINUTE_MS)
    expect(helpBuild(doc, 'ana', at(11, 5))).toBe(FARM_REFUSAL.alreadyHelped)
    expect(helpBuild(doc, 'beto', at(11, 5))).toBeNull()
    expect(doc.builds[0]!.readyAt).toBe(before - 2 * JOB_HELP_MINUTES * MINUTE_MS)
  })

  it('counts across the night and is refused at night', () => {
    const doc = farm(at(15))
    startBuild(doc, BUILD_ID.coop4, null, at(15))
    expect(helpBuild(doc, 'ana', at(20))).toBe(FARM_REFUSAL.workClosed)
    expect(helpBuild(doc, 'ana', at(16))).toBeNull()
    expect(doc.builds[0]!.readyAt).toBe(at(6, 50, 11))
  })

  it('never finishes a job on the spot', () => {
    const doc = farm()
    startBuild(doc, BUILD_ID.silo, null, at(10))
    doc.builds[0]!.readyAt = at(10, 5)
    expect(helpBuild(doc, 'ana', at(10))).toBeNull()
    expect(doc.builds[0]!.readyAt).toBe(at(10, 1))
  })

  it('has nothing to help when no job runs', () => {
    expect(helpBuild(farm(), 'ana', at(10))).toBe(FARM_REFUSAL.noBuild)
  })
})
