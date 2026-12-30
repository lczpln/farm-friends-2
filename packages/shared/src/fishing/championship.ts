import { CHAMPIONSHIP } from '../constants/championship'
import { DAY_MS } from '../constants/time'
import { createDocUpgrader } from '../docs/upgradeDoc'
import type { CharacterLook } from '../account'
import type { EpochMs, PlayerId } from '../player/PlayerDoc'
import { BRAZIL_UTC_OFFSET_MS, brazilDay } from '../time/brazilTime'
import { FISH, spotOf, type Fish, type SpotId } from './catalogue'

/**
 * Ana's weekly fishing championship (#930, Lucas 2026-12-30). Every Monday at 0h (Brasília) one species is drawn; the
 * biggest one caught until the next Monday wins, and everybody tied for it wins too. Only the server writes it.
 */

/** The world doc that keeps the week's catches. */
export const CHAMPIONSHIP_DOC_KEY = 'campeonato-pesca'

const WEEK_DAYS = 7
/** Day 0 of `brazilDay` (1 January 1970) was a Thursday, three days after a Monday. */
const DAYS_SINCE_MONDAY_AT_ZERO = 3

/** A player's biggest fish of the week. */
export interface ChampionshipCatch {
  /** The character's name at that catch (names live with the account, not in the player's doc). */
  name: string
  cm: number
  at: EpochMs
}

export interface ChampionshipWeek {
  fishId: string
  catches: Record<PlayerId, ChampionshipCatch>
}

export interface ChampionshipDoc {
  v: 1
  /** The Monday (Brasília day) of the last week looked at; null before the first look. */
  monday: number | null
  /** Null until somebody has the bridge and a Monday comes. */
  current: ChampionshipWeek | null
}

export const upgradeChampionshipDoc = createDocUpgrader<ChampionshipDoc>({
  kind: 'fishing championship doc',
  currentVersion: 1,
  migrations: {},
})

export function emptyChampionshipDoc(): ChampionshipDoc {
  return { v: 1, monday: null, current: null }
}

/** The Brasília day of the Monday that began this week. */
export function mondayOf(now: EpochMs): number {
  const day = brazilDay(now)
  return day - ((day + DAYS_SINCE_MONDAY_AT_ZERO) % WEEK_DAYS)
}

/** When the championship of this week ends and the next begins. */
export function championshipEndsAt(now: EpochMs): EpochMs {
  return mondayStart(mondayOf(now) + WEEK_DAYS)
}

export function mondayStart(monday: number): EpochMs {
  return monday * DAY_MS - BRAZIL_UTC_OFFSET_MS
}

/** Any fish somebody can catch today: the ones that bite only from the boat wait for it. */
export const CHAMPIONSHIP_FISH: readonly Fish[] = FISH.filter((fish) =>
  (Object.keys(fish.spots) as SpotId[]).some(
    (spot) => !spotOf(spot).afterBeta && fish.spots[spot]!.some((weight) => weight > 0),
  ),
)

/** What a week that ended tells everyone; `winners` is empty when nobody caught the fish. */
export interface ChampionshipResult {
  fishId: string
  winners: { playerId: PlayerId; name: string }[]
  /** The winning size, or null with no winner. */
  cm: number | null
}

export interface ChampionshipTurn {
  monday: number
  fishId: string
  /** The week before, or null for the first championship. */
  last: ChampionshipResult | null
}

/** Whether a Monday came since the last look (or there was none yet). */
export function isChampionshipDue(doc: ChampionshipDoc, now: EpochMs): boolean {
  return doc.monday !== mondayOf(now)
}

/**
 * Ends the week that is over and draws the next fish. `mayStart` (somebody has the bridge) is only asked for the first
 * championship ever, which waits for a Monday like the others. Weeks nobody was looking (the server was down) are not
 * made up for. Null when no championship begins now.
 */
