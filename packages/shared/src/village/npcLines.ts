import { REPAIR_REFUSAL, type RepairRefusal } from '../repairs/repairs'
import type { VillageNpcId } from './villageNpcs'

export const REPAIR_FINISH_LINES = [
  'Pronto. Agora deixa eu voltar pra minha rede.',
  'Ficou bom, né? Pode chamar o tio de novo, sô.',
] as const
export const GREENHOUSE_UPGRADE_LINE = 'Por fora é igual, por dentro cabe mais. Segredo de carpinteiro.'

/** One prize, one pintado. Each retelling makes the same fish longer. */
const ANA_TALE = [
  ['premio', 'Ganhei o prêmio de pesca, {primo}! Um pintado de um metro!'],
  ['gatos', 'Meus gatos? Pancho, Pantufa e Pandora. Só pescam no meu balde.'],
  ['fita', 'O pintado do prêmio? Um metro e meio. Medi com a fita do tio!'],
  ['pancho', 'O Pancho mia quando a boia afunda. Pra que sininho?'],
  ['dois', 'Dois metros tinha aquele pintado! O tio Cedinho até largou o café.'],
  ['pantufa', 'Fui pegar a peneira pra pescar. A Pantufa tava dormindo nela.'],
  ['tres', 'Três metros! Dizem que o peixe cresce cada vez que eu conto.'],
  ['pandora', 'A Pandora viu a pesagem. Vai lá perguntar se ela desmente!'],
  ['quatro', 'Quatro metros de pintado! E a vila acha que inventei o prêmio.'],
] as const

/** Once the story is told, stay off measurements. */
const ANA_CHAT = [
  ['anzol', 'Quer aprender a pescar, {primo}? Eu levo a vara. Você distrai os gatos.'],
  ['fila', 'É só eu pegar a vara que o Pancho já entra na fila do almoço.'],
  ['rio', 'Aprendi a pescar nesse rio. Ainda quero ver ele cheio de peixe.'],
  ['novelo', 'A Pantufa enrolou minha linha toda. E olha que nem era novelo!'],
  ['fisgada', 'Espera a boia sumir, {primo}. Aí, sim, dá a fisgada!'],
  ['lambari', 'Pesquei um lambari. A Pandora jura que foi ela. Puxou a quem, hein?'],
] as const

const ANA_LINES = [...ANA_TALE, ...ANA_CHAT]
const TIPS = [
  ['fisgada', 'Espera a boia afundar. Viu o sinal de exclamação? Toca!'],
  ['ritmo', 'Pega o ritmo, {primo}! Toca quando os dois aros se juntarem.'],
  ['finta', 'Aro vermelho? É finta! Deixa passar sem tocar.'],
  ['chuva', 'Começou a chover? Pega a vara! O peixe morde mais depressa.'],
  ['noite', 'Quer pegar bagre no rio? Vai de noite, que de dia ele nem belisca.'],
  ['bolsa', 'Guarda um espaço na Bolsa, senão nem dá pra jogar a linha.'],
  ['album', 'Cada espécie nova no álbum dá XP extra, {primo}!'],
  ['vara', 'Com uma vara melhor, sobra mais tempo pra acertar o toque.'],
] as const

export const ANA_TIPS = TIPS.map(([, text]) => text)

/** Tips and chat have separate per-player markers. Only the tale is told once. */
export function nextAnaLine(seen: string[], tip = false): number {
  const prefix = tip ? 'ana:dica:' : 'ana:pintado:'
  const lines = tip ? TIPS : ANA_LINES
  const marker = seen.findIndex((id) => id.startsWith(prefix))
  const last = seen[marker]?.slice(prefix.length)
  const next = lines.findIndex(([id]) => id === last) + 1
  const index = next < lines.length ? next : tip ? 0 : ANA_TALE.length
  seen[marker < 0 ? seen.length : marker] = prefix + lines[index]![0]
  return index
}

/**
 * The room picks each villager's line. The client fills in `{sobrinho}` and `{primo}` for the player's character.
 */
export const NPC_LINES: Readonly<Record<VillageNpcId, readonly string[]>> = {
  patricia: [
    'Oi, oi! Veio ver as galinhas? Tão gordinhas hoje!',
    'A mãe disse que você passou na banca dela. Leva uma galinha também!',
    'O Danilo jura que as minhas galinhas reconhecem ele. Bobo.',
  ],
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
  ana: ANA_LINES.map(([, text]) => text),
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
    [REPAIR_REFUSAL.blocked]: 'Abre espaço na ponta da bica pro tio esticar o cano!',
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
