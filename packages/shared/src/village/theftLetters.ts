import { BARN_ITEM_ID } from '../items/barn'
import { COOP_ITEM_ID } from '../items/coop'
import type { TheftNote } from '../player/PlayerDoc'
import { FOG_SHARE, FROST_SHARE, type SkyReading } from '../weather/weatherAt'
import { RAIN_WETS_FROM_MM } from '../farming/soilConstants'

/** What Danilo may have seen of the farm as somebody took from it or helped, kept with it for his letter. */
export const THEFT_SCENE = {
  night: 'noite',
  rain: 'chuva',
  fog: 'neblina',
  frost: 'geada',
  /** The owner's guard dog lives on the farm. */
  dog: 'cachorro',
} as const
export type TheftScene = (typeof THEFT_SCENE)[keyof typeof THEFT_SCENE]

export type TheftLoss = Extract<TheftNote, { itemId: string }>

/** What Danilo writes around the list of who took what while the owner was away (Lucas 2026-12-26). */
export interface TheftLetter {
  opening: string
  closing: string
}

/** A letter only for what it tells the truth about: thefts, or help (`goodLetters.ts`). */
export interface ThemedLetter<Line = TheftLoss> extends TheftLetter {
  fits: (lines: readonly Line[]) => boolean
}

export const happenedIn =
  (scene: TheftScene) =>
  (lines: readonly { scenes?: TheftScene[] }[]): boolean =>
    lines.some(({ scenes }) => scenes?.includes(scene))

const wereTaken =
  (...items: readonly string[]) =>
  (losses: readonly TheftLoss[]): boolean =>
    losses.some(({ itemId }) => items.includes(itemId))

const thievesOf = (losses: readonly TheftLoss[]): number => new Set(losses.map(({ name }) => name)).size

/** From this many units on, "sit down before you read". */
export const MANY_UNITS_STOLEN = 9

/** What the sky adds to a theft: rain that wets the soil, and the fog and frost the clock's icon shows. */
export function skyScenes(sky: SkyReading): TheftScene[] {
  const scenes: TheftScene[] = []
  if (sky.rainMm >= RAIN_WETS_FROM_MM) scenes.push(THEFT_SCENE.rain)
  if (sky.fog >= FOG_SHARE) scenes.push(THEFT_SCENE.fog)
  if (sky.frost >= FROST_SHARE) scenes.push(THEFT_SCENE.frost)
  return scenes
}

/** The letters for any theft. Lucas approved every letter word for word: don't reword them. */
export const THEFT_LETTERS: readonly TheftLetter[] = [
  {
    opening: 'Não queria falar nada, mas vi gente mexendo na sua fazenda. Não vou citar nomes.',
    closing: 'Ops.',
  },
  {
    opening: 'Eu não sou de fofoca. Mas senta, que essa é boa:',
    closing: 'Você não ouviu isso de mim!',
  },
  {
    opening: 'Vi gente na sua fazenda e achei que era visita. Até dei boa noite!',
    closing: 'Achei tão simpático... até ver a sacola.',
  },
  {
    opening: 'Boletim de ocorrência. Testemunha: eu, atrás da moita.',
    closing: 'Eu ia impedir, mas a moita estava tão confortável...',
  },
]

export const THEMED_THEFT_LETTERS: readonly ThemedLetter[] = [
  {
    opening: 'Falam mal dos meus óculos escuros à noite, mas eu vi tudo:',
    closing: 'Só não vi o balde. Desculpa pelo balde.',
    fits: happenedIn(THEFT_SCENE.night),
  },
  {
    opening: 'Chovia tanto que achei que ninguém vinha. Veio.',
    closing: 'E ainda saiu sem limpar os pés!',
    fits: happenedIn(THEFT_SCENE.rain),
  },
  {
    opening: 'Com aquela neblina eu só vi um vulto. E o nome. E a sacola.',
    closing: 'Fora isso, não vi nada.',
    fits: happenedIn(THEFT_SCENE.fog),
  },
  {
    opening: 'Fazia um frio danado. Eu tremia, mas não era de medo.',
    closing: 'Tá bom, era um pouco de medo.',
    fits: happenedIn(THEFT_SCENE.frost),
  },
  {
    opening: 'As galinhas pediram para eu escrever. Estão muito abaladas:',
    closing: 'Uma delas quer falar com um advogado.',
    fits: wereTaken(COOP_ITEM_ID.ovo),
  },
  {
    opening: 'Teve movimento no celeiro e ninguém quer muuuito falar do assunto:',
    closing: 'Desculpa. Eu precisava fazer essa piada.',
    fits: wereTaken(BARN_ITEM_ID.leiteVaca, BARN_ITEM_ID.leiteCabra),
  },
  {
    opening: 'Senta antes de ler. Sentou? Então vai:',
    closing: 'Eu avisei para sentar.',
    fits: (losses) => losses.reduce((units, { qty }) => units + qty, 0) >= MANY_UNITS_STOLEN,
  },
  {
    opening: 'Perguntei para o seu cachorro quem foi. Ele contou tudo:',
    closing: 'Cobrou um carinho na barriga. Paguei.',
    fits: happenedIn(THEFT_SCENE.dog),
  },
  {
    opening: 'Uma pessoa só, tantas viagens que até perdi a conta:',
    closing: 'Já dava para cobrar aluguel.',
    fits: (losses) => thievesOf(losses) === 1 && losses.length > 1,
  },
  {
    opening: 'Tinha fila na sua fazenda. Fila! Quase distribuí senha.',
    closing: 'Da próxima vez eu vendo pipoca.',
    fits: (losses) => thievesOf(losses) > 1,
  },
]

/** How often a letter about these very thefts, or this very help, comes instead of a general one, when there is one. */
export const THEMED_LETTER_SHARE = 0.5

/** Draws one of the general letters or of the themed ones that are true; `random` gives numbers from 0 to under 1. */
export function drawLetter(
  general: readonly TheftLetter[],
  themed: readonly TheftLetter[],
  random: () => number,
): TheftLetter {
  const letters = themed.length > 0 && random() < THEMED_LETTER_SHARE ? themed : general
  return letters[Math.floor(random() * letters.length)]!
}

/** Draws the letter for these thefts. */
export function drawTheftLetter(losses: readonly TheftLoss[], random: () => number): TheftLetter {
  return drawLetter(
    THEFT_LETTERS,
    THEMED_THEFT_LETTERS.filter(({ fits }) => fits(losses)),
    random,
  )
}
