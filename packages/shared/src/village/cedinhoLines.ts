import { Storyteller } from './storyteller'

/**
 * Tio Cedinho (Lucas 2026-12-24): chucro and hardworking, retired but unable to sit still. He misses looking after the
 * sítio, lives on coffee and brews his own beer, for after the work is done. Lines never tell a man from a woman
 * player except by `{sobrinho}`.
 */
const TALE = [
  ['chegada', 'Ô, {sobrinho}! Chegou bem? Senta aí, que o café tá passando.'],
  ['aposentado', 'Aposentei na segunda. Na terça eu já tava consertando cerca, uai.'],
  ['artesanal', 'Agora inventei de fazer cerveja em casa. Artesanal, viu? Coisa fina!'],
  ['trovao', 'A primeira leva estourou de madrugada. Achei que era trovão, sô!'],
  ['remedio', 'A Lurdinha provou a segunda. Disse que pra remédio tava boa.'],
  ['cafe', 'Na terceira eu botei café. Ficou preta que nem a noite. Boa demais!'],
  ['sumiu', 'Sumiu uma garrafa da prateleira. E a Lurdinha tá rindo à toa...'],
  ['hortela', 'Achei hortelã no meu barril! Nem a cerveja escapa de verdura, uai!'],
  ['segredo', 'Cerveja com hortelã... Ficou boa, {sobrinho}. Não conta pra Lurdinha!'],
] as const

const CHAT = [
  ['descanso', 'Vim pra vila descansar. Descansei de manhã. De tarde já deu, uai.'],
  ['terra', 'Terra é que nem gente: ocê cuida um tiquinho todo dia e ela responde.'],
  ['galo', 'No sítio eu acordava com o galo. Aqui quem acorda o galo sou eu!'],
  ['medida', 'Mede duas vezes e corta uma. Eu meço três, que a vista já não ajuda.'],
  ['prego', 'Prego torto a gente desentorta. Gente torta dá mais trabalho, sô.'],
  ['madeira', 'Madeira boa tem cheiro, uai. Cheira só.'],
  ['regra', 'Café é pra começar o serviço. Cerveja, só depois que ele acaba.'],
  ['pintado', 'Do tamanho que a Ana conta, aquele pintado nem cabia no rio, uai!'],
  ['cida', 'A Cida bate ferro, eu bato prego. Ninguém dorme até tarde nessa vila!'],
  ['patricia', 'A Patricia trabalha até escurecer e esquece de comer. Que orgulho, sô!'],
  ['couve', 'A Lurdinha bota couve no meu feijão e acha que eu não vejo, uai.'],
  ['salada', 'Se a Lurdinha perguntar, {sobrinho}, eu comi a salada. Toda, viu?'],
  ['vila', 'Essa vila já foi animada demais da conta. Um dia volta a ser.'],
  ['sino', 'O sino da capela tá quietinho faz tempo...'],
] as const

const MOMENTS = {
  chuva: 'Chuva boa pra um café! Meu telhado só tem duas goteiras, uai.',
  energia: 'Que canseira é essa, {sobrinho}? Quem trabalha bem também senta, uai.',
  cedo: 'Dia, {sobrinho}! Já tomei três cafés e serrei duas tábuas. E ocê?',
  almoco: 'Hora do almoço! Feijão, carne e farofa. A salada eu deixo pro boi.',
  tarde: 'Encerrei por hoje. Agora é tirar a botina e abrir uma gelada, sô.',
} as const

export const CEDINHO = new Storyteller({
  storyMarker: 'cedinho:cerveja:',
  momentMarker: 'cedinho:hoje:',
  tale: TALE,
  chat: CHAT,
  moments: MOMENTS,
})
