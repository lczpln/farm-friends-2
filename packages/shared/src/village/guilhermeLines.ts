import { HORSE_ID, type HorseId } from '../constants/horses'
import { nextInTurn } from './nextInTurn'

/**
 * Guilherme, who keeps the horses (#888): son of Tio Cedinho and Tia Lurdinha, Patricia's brother and Wilso's boyfriend.
 * Playful, exaggerated and a bit caipira, he calls everybody "bicho" and neighs without meaning to. Every line here is
 * Lucas's own approval (2026-12-29).
 */
const CHAT = [
  ['hora', 'Ô, bicho! Chegou na hora boa. Os cavalos tavam perguntando docê!'],
  ['escapou', 'Iiirrrí! Desculpa, bicho. Escapou.'],
  ['prosa', 'Eu converso com cavalo, bicho. Difícil é eles pararem de falar!'],
  ['sono', 'Dormi em pé essa noite, igual a eles. Ó, recomendo, viu?'],
  ['cenoura', 'Cenoura é pros cavalos, viu? Essa aqui na minha boca é... teste.'],
  ['corrida', 'Apostei corrida com o Wanderlei ontem. Perdi por um focinho, bicho!'],
  ['cha', 'A mãe me deu chá pra parar de relinchar. Agora eu relincho cheiroso!'],
  ['patricia', 'A Patricia conversa com galinha e o esquisito sou eu? Iiirrrí!'],
  ['wilso', 'O Wilso diz que eu não sou cavalo. Falou com jeitinho, tadinho.'],
] as const

export const GUILHERME_LINES: readonly string[] = CHAT.map(([, text]) => text)

/** They take turns, each player hearing them at their own pace. */
export function nextGuilhermeLine(seen: string[]): number {
  return nextInTurn(seen, 'guilherme:', CHAT, 0)
}

/** What he says at the stable: of each horse as it comes out of there, and of whatever else he is asked. */
export const STABLE_LINES: {
  readonly horse: Readonly<Record<HorseId, string>>
  readonly bought: string
  readonly left: string
  readonly called: string
  readonly locked: string
} = {
  horse: {
    [HORSE_ID.pony]: 'Esse é o Robson, bicho! Pequeno na altura, gigante na autoestima.',
    [HORSE_ID.colt]: 'O Cleiton é novinho e cheio de energia. Dormindo? Nunca vi, bicho!',
    [HORSE_ID.mangalarga]: 'O Jurandir marcha tão macio que eu já tomei café em cima dele!',
    [HORSE_ID.quarterHorse]: 'Wanderlei, bicho! Passa tão rápido que o vento pede licença.',
  },
  bought: 'Cuida bem dele, bicho! Se ele relinchar, responde. É educação.',
  left: 'Pode deixar ele comigo! A gente tem muita fofoca pra pôr em dia.',
  called: 'Deixa comigo, bicho! Iiirrrí! Ó ele vindo ali, todo bobo!',
  locked: 'Esse aí ainda não, bicho. Ele disse que quer te conhecer melhor.',
}
