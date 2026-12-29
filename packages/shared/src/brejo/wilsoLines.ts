import { Storyteller } from '../village/storyteller'
import { ACUPUNCTURE_REFUSAL, type AcupunctureRefusal } from './acupuncture'

/**
 * Wilso, the village's doctor (Lucas 2026-12-28): Chinese medicine and acupuncture are what he loves, and he jokes
 * about both. He never promises a cure. No anime references (Lucas). Lines never tell a man from a woman player
 * except by `{menino}`, and each fits one page of the speech box.
 */
const TALE = [
  ['chegada', 'Opa, pode entrar! Sou o Wilso, o doutor da vila. É dor ou é prosa?'],
  ['cidade', 'Eu atendia na cidade. Lá ninguém me trazia bolo de fubá, acredita?'],
  ['costas', 'Um dia minhas costas travaram. Uma senhora me espetou três agulhas...'],
  ['mala', 'Achei tão interessante que fui estudar. Voltei com uma mala de agulhas!'],
  ['cedinho', 'Meu primeiro paciente aqui foi o Cedinho. Viu a agulha e saiu correndo.'],
  ['espantalho', 'O segundo foi um espantalho, pra treinar. Nunca reclamou de nada.'],
  ['hoje', 'Hoje a vila já confia em mim. Só o Danilo ainda atravessa a rua.'],
] as const

const CHAT = [
  ['equilibrio', 'Na medicina chinesa tudo é equilíbrio. Menos o meu armário, viu?'],
  ['elementos', 'São cinco elementos: madeira, fogo, terra, metal e água. Faltou o café.'],
  ['yin', 'Yin é descanso, yang é trabalho. Você anda muito yang, {menino}!'],
  ['pontos', 'São mais de trezentos pontos no corpo. E eu acerto logo o da cócega!'],
  ['qi', 'O qi é a energia que corre na gente. Segunda-feira ele vai a pé.'],
  ['poster', 'Aquele do pôster é meu melhor paciente. Nunca se mexeu na hora H.'],
  ['ventosa', 'Ofereci ventosa pra Cida. Ela disse que roxo já basta o da bigorna.'],
  ['cha', 'A Lurdinha cuida com chá, eu com agulha. A gente se respeita de longe.'],
  ['cerveja', 'O Cedinho me deu duas cervejas. Equilibrei as duas, uma em cada mão.'],
  ['respira', 'Respira fundo. Solta. De novo. Pronto, essa consulta foi de graça!'],
  ['computador', 'Se ouvir um gemido, calma: é só o computador ligando.'],
  ['planta', 'Essa plantinha da janela eu só rego. Nunca precisei espetar.'],
  ['roca', 'Enxada também é terapia. A diferença é que a minha é deitada.'],
  ['cavalo', 'Um paciente meu relincha dormindo. Não digo que é o Guilherme.'],
  ['brejo', 'Vai pro brejo? Olho na maré! Eu te busco, mas não sei nadar bonito.'],
] as const

const MOMENTS = {
  energia: 'Que cara de cansaço, {menino}! Minha maca tá livre, viu?',
  cedo: 'Bom dia! Fiz tai chi na praça. O gato achou que era briga.',
  almoco: 'Hora do almoço! Saco vazio não para em pé, e agulha também não.',
  tarde: 'Tá escurecendo! Relaxa, eu acerto o ponto até de olho fechado.',
} as const

export const WILSO = new Storyteller({
  storyMarker: 'wilso:doutor:',
  momentMarker: 'wilso:hoje:',
  tale: TALE,
  chat: CHAT,
  moments: MOMENTS,
})

/** A session: a joke with the farmer on the stretcher, and one as they get up. */
export const ACUPUNCTURE_LINES = {
  before: [
    'Relaxa, é só uma picadinha! Bom... umas dez.',
    'Não olha pra agulha, olha pro pôster. Ele nunca reclamou.',
    'Respira fundo. Se der cócega, errei o ponto. Se der sono, acertei!',
    'Essa é pro cansaço. Essa também. E essa é pra ficar simétrico.',
    'Fecha os olhos e pensa na colheita. Sem contar os réis, hein?',
    'Se parecer um ouriço, é porque deu certo.',
    'É fininha, nem dói! O Cedinho grita antes de eu encostar.',
    'Pensa numa rede. Agora numa sombra. Pronto, já espetei!',
    'Só não se mexe, tá? Já costurei gente na maca.',
  ],
  after: [
    'Prontinho! Levanta devagar, que o mundo não vai sair correndo.',
    'Acordou! O ronco tava tão bonito que eu nem quis interromper.',
    'Dez agulhas entraram e dez saíram. Contei duas vezes!',
    'Viu? Nem doeu. Amanhã tem mais, se quiser.',
    'Equilíbrio no lugar! Só não vai gastar tudo num toco só, hein?',
    'Olha aí, até a postura melhorou! Ou é a maca que é torta.',
    'Prontinho! E o espantalho manda lembranças.',
  ],
} as const

/** Why not now. */
export const ACUPUNCTURE_REFUSAL_LINES: Readonly<Record<AcupunctureRefusal, string>> = {
  [ACUPUNCTURE_REFUSAL.usedToday]: 'Por hoje já deu de agulha! Amanhã a gente faz outra.',
  [ACUPUNCTURE_REFUSAL.energyFull]: 'Você tá com energia sobrando! Gasta um pouco e volta aqui.',
  [ACUPUNCTURE_REFUSAL.noMoney]: 'O bolso tá curto hoje? Sem pressa, a maca não foge.',
}

/** The day's joke. The two lists have lengths with no common factor, so a pair of them takes months to come back. */
export function acupunctureLine(when: keyof typeof ACUPUNCTURE_LINES, day: number): string {
  const lines = ACUPUNCTURE_LINES[when]
  return lines[day % lines.length]!
}
