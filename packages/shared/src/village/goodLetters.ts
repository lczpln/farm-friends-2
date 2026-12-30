import type { LuckNote } from '../player/PlayerDoc'
import {
  drawLetter,
  drawTheftLetter,
  happenedIn,
  THEFT_SCENE,
  type TheftLetter,
  type TheftLoss,
  type ThemedLetter,
} from './theftLetters'

/** What went on at the farm while its owner was away: who took from it and who threw good luck powder (#359). */
export interface AwayNews {
  losses: readonly TheftLoss[]
  luck: readonly LuckNote[]
}

/** From this many plants on, "sit down before you read, it is good news". */
export const MANY_PLANTS_LUCKY = 9

const plantsOf = (luck: readonly LuckNote[]): number => luck.reduce((plants, { qty }) => plants + qty, 0)

/** The letters for any help. Lucas approved every letter word for word (2026-12-29): don't reword them. */
export const GOOD_LETTERS: readonly TheftLetter[] = [
  {
    opening: 'Eu não sou de fofoca, mas dessa vez é coisa boa:',
    closing: 'Pode espalhar. Eu já espalhei.',
  },
  {
    opening: 'Vi gente mexendo nas suas plantas e já ia fazer um boletim. Era ajuda!',
    closing: 'Rasguei o boletim. Finge que não leu.',
  },
  {
    opening: 'Jogaram um pó brilhante nas suas plantas. Perguntei se era tempero.',
    closing: 'Não era. Mas eu já tinha provado.',
  },
  {
    opening: 'Fiquei atrás da moita esperando alguém aprontar. Só fizeram o bem:',
    closing: 'A moita e eu ficamos emocionados.',
  },
]

export const THEMED_GOOD_LETTERS: readonly ThemedLetter<LuckNote>[] = [
  {
    opening: 'De óculos escuros à noite, achei que era vaga-lume. Era pozinho:',
    closing: 'Devo desculpas a um vaga-lume.',
    fits: happenedIn(THEFT_SCENE.night),
  },
  {
    opening: 'Chovia, e mesmo assim vieram desejar sorte para as suas plantas:',
    closing: 'Ofereci meu guarda-chuva. Para o pozinho.',
    fits: happenedIn(THEFT_SCENE.rain),
  },
  {
    opening: 'Com aquela neblina eu só vi um brilho. Fui atrás, claro:',
    closing: 'Bati na cerca, mas valeu a pena.',
    fits: happenedIn(THEFT_SCENE.fog),
  },
  {
    opening: 'Fazia um frio danado, mas veio gente de coração quente:',
    closing: 'Pedi um abraço. Ganhei um tchauzinho.',
    fits: happenedIn(THEFT_SCENE.frost),
  },
  {
    opening: 'Seu cachorro viu tudo e nem latiu. Só abanou o rabo:',
    closing: 'Para mim ele late até hoje.',
    fits: happenedIn(THEFT_SCENE.dog),
  },
  {
    opening: 'Uma pessoa só, e olha o capricho:',
    closing: 'Pedi para jogar em mim também. Fingiu que não ouviu.',
    fits: (luck) => luck.length === 1 && plantsOf(luck) > 1,
  },
  {
    opening: 'Tinha fila na sua fazenda. Calma, era fila do bem:',
    closing: 'Aí sim eu vendi pipoca.',
    fits: (luck) => luck.length > 1,
  },
  {
    opening: 'Senta antes de ler. Pode relaxar, é notícia boa:',
    closing: 'Suas plantas brilham mais que os meus óculos.',
    fits: (luck) => plantsOf(luck) >= MANY_PLANTS_LUCKY,
  },
]

/** The letters for a time away with both thefts and help, on one paper. */
export const MIXED_LETTERS: readonly TheftLetter[] = [
  {
    opening: 'Tenho uma notícia boa e uma ruim. Vai tudo junto:',
    closing: 'Fica com a boa. Da ruim eu não sei de nada.',
  },
  {
    opening: 'Sua fazenda teve de tudo: sorte e azar.',
    closing: 'Eu só anoto, não julgo. Tá, julgo um pouco.',
  },
]

/** The names of who took and of who helped; one person may be in both. */
const thievesAndFriends = ({ losses, luck }: AwayNews) => ({
  thieves: new Set(losses.map(({ name }) => name)),
  friends: new Set(luck.map(({ name }) => name)),
})

export const THEMED_MIXED_LETTERS: readonly (TheftLetter & { fits: (news: AwayNews) => boolean })[] = [
  {
    opening: 'Uns chegaram com pozinho. Outros, com sacola.',
    closing: 'Adivinha de quem eu gostei mais.',
    fits: (news) => {
      const { thieves, friends } = thievesAndFriends(news)
      return [...friends].every((name) => !thieves.has(name))
    },
  },
  {
    opening: 'Essa eu ainda não entendi. Ajudou e levou:',
    closing: 'Acho que era o troco.',
    fits: (news) => {
      const { thieves, friends } = thievesAndFriends(news)
      return new Set([...thieves, ...friends]).size === 1
    },
  },
]

/** Draws the letter for what happened while the owner was away; `random` gives numbers from 0 to under 1. */
export function drawAwayLetter(news: AwayNews, random: () => number): TheftLetter {
  const { losses, luck } = news
  if (luck.length === 0) return drawTheftLetter(losses, random)
  if (losses.length === 0) {
    return drawLetter(
      GOOD_LETTERS,
      THEMED_GOOD_LETTERS.filter(({ fits }) => fits(luck)),
      random,
    )
  }
  return drawLetter(
    MIXED_LETTERS,
    THEMED_MIXED_LETTERS.filter(({ fits }) => fits(news)),
    random,
  )
}