export function turnChampionship(
  doc: ChampionshipDoc,
  now: EpochMs,
  random: () => number,
  mayStart: () => boolean,
): ChampionshipTurn | null {
  if (!isChampionshipDue(doc, now)) return null
  const isFirstLook = doc.monday === null
  const monday = mondayOf(now)
  doc.monday = monday
  if (isFirstLook || (!doc.current && !mayStart())) return null
  const last = doc.current && resultOf(doc.current)
  const { id: fishId } = CHAMPIONSHIP_FISH[Math.floor(random() * CHAMPIONSHIP_FISH.length)]!
  doc.current = { fishId, catches: {} }
  return { monday, fishId, last }
}

function resultOf({ fishId, catches }: ChampionshipWeek): ChampionshipResult {
  const leaders = leadersOf(catches)
  return {
    fishId,
    winners: leaders.map(([playerId, { name }]) => ({ playerId, name })),
    cm: leaders[0]?.[1].cm ?? null,
  }
}

type CatchEntry = [PlayerId, ChampionshipCatch]

/** The biggest first; of two the same size, the one caught first. */
function ranked(catches: ChampionshipWeek['catches']): CatchEntry[] {
  return Object.entries(catches).sort(([, a], [, b]) => b.cm - a.cm || a.at - b.at)
}

function leadersOf(catches: ChampionshipWeek['catches']): CatchEntry[] {
  const all = ranked(catches)
  return all.filter(([, { cm }]) => cm === all[0]![1].cm)
}

/** How a catch changed who is first. */
export interface LeadChange {
  fishId: string
  cm: number
  /** Whether they share the first place. */
  tied: boolean
  /** Who was first and no longer is. */
  lost: PlayerId[]
}

/** Counts a landed fish; returns the change when the player just took (or came to share) the first place. */
export function recordChampionshipCatch(
  doc: ChampionshipDoc,
  player: { playerId: PlayerId; name: string },
  caught: { fishId: string; cm: number },
  now: EpochMs,
): LeadChange | null {
  const { current } = doc
  if (!current || caught.fishId !== current.fishId) return null
  const { playerId, name } = player
  const { cm } = caught
  const own = current.catches[playerId]
  if (own && own.cm >= cm) return null
  const before = leadersOf(current.catches).map(([id]) => id)
  current.catches[playerId] = { name, cm, at: now }
  const after = leadersOf(current.catches).map(([id]) => id)
  const wasAlone = before.length === 1 && before[0] === playerId
  if (!after.includes(playerId) || wasAlone) return null
  return { fishId: current.fishId, cm, tied: after.length > 1, lost: before.filter((id) => !after.includes(id)) }
}

export interface ChampionshipRow {
  name: string
  look: CharacterLook
  cm: number
  /** Players tied share a place. */
  place: number
  own: boolean
}

/** What Ana shows: the week's fish, who is winning, the reader's own biggest and how long is left. */
export interface ChampionshipReply {
  fishId: string
  endsAt: EpochMs
  rows: ChampionshipRow[]
  /** The reader's row when it is not among `rows`, else null. */
  pinned: ChampionshipRow | null
}

/** Null while no championship is on. A player the server no longer knows (`lookOf` undefined) is left out. */
export function readChampionship(
  doc: ChampionshipDoc,
  reader: PlayerId,
  now: EpochMs,
  lookOf: (id: PlayerId) => CharacterLook | undefined,
): ChampionshipReply | null {
  if (!doc.current) return null
  const all: ChampionshipRow[] = []
  for (const [id, { name, cm }] of ranked(doc.current.catches)) {
    const look = lookOf(id)
    if (!look) continue
    const above = all.at(-1)
    all.push({ name, look, cm, place: above?.cm === cm ? above.place : all.length + 1, own: id === reader })
  }
  const rows = all.slice(0, CHAMPIONSHIP.shownRows)
  const pinned = all.slice(CHAMPIONSHIP.shownRows).find(({ own }) => own) ?? null
  return { fishId: doc.current.fishId, endsAt: championshipEndsAt(now), rows, pinned }
}

/** What the server tells a player about the first place (`SOCIAL_MSG.championshipLead`). */
export interface ChampionshipLeadNotice {
  /** Took it, shares it, or somebody passed them. */
  change: 'took' | 'tied' | 'lost'
  fishId: string
  /** The size that did it. */
  cm: number
  /** Who passed them (`lost` only). */
  by?: string
}
