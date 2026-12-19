import { REPAIR_REFUSAL, type RepairRefusal } from '../repairs/repairs'
import type { VillageNpcId } from './villageNpcs'

/**
 * The room picks each villager's line. The client fills in `{sobrinho}` and `{primo}` for the player's character.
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
  ana: [
    'Sabia que eu ganhei o Torneio do Rio Grande? Três vezes. Três!',
    'Essa medalha aqui? Um pintado deste tamanho. Ninguém acreditou.',
    'Quer aprender a pescar, {primo}? Comigo até quem nunca viu um anzol fisga peixe.',
    'Segredo de campeã: paciência na linha, pulso firme na fisgada.',
    'Lambari é aquecimento. Com uma vara boa, aí sim a gente conversa.',
    'Eu aprendi a pescar nesse rio. Ainda vai dar peixe de medalha de novo, pode escrever.',
    'Tio Cedinho diz que eu puxei a ele na teimosia. Eu digo que puxei na pontaria.',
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

/**
 * Tio Cedinho at the carpentry (#273): a line when he takes a repair job (the room draws one), and one per refusal of
 * `orderRepair` (#271). `{sobrinho}` as above; `{n}` is the number the refusal is about (what is missing, the Nível).
 * Written for the owner's review: "Uma obra de cada vez!" is his (#242), the rest are defaults.
 */
export const CARPENTRY_LINES: {
  readonly taken: readonly string[]
  readonly refusals: Readonly<Record<RepairRefusal, string>>
} = {
  taken: [
    'Sabia que você ia precisar de ajuda, {sobrinho}.',
    'Dei o sítio pra descansar e olha eu aqui de novo, uai.',
    'Aposentado que nada. Cadê o martelo?',
  ],
  refusals: {
    [REPAIR_REFUSAL.busy]: 'Uma obra de cada vez!',
    [REPAIR_REFUSAL.coins]: 'Falta dinheiro, {sobrinho}.',
    [REPAIR_REFUSAL.wood]: 'Falta material: {n} de madeira.',
    [REPAIR_REFUSAL.stone]: 'Falta material: {n} de pedra.',
    [REPAIR_REFUSAL.bars]: 'Falta material: {n} barras de cobre.',
    [REPAIR_REFUSAL.level]: 'Ainda não, {sobrinho}. Volta no Nível {n}.',
    [REPAIR_REFUSAL.soon]: 'Isso aí fica pra mais tarde, {sobrinho}.',
    [REPAIR_REFUSAL.done]: 'Isso aí já tá novinho, uai.',
    [REPAIR_REFUSAL.away]: 'Chega mais perto, {sobrinho}, que o tio não escuta bem.',
  },
}
