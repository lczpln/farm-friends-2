import { energyAt, LOW_ENERGY_SHARE } from '../energy/energy'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { brazilClock, brazilDay } from '../time/brazilTime'
import { nextInTurn } from './nextInTurn'

/**
 * Tia Lurdinha (Lucas 2026-12-24): Tio Cedinho's wife and Patricia's mother. Good food, vitamins, minerals and herbs
 * are her answer to everything, never spells, and a fever that stays is for a doctor. The tale is told once, in order.
 */
const TALE = [
  ['familia', 'Se é {sobrinho} do Cedinho, é da família! Já comeu verdura hoje?'],
  ['mato', 'Botei couve no prato do Cedinho. Ele disse que mato é comida de boi!'],
  ['espirro', 'A Patricia não para de espirrar. Já dei laranja, limão e acerola!'],
  ['feijao', 'Piquei a couve fininha no feijão do Cedinho. Comeu tudo e nem viu!'],
  ['cha', 'Chá de hortelã, chá de gengibre, chá de limão... E a Patricia: atchim!'],
  ['fiapo', 'O Cedinho achou a couve no feijão. Catou fiapo por fiapo, aquele chucro!'],
  ['gato', 'Dizem que é o gato que faz a Patricia espirrar. E eu gastando limão!'],
  ['flagra', 'De noite, peguei o Cedinho na cozinha. Comendo couve, escondido!'],
  ['segredo', 'Não conta que eu sei da couve, meu bem. Ele acha que me engana.'],
] as const

/** Once the tale is told, these take turns. */
const CHAT = [
  ['prato', 'Prato bom é colorido. O do Cedinho é marrom: carne, feijão e teimosia.'],
  ['farmacia', 'Minha farmácia é a horta. Mas se a febre não passa, é médico, viu?'],
  ['simpatia', 'Não é reza nem simpatia, meu bem. É vitamina!'],
  ['oculos', 'Cenoura é boa pra vista. Os óculos? São pra eu achar a cenoura.'],
  ['juizo', 'Cansaço é falta de sono, comida ou juízo. Pra juízo eu não tenho folha.'],
  ['cidreira', 'Fiz chá de erva-cidreira pro Cedinho sossegar. Dormiu em cima da bancada!'],
  ['ana', 'Peixe é bom pra memória. A Ana lembra até do que não pescou!'],
  ['cida', 'A Cida bate ferro o dia todo. O ferro dela eu mando no feijão.'],
  ['patricia', 'A Patricia dá comida pra todo bicho e esquece de almoçar. Puxou ao pai!'],
  ['casca', 'Não joga a casca fora, meu bem! O que não vai pra panela volta pra terra.'],
] as const

/** Said instead of the next line, each at most once a day. When several fit, the first one here goes first. */
const MOMENTS = {
  geada: 'Geou! A couve aguenta o frio. Você eu já não sei: vai tomar uma sopa.',
  chuva: 'Olha a chuva, meu bem! A horta agradece. Pra você, chá de gengibre.',
  energia: 'Que cara de cansaço, meu bem! Come alguma coisa e descansa. A roça espera.',
  cedo: 'Bom dia, meu bem! Já comeu uma fruta? Só café puro é coisa do Cedinho.',
  almoco: 'Já almoçou, meu bem? Primeiro a verdura, depois a prosa.',
  tarde: 'Já vou fechando, meu bem. Janta uma sopinha de abóbora e dorme cedo!',
} as const
export type LurdinhaMoment = keyof typeof MOMENTS
const MOMENT_IDS = Object.keys(MOMENTS) as LurdinhaMoment[]

const TALE_AND_CHAT = [...TALE, ...CHAT]
export const LURDINHA_LINES: readonly string[] = [
  ...TALE_AND_CHAT.map(([, text]) => text),
  ...MOMENT_IDS.map((id) => MOMENTS[id]),
]

const STORY_MARKER = 'lurdinha:couve:'
const MOMENT_MARKER = 'lurdinha:hoje:'

/** Brasília hours, from the first to before the second. */
const MOMENT_HOURS = [
  ['cedo', 5, 8],
  ['almoco', 11, 13],
  ['tarde', 18, 19],
] as const satisfies readonly (readonly [LurdinhaMoment, number, number])[]

/** What is going on for this player as they talk to her: rain over the village, frost on their own farm. */
export function lurdinhaMoments(
  doc: Pick<PlayerDoc, 'energy'>,
  now: EpochMs,
  sky: { raining: boolean; frost: boolean },
): LurdinhaMoment[] {
  const { hour } = brazilClock(now)
  const fits: Partial<Record<LurdinhaMoment, boolean>> = {
    geada: sky.frost,
    chuva: sky.raining,
    energia: energyAt(doc.energy, now) < doc.energy.max * LOW_ENERGY_SHARE,
  }
  for (const [id, from, until] of MOMENT_HOURS) fits[id] = hour >= from && hour < until
  return MOMENT_IDS.filter((id) => fits[id])
}

/** Index into `LURDINHA_LINES`. She introduces herself first; only then may a moment take the next line's place. */
export function nextLurdinhaLine(seen: string[], now: EpochMs, moments: readonly LurdinhaMoment[]): number {
  const today = `${MOMENT_MARKER}${brazilDay(now)}:`
  const met = seen.some((id) => id.startsWith(STORY_MARKER))
  const moment = met ? moments.find((id) => !seen.includes(today + id)) : undefined
  if (!moment) return nextInTurn(seen, STORY_MARKER, TALE_AND_CHAT, TALE.length)
  // Yesterday's markers go, so a save never grows with them.
  const kept = seen.filter((id) => !id.startsWith(MOMENT_MARKER) || id.startsWith(today))
  seen.splice(0, seen.length, ...kept, today + moment)
  return TALE_AND_CHAT.length + MOMENT_IDS.indexOf(moment)
}
