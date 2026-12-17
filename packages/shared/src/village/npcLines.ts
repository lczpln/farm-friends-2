import type { VillageNpcId } from './villageNpcs'

/**
 * What each NPC says when a player talks to them in M4 (pt-BR; Tio Cedinho in Minas speech). The room picks the
 * line, the client shows it (`{sobrinho}` becomes sobrinho or sobrinha, as on the farm-creation talk). Their real business (the fair, the forge, repairs) comes in later stages.
 */
export const NPC_LINES: Readonly<Record<VillageNpcId, readonly string[]>> = {
  lurdinha: [
    'Bom dia, meu bem! A venda tá sempre aberta pra você.',
    'Passa na banca, que todo dia chega coisa nova da feira.',
    'Ô, que bom te ver por aqui! Como vai a roça?',
    'Se precisar de semente, é só falar com a Tia.',
  ],
  cida: [
    'Opa! A forja era do meu pai. Agora quem bate o ferro sou eu.',
    'Ferramenta boa é ferramenta bem temperada.',
    'Cuidado com as faíscas, viu?',
    'Bronze, prata, ouro... um dia eu forjo tudo isso pra você.',
  ],
  zeca: [
    'Hum. O rio já foi cheio de peixe, sabe...',
    'Na minha época a gente pescava traíra do tamanho de um braço.',
    'O rio sabe de muita coisa. É só saber escutar.',
    'Hum... bom dia.',
  ],
  cedinho: [
    'Ô, {sobrinho}! Chegou bem? Tá cuidando direitinho da terra?',
    'Essa vila já foi animada demais da conta. Um dia volta a ser.',
    'Passa aqui pra um cafezinho qualquer hora, uai.',
    'O sino da capela tá quietinho faz tempo...',
    'Telhado, cerca, galinheiro... ainda dou conta de tudo, sô.',
    'Madeira boa tem cheiro, uai. Cheira só.',
    'Precisando de obra na roça, é só me chamar.',
  ],
}

/**
 * What an NPC says when a player delivers their order on the board (#194): one drawn at random by the room. Written
 * for the owner's review; `{item}` becomes the delivered item's name in lower case, `{sobrinho}` as above. Item names
 * are of both genders (a pedra, o tomate), so a line never puts an article or an adjective on `{item}`.
 */
/**
 * The note an NPC leaves on the mural for a delivery while the village sleeps (19h-5h, Lucas 2026-12-17): the pay is
 * already there, they fetch the goods early. `{sobrinho}` as above.
 */
export const ORDER_NOTES: Readonly<Record<'lurdinha' | 'cida' | 'cedinho', readonly string[]>> = {
  lurdinha: ['Passo cedinho pra buscar. O pagamento já tá aí, meu bem.'],
  cida: ['Passo cedo pra buscar. O pagamento já tá aí.'],
  cedinho: ['Passo cedo pra buscar, {sobrinho}. O pagamento já tá aí.'],
}

export const ORDER_LINES: Readonly<Record<'lurdinha' | 'cida' | 'cedinho', readonly string[]>> = {
  lurdinha: [
    'Ai, que beleza! Isso aqui vai voar da banca amanhã cedo.',
    'Você é um anjo, meu bem. Toma aqui o seu, contadinho.',
    'Olha só, {item} de primeira! A freguesia vai brigar.',
  ],
  cida: [
    'Isso mesmo! Com {item} assim a forja não para essa semana.',
    'Trabalho bem feito. Tá aqui o combinado, nem um tostão a menos.',
    'Valeu! Meu pai dizia: quem traz o material escolhe o cabo.',
  ],
  cedinho: [
    'Eita, {sobrinho}! Trabalha que nem o tio, sô.',
    'Que capricho! Com {item} assim sai coisa boa, uai.',
    'Ô, chegou na hora! Leva o seu e passa pra um café depois.',
  ],
}
