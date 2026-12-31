import { atDensity, CHAMPIONSHIP_TROPHY, cmWords, DAY_MS, fishOf, type ChampionshipLeadNotice } from '@ff2/shared'
import { waitWords } from '../ui/duration'
import { bagFrameScene, bagPaperScene } from './entryArt'

/** Ana's weekly fishing championship on screen (#930): her trophy bubble, its sheet and the first place's notices. */
export const CHAMPIONSHIP_ICON = CHAMPIONSHIP_TROPHY

const paperOf = (rows: number) => ({ frame: bagFrameScene(rows), paper: bagPaperScene(rows), shop: true }) as const
/** The papers and how many places each has room for, the reader's own row at the foot among them. */
export const CHAMPIONSHIP_PAPERS = [
  { rows: 3, picture: paperOf(4) },
  { rows: 4, picture: paperOf(5) },
] as const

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
  /** The thumb of a list longer than its paper stands this clear of the rows' band and of the paper's edge. */
  thumbGap: atDensity(2),
  /** The rows leave this much of the paper's right free, for the thumb to have its room. */
  rowsShort: atDensity(2),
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
  empty: 'Ninguém pegou\nnenhum ainda.\nO maior ganha\num troféu!',
  over: 'O campeonato dessa semana já acabou',
} as const

/** What a player reads as the first place changes hands. */
export function leadWords({ change, fishId, cm, by }: ChampionshipLeadNotice): string {
  if (change === 'took') return 'Seu peixe é o maior do campeonato até agora!'
  if (change === 'tied') return 'Seu peixe empatou com o maior do campeonato!'
  const { article, name } = fishOf(fishId)!
  return `${by} pegou ${article} ${name.toLowerCase()} de ${cmWords(cm)} e passou na sua frente no campeonato!`
}
