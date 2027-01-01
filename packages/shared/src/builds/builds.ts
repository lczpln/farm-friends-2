import { PLACED_BUILDS } from '../constants/construction'
import { BUILD_HOURS, BUILD_ID, JOB_HELP_MINUTES } from '../constants/builds'
import { HOUR_MS, MINUTE_MS } from '../constants/time'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { REPAIRS } from '../constants/repairs'
import type { Build, BuildWhat, EpochMs, PlayerDoc, PlayerId } from '../player/PlayerDoc'
import { addWorkingTime, isWorkTime, workingTimeBetween } from './workClock'

/** A farm with no build under way. */
export function noBuilds(): Build[] {
  return []
}

/** Whether Tio Cedinho has a job running: he does one at a time, builds and repairs together (#242). */
export function hasJobRunning(doc: PlayerDoc): boolean {
  return doc.builds.length > 0
}

/**
 * Whether Tio Cedinho is away from the village for this player (Lucas 2026-12-29): from the order until their job is
 * done, nights too, he is their farm's alone. Nobody else misses him. Read from the clock, as a finished job stays on
 * the list until the farm's next tick.
 */
export function isTioOnJob(doc: Pick<PlayerDoc, 'builds'>, now: EpochMs): boolean {
  return doc.builds.some((build) => now < build.readyAt)
}

// Only queue a reveal where the farm has a physical target. The bridge (#275) and the
// greenhouse's interior upgrades (#276) don't have a site on today's maps; the house has its own (`houseWorkSite`).
export function hasFarmRepairSite(
  what: BuildWhat,
): what is { repair: 'casinha' | 'bica' | 'estacao' | 'casa'; level: number } | { repair: 'estufa'; level: 1 } {
  return (
    typeof what === 'object' &&
    (what.repair === 'estacao' ||
      what.repair === 'casinha' ||
      what.repair === 'casa' ||
      what.repair === 'bica' ||
      (what.repair === 'estufa' && what.level === 1))
  )
}

/** The working hours a job takes: a building's, or the repair level's (#271). */
export function buildHours(what: BuildWhat): number {
  return typeof what === 'string' ? BUILD_HOURS[what] : REPAIRS[what.repair][what.level - 1]!.hours
}

/** Starts a build at `now`; the caller has checked and taken its price. Refused while another job runs. */
export function startBuild(doc: PlayerDoc, what: BuildWhat, place: Build['place'], now: EpochMs): FarmRefusal | null {
  if (hasJobRunning(doc)) return FARM_REFUSAL.workBusy
  doc.builds.push({
    id: doc.builds.reduce((top, build) => Math.max(top, build.id), 0) + 1,
    what,
    place,
    startedAt: now,
    readyAt: addWorkingTime(now, buildHours(what) * HOUR_MS),
    helpers: [],
  })
  return null
}

/** What a finished build changes on the farm. The placed workbench is usable once its build leaves the queue. */
function applyBuild(doc: PlayerDoc, what: BuildWhat): void {
  if (typeof what !== 'string') {
    // The unlock of a repair level is switched on by the system it opens (#275, #276, #277, #192) from this level.
    if (what.repair === 'bica' && what.garden === 'second') {
      const second = doc.layout.secondGarden
      if (second) second.bica = Math.max(second.bica, what.level)
      return
    }
    doc.repairs[what.repair] = Math.max(doc.repairs[what.repair] ?? 0, what.level)
    return
  }
  switch (what) {
    case BUILD_ID.secondGarden:
      if (doc.layout.secondGarden) delete doc.layout.secondGarden.building
      return
    case BUILD_ID.coop4:
      doc.coop.size = 4
      return
    case BUILD_ID.coop8:
      doc.coop.size = 8
      return
    case BUILD_ID.coop12:
      doc.coop.size = 12
      return
    case BUILD_ID.silo:
      doc.coop.silo.built = true
      return
    case BUILD_ID.barn4:
      doc.barn.size = 4
      return
    case BUILD_ID.barn8:
      doc.barn.size = 8
      return
    case BUILD_ID.barn12:
      doc.barn.size = 12
      return
    case BUILD_ID.workbench:
      return
  }
}

/** Waits for the owner to see it: a building that grew again before that is seen once, at the size it stands. */
function deliver(doc: PlayerDoc, build: Build): void {
  const { place } = build
  const isOutgrown = (earlier: Build) => !!place && earlier.place?.x === place.x && earlier.place.y === place.y
  doc.buildDeliveries = [...(doc.buildDeliveries ?? []).filter((earlier) => !isOutgrown(earlier)), build]
}

/**
 * Finishes every build whose time has come: applies its effect once and takes it off the list. "Done" comes from the
 * timestamps, never from a timer. Returns what finished, for the celebration.
 */
export function settleBuilds(doc: PlayerDoc, now: EpochMs): Build[] {
  const done = doc.builds.filter((build) => now >= build.readyAt)
  if (done.length === 0) return done
  doc.builds = doc.builds.filter((build) => now < build.readyAt)
  for (const build of done) {
    applyBuild(doc, build.what)
    if (
      hasFarmRepairSite(build.what) ||
      (build.place && typeof build.what === 'string' && Object.hasOwn(PLACED_BUILDS, build.what))
    )
      deliver(doc, build)
  }
  return done
}

/** The working time a job has left. */
export function workLeft(build: Build, now: EpochMs): number {
  return workingTimeBetween(now, build.readyAt)
}

/** Whether a job is done within a minute, the least a friend's help leaves of it. */
export function isWorkAlmostDone(build: Build, now: EpochMs): boolean {
  return workLeft(build, now) <= MINUTE_MS
}

/**
 * A visitor's help (#242): once per job and only while Tio works, it takes JOB_HELP_MINUTES of working time off, but
 * never finishes the job on the spot (the job is ready at the next minute at the earliest).
 */
export function helpBuild(doc: PlayerDoc, helper: PlayerId, now: EpochMs, name?: string): FarmRefusal | null {
  const build = doc.builds[0]
  if (!build) return FARM_REFUSAL.noBuild
  if (!isWorkTime(now)) return FARM_REFUSAL.workClosed
  if (build.helpers.includes(helper)) return FARM_REFUSAL.alreadyHelped
  const left = Math.max(MINUTE_MS, workLeft(build, now) - JOB_HELP_MINUTES * MINUTE_MS)
  build.readyAt = addWorkingTime(now, left)
  build.helpers.push(helper)
  if (name) (build.helperNames ??= []).push(name)
  return null
}
