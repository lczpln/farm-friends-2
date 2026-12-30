import { CHAMPIONSHIP, CHAMPIONSHIP_TROPHY } from '../constants/championship'
import { mondayStart, type ChampionshipResult, type ChampionshipTurn } from '../fishing/championship'
import type { EpochMs, Letter, PlayerDoc } from '../player/PlayerDoc'
import { VILLAGE_NPC } from '../village/villageNpcs'

/** What Ana writes each Monday (#930): the new week's fish and how the last one ended. */
export interface ChampionshipNews {
  fishId: string
  last: (Omit<ChampionshipResult, 'winners'> & { winners: string[] }) | null
}

/** Waits for the mail's midnight round, as the villagers' other letters do. */
export interface PendingChampionshipLetter {
  monday: number
  news: ChampionshipNews
  /** The player won: their letter brings the trophy. */
  won: boolean
}

/** Only the newest one waits, besides those that bring a trophy: last month's fish is no news. */
export function queueChampionshipLetter(doc: PlayerDoc, { monday, fishId, last }: ChampionshipTurn): void {
  const kept = (doc.fishing.championshipMail ?? []).filter(({ won }) => won)
  const won = last?.winners.some(({ playerId }) => playerId === doc.id) ?? false
  const names = last?.winners.filter(({ playerId }) => playerId !== doc.id).map(({ name }) => name) ?? []
  const news: ChampionshipNews = {
    fishId,
    last: last && { ...last, winners: names.slice(0, CHAMPIONSHIP.namedWinners) },
  }
  doc.fishing.championshipMail = [...kept, { monday, news, won }]
}

const isDue = (pending: PendingChampionshipLetter, now: EpochMs): boolean => mondayStart(pending.monday) <= now

export function isChampionshipLetterDue(doc: PlayerDoc, now: EpochMs): boolean {
  return doc.fishing.championshipMail?.some((pending) => isDue(pending, now)) ?? false
}

/** Puts the ones due in the mailbox; an older one still unread there, with no trophy in it, gives its place. */
export function deliverChampionshipLetters(doc: PlayerDoc, now: EpochMs, kind: Letter['kind']): Letter[] {
  const waiting = doc.fishing.championshipMail ?? []
  const due = waiting.filter((pending) => isDue(pending, now))
  if (due.length === 0) return []
  const rest = waiting.filter((pending) => !due.includes(pending))
  if (rest.length > 0) doc.fishing.championshipMail = rest
  else delete doc.fishing.championshipMail
  doc.mailbox = doc.mailbox.filter((letter) => letter.kind !== kind || letter.attachments)
  const letters = due.map(({ monday, news, won }): Letter => ({
    id: `${VILLAGE_NPC.ana}-campeonato-${monday}`,
    from: VILLAGE_NPC.ana,
    kind,
    unlocks: [],
    championship: news,
    ...(won && { attachments: [{ itemId: CHAMPIONSHIP_TROPHY, qty: 1, day: monday }] }),
    receivedAt: now,
    readAt: null,
  }))
  doc.mailbox.push(...letters)
  return letters
}
