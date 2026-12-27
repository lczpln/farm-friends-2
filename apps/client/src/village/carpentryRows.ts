import {
  REPAIR_ID,
  REPAIR_IDS,
  REPAIRS,
  REPAIRS_SOON,
  BAR_ITEM_ID,
  MATERIAL_ID,
  addWorkingTime,
  workingTimeBetween,
  brazilDay,
  brazilMinuteOfDay,
  countOf,
  nextRepairLevel,
  repairLevelOf,
  HOUR_MS,
  type Build,
  type EpochMs,
  type PlayerDoc,
  type RepairId,
  type RepairLevel,
} from '@ff2/shared'

/** What a carpentry row offers (#273). */
export const CARPENTRY_ROW = {
  /** Consertar (or Aumentar for an upgrade): Tio can take it now. */
  orderable: 'orderable',
  /** The Nível is not there yet: greyed, "Nível n". */
  level: 'level',
  /** In REPAIRS_SOON: greyed, "Em breve", no button. */
  soon: 'soon',
  /** Tio is busy with another job (one at a time, #242): greyed, "Tio em obra". */
  busy: 'busy',
  /** Its own job runs: the time bar. */
  running: 'running',
  /** At its top level: a small check, the row sinks to the end. */
  done: 'done',
} as const
export type CarpentryRowState = (typeof CARPENTRY_ROW)[keyof typeof CARPENTRY_ROW]

export interface CarpentryRow {
  repair: RepairId
  /** The level the row is about: the next one, the one being built, or the top one once done. */
  level: number
  /** Level 2 or 3 (Aumentar), not the repair itself. */
  upgrade: boolean
  state: CarpentryRowState
  /** That level's table row. */
  cost: RepairLevel
  /** What the player lacks for it (red on the row). */
  short: { reis: boolean; wood: boolean; stone: boolean; bars: boolean }
  /** Its job, while it runs. */
  job?: Pick<Build, 'startedAt' | 'readyAt'>
}

/** The job running for this repair, if any. */
function jobOf(doc: PlayerDoc, repair: RepairId, garden: 'first' | 'second'): Build | undefined {
  return doc.builds.find(
    (build) =>
      typeof build.what !== 'string' && build.what.repair === repair && (build.what.garden ?? 'first') === garden,
  )
}

function stateOf(doc: PlayerDoc, repair: RepairId, cost: RepairLevel | undefined, job: Build | undefined) {
  if (job) return CARPENTRY_ROW.running
  if (!cost) return CARPENTRY_ROW.done
  if (REPAIRS_SOON.has(repair)) return CARPENTRY_ROW.soon
  if (doc.progress.level < cost.nivel) return CARPENTRY_ROW.level
  if (doc.builds.length > 0) return CARPENTRY_ROW.busy
  return CARPENTRY_ROW.orderable
}

/** Tio's workshop and the two on-farm spouts share the same requirements and progress. */
export function repairRow(doc: PlayerDoc, repair: RepairId, garden: 'first' | 'second' = 'first'): CarpentryRow {
  const job = jobOf(doc, repair, garden)
  const next = nextRepairLevel(doc, repair, garden)
  const levels = REPAIRS[repair]
  const current = repairLevelOf(doc, repair, garden)
  const level = next ? current + 1 : current
  const cost = next ?? levels[levels.length - 1]!
  const row: CarpentryRow = {
    repair,
    level,
    upgrade: level > 1,
    state: stateOf(doc, repair, next, job),
    cost,
    short: {
      reis: doc.wallet.reis < cost.reis,
      wood: countOf(doc.inventory, MATERIAL_ID.lenha) < cost.wood,
      stone: countOf(doc.inventory, MATERIAL_ID.pedra) < cost.stone,
      bars: countOf(doc.inventory, BAR_ITEM_ID.copper) < (cost.copperBars ?? 0),
    },
  }
  if (job) row.job = { startedAt: job.startedAt, readyAt: job.readyAt }
  return row
}

/** The Obras tab's rows: the farmhouse has a tab of its own (#201), the spouts are mended on the farm. */
export function carpentryRows(doc: PlayerDoc): CarpentryRow[] {
  const rows = REPAIR_IDS.filter((id) => id !== REPAIR_ID.bica && id !== REPAIR_ID.casa).map((id) => repairRow(doc, id))
  const sinks = (row: CarpentryRow) => (row.state === CARPENTRY_ROW.done ? 1 : 0)
  // Array.sort is stable: equal Níveis keep REPAIRS' order.
  return rows.sort((a, b) => sinks(a) - sinks(b) || a.cost.nivel - b.cost.nivel)
}

/** When Tio would finish a row's level if ordered at `now`: its hours counted only while the village is open (#242). */
export function readyAtIfOrdered(row: CarpentryRow, now: EpochMs): EpochMs {
  return addWorkingTime(now, row.cost.hours * HOUR_MS)
}

/** A finishing time as the footer says it: the day from today (0 today, 1 tomorrow), the hour and its minutes. */
export function readyWhen(now: EpochMs, readyAt: EpochMs): { days: number; hour: number; minute: number } {
  const minuteOfDay = brazilMinuteOfDay(readyAt)
  return { days: brazilDay(readyAt) - brazilDay(now), hour: Math.floor(minuteOfDay / 60), minute: minuteOfDay % 60 }
}

const MINUTE_MS = 60_000
const HOUR_MINUTES = 60

/** A running job's working time left, rounded up to the minute (the bar's "1 H 20"). */
export function timeLeft(now: EpochMs, readyAt: EpochMs): { hours: number; minutes: number } {
  const total = Math.ceil(workingTimeBetween(Math.min(now, readyAt), readyAt) / MINUTE_MS)
  return { hours: Math.floor(total / HOUR_MINUTES), minutes: total % HOUR_MINUTES }
}

/** How far a running job is, 0 to 1, in working time (the bar stands still while the village sleeps). */
export function jobShare(job: Pick<Build, 'startedAt' | 'readyAt'>, now: EpochMs): number {
  const span = workingTimeBetween(job.startedAt, job.readyAt)
  if (span <= 0) return 1
  return Math.min(1, Math.max(0, workingTimeBetween(job.startedAt, Math.min(now, job.readyAt)) / span))
}
