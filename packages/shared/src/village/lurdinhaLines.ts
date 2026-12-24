import { Storyteller } from './storyteller'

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

const MOMENTS = {
  geada: 'Geou! A couve aguenta o frio. Você eu já não sei: vai tomar uma sopa.',
  chuva: 'Olha a chuva, meu bem! A horta agradece. Pra você, chá de gengibre.',
  energia: 'Que cara de cansaço, meu bem! Come alguma coisa e descansa. A roça espera.',
  cedo: 'Bom dia, meu bem! Já comeu uma fruta? Só café puro é coisa do Cedinho.',
  almoco: 'Já almoçou, meu bem? Primeiro a verdura, depois a prosa.',
  tarde: 'Já vou fechando, meu bem. Janta uma sopinha de abóbora e dorme cedo!',
} as const

export const LURDINHA = new Storyteller({
  storyMarker: 'lurdinha:couve:',
  momentMarker: 'lurdinha:hoje:',
  tale: TALE,
  chat: CHAT,
  moments: MOMENTS,
})
