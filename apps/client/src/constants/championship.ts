import {
  atDensity,
  CHAMPIONSHIP_TROPHY,
  cmWords,
  DAY_MS,
  fishOf,
  type ChampionshipLeadNotice,
  type ChampionshipReply,
} from '@ff2/shared'
import { waitWords } from '../ui/duration'
import { bagFrameScene, bagPaperScene } from './entryArt'

/** Ana's weekly fishing championship on screen (#930): her trophy bubble, its sheet and the first place's notices. */
export const CHAMPIONSHIP_ICON = CHAMPIONSHIP_TROPHY

const paperOf = (rows: number) => ({ frame: bagFrameScene(rows), paper: bagPaperScene(rows), shop: true }) as const
/** The paper fits the three first places, or those and the reader's own row under them. */
export const CHAMPIONSHIP_PICTURES = { short: paperOf(4), tall: paperOf(5) } as const

/** Sizes in screen px (designed at density 1). */
export const CHAMPIONSHIP_LOOK = {
  /** The week's fish, blown up by a whole number so its pixels stay square. */
  fish: { scale: 2, size: atDensity(32), gap: atDensity(5) },
  /** Under the head: its lines, then the places. */
  lineGap: atDensity(2),
  headTop: atDensity(3),
  listTop: atDensity(41),
  /** The first place's trophy stands whole between the paper's edge and the head. */
  placeWidth: atDensity(16),
  clockGap: atDensity(2),
  /** With her trophy bubble on, the fishing tip's tag stands over its own bubble, clear of the two beside it. */
  tipCaption: { above: true, shift: -atDensity(3) },
  pinLine: { colour: 0xc9b088, height: atDensity(0.5), gap: atDensity(2) },
} as const

/** "3 dias", or by the minute on the last day. */
export function championshipTimeLeft(ms: number): string {
  const days = Math.floor(ms / DAY_MS)
  if (days === 0) return waitWords(ms)
  return days === 1 ? '1 dia' : `${days} dias`
}

export const CHAMPIONSHIP_TEXT = {
  tab: 'Campeonato',
  empty: 'Ninguém pegou\num ainda.',
  over: 'O campeonato já acabou',
} as const

/** What a player reads as the first place changes hands. */
export function leadWords({ change, fishId, cm, by }: ChampionshipLeadNotice): string {
  if (change === 'took') return 'Você está em primeiro no campeonato!'
  if (change === 'tied') return 'Você empatou em primeiro no campeonato!'
  const { article, name } = fishOf(fishId)!
  return `${by} passou você no campeonato, com ${article} ${name.toLowerCase()} de ${cmWords(cm)}`
}

/** The same standings in Ana's words, for the speech box. */
export function championshipLines({ fishId, endsAt, rows, pinned }: ChampionshipReply, now: number): string[] {
  const { article, name } = fishOf(fishId)!
  const fish = name.toLowerCase()
  const the = article === 'um' ? 'o' : 'a'
  const opening = `O peixe da semana é ${the} ${fish}! Acaba em ${championshipTimeLeft(endsAt - now)}.`
  const leaders = rows.filter(({ place }) => place === 1)
  if (leaders.length === 0) return [opening, `Ninguém pegou ${article} ainda. Vai que dá!`]
  const own = pinned ?? rows.find((row) => row.own)
  const size = cmWords(leaders[0]!.cm)
  if (own?.place === 1)
    return [
      opening,
      leaders.length > 1 ? `Você tá empatando em primeiro, com ${size}!` : `Você tá ganhando, com ${size}!`,
    ]
  const names = leaders.map((row) => row.name)
  const ahead = names.length > 1 ? `${names[0]} e mais ${names.length - 1} tão ganhando` : `${names[0]} tá ganhando`
  return [
    opening,
    `${ahead}, com ${size}.${own ? ` ${article === 'um' ? 'O seu' : 'A sua'} maior tem ${cmWords(own.cm)}.` : ''}`,
  ]
}
