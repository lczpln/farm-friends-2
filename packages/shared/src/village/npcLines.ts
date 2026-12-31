import type { PlayerDoc } from '../player/PlayerDoc'
import { CAUSOS, advanceCauso } from '../causoMemories'
import { meetsCausoRequirements } from '../player/causo'
import { REPAIR_REFUSAL, type RepairRefusal } from '../repairs/repairs'
import { CEDINHO } from './cedinhoLines'
import { GUILHERME_LINES } from './guilhermeLines'
import { LURDINHA } from './lurdinhaLines'
import { nextInTurn } from './nextInTurn'
import { WILSO } from '../brejo/wilsoLines'
import type { NPC } from '../npcs/npcs'
import type { OrderNpc } from './orders'
import type { VillageNpcId } from './villageNpcs'

export const REPAIR_FINISH_LINES = [
  'Prontinho! Balancei e não caiu. Pode usar sem medo, uai!',
  'Serviço pronto! Agora sim: rede, botina no chão e uma gelada.',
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
  [
    'pandora',
    'A Pandora viu a pesagem! Espia debaixo da ponte, no Rio da estrada. Se ela miar, é porque eu não minto!',
  ],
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
const ANA_PREFIX = 'ana:pintado:'
const WITNESS_LINE = ANA_LINES.findIndex(([id]) => id === 'pandora')

export const PANDORA = {
  requires: { riverAccess: true, caught: { fish: 'pintado', minimum: 1 } },
  clue: CAUSOS.pandora.steps[0],
  witnessed: CAUSOS.pandora.steps[1],
  told: CAUSOS.pandora.ending,
  ending:
    'Quatro peixes?! A Pandora tá contando errado! Era um pintado só... Os outros três só tavam nadando do lado dele!',
} as const

/** A saved marker alone must never bypass the requirements at the bridge or in the album. */
export function knowsPandoraClue(doc: PlayerDoc): boolean {
  return doc.story.seen.includes(PANDORA.clue) && meetsCausoRequirements(doc, PANDORA.requires)
}

export function witnessedPandora(doc: PlayerDoc): boolean {
  return doc.story.seen.includes(PANDORA.witnessed) && knowsPandoraClue(doc)
}

/** Older players may have passed the original weighing line before it gave a location.
 * An override commits only the progress for the line actually spoken. */
export function pandoraReply(doc: PlayerDoc, next: string[]): number | 'ending' | undefined {
  const { seen } = doc.story
  const marker = ANA_PREFIX + 'pandora'
  const offer = !seen.includes(marker) && next.includes(marker)
  if (!meetsCausoRequirements(doc, PANDORA.requires)) {
    if (!offer) return
    // Keep talking normally. The marker past the clue lets Ana offer it later.
    const line = nextAnaLine(next)
    doc.story.seen = next
    return line
  }
  if (advanceCauso(doc, 'pandora', PANDORA.told)) {
    return 'ending'
  }
  if (!seen.includes(PANDORA.clue)) {
    const current = ANA_LINES.findIndex(([id]) => seen.includes(ANA_PREFIX + id))
    if (current >= WITNESS_LINE) {
      advanceCauso(doc, 'pandora', PANDORA.clue)
      return WITNESS_LINE
    }
    if (offer) next.push(PANDORA.clue)
  }
}
const TIPS = [
  ['fisgada', 'Espera a boia afundar. Viu o sinal de exclamação? Toca!'],
  ['ritmo', 'Pega o ritmo, {primo}! Toca quando os dois aros se juntarem.'],
  ['finta', 'Aro vermelho? É finta! Deixa passar sem tocar.'],
  ['chuva', 'Começou a chover? Pega a vara! O peixe morde mais depressa.'],
  ['noite', 'Quer pegar bagre? Vai numa noite de chuva, {primo}!'],
  ['bolsa', 'Guarda um espaço na Bolsa, senão nem dá pra jogar a linha.'],
  ['album', 'Cada espécie nova no álbum dá XP extra, {primo}!'],
  ['vara', 'Com uma vara melhor, sobra mais tempo pra acertar o toque.'],
] as const

export const ANA_TIPS = TIPS.map(([, text]) => text)

/** Tips and chat have separate per-player markers. Only the tale is told once. */
export function nextAnaLine(seen: string[], tip = false): number {
  return tip ? nextInTurn(seen, 'ana:dica:', TIPS, 0) : nextInTurn(seen, ANA_PREFIX, ANA_LINES, ANA_TALE.length)
}

/** Who a player may ask for a word. */
export type TalkingNpcId = VillageNpcId | typeof NPC.wilso

/**
 * The room picks each NPC's line. The client fills in `{sobrinho}` and `{primo}` for the player's character.
 */
export const NPC_LINES: Readonly<Record<TalkingNpcId, readonly string[]>> = {
  patricia: [
    'Oi, oi! Veio ver as galinhas? Tão gordinhas hoje!',
    'Tem ração aqui também, viu? Minhas galinhas conhecem o barulho do saco de longe!',
    'O Danilo jura que as minhas galinhas reconhecem ele. Bobo.',
    'A mãe me deu três chás pro espirro. Agora eu espirro hortelã!',
    'O pai me ofereceu um sítio também. Mas quem ia cuidar da bicharada?',
  ],
  lurdinha: LURDINHA.lines,
  cida: [
    'Opa! A forja era do meu pai. Agora quem bate o ferro sou eu.',
    'Ferramenta boa é ferramenta bem temperada.',
    'Cuidado com as faíscas, viu?',
    'Cobre, prata, ouro... um dia eu forjo tudo isso pra você.',
  ],
  ana: ANA_LINES.map(([, text]) => text),
  cedinho: CEDINHO.lines,
  guilherme: GUILHERME_LINES,
  wilso: WILSO.lines,
}

/**
 * The note an NPC leaves on the mural for a delivery while the village sleeps (19h-5h, Lucas 2026-12-17): the pay is
 * already there, they fetch the goods early. As short as ORDER_LINES.
 */
export const ORDER_NOTES: Readonly<Record<OrderNpc, readonly string[]>> = {
  lurdinha: ['Passo cedinho. Já jantou?'],
  cida: ['Passo cedo pra buscar.'],
  cedinho: ['Passo cedo. Tem café?'],
  ana: ['Passo cedinho pra buscar!'],
  guilherme: ['Passo trotando cedinho!'],
  wilso: ['Passo cedo. Dorme bem, viu?'],
}

/**
 * What an NPC says when a player delivers their order on the board (#194): one drawn at random by the room. It is
 * written on the delivered ticket itself (Lucas 2026-12-24), so a line thanks in two short rows at most.
 */
export const ORDER_LINES: Readonly<Record<OrderNpc, readonly string[]>> = {
  lurdinha: ['Que capricho, meu bem!', 'Coisa boa da terra!', 'Fresquinho, de primeira!'],
  cida: ['Isso mesmo!', 'Trabalho bem feito.', 'Valeu! Tá aqui o combinado.'],
  cedinho: ['Trabalha que nem o tio, sô!', 'Que capricho, uai!', 'Ô, chegou na hora!'],
  ana: ['Mão boa, hein?', 'Eita, que beleza!', 'Chegou na hora certa!'],
  guilherme: ['Iiirrrí! Valeu, bicho!', 'A tropa agradece, bicho!', 'O Robson sentiu o cheiro!'],
  wilso: ['Equilíbrio perfeito!', 'Que cheirinho bom, hein?', 'A natureza caprichou!'],
}

/**
 * Tio Cedinho at the carpentry (#273): a line when he takes a repair job (the room draws one), and one per refusal of
 * `orderRepair` (#271). `{sobrinho}` as above; `{n}` is the number the refusal is about (what is missing, the Nível).
 * "Uma obra de cada vez!" is Lucas's own (#242).
 */
export const CARPENTRY_LINES: {
  readonly taken: readonly string[]
  readonly refusals: Readonly<Record<RepairRefusal, string>>
  /** A work the player pays in more than wood and stone. */
  readonly materials: string
  /** The coop or the barn has no room to grow where it stands. */
  readonly noRoom: { readonly coop: string; readonly barn: string }
} = {
  taken: [
    'Deixa comigo, {sobrinho}. É só o tempo de acabar esse café.',
    'Bora! Ficar parado me dá coceira, sô.',
    'Aposentado que nada. Cadê o martelo?',
  ],
  refusals: {
    [REPAIR_REFUSAL.blocked]: 'Abre espaço na ponta da bica pro tio esticar o cano!',
    [REPAIR_REFUSAL.busy]: 'Uma obra de cada vez!',
    [REPAIR_REFUSAL.coins]: 'Falta dinheiro, {sobrinho}. O tio é bom, mas prego custa!',
    [REPAIR_REFUSAL.wood]: 'Falta material: {n} de madeira. Sem tábua eu só faço sombra, uai.',
    [REPAIR_REFUSAL.stone]: 'Falta material: {n} de pedra. Sem pedra a parede cai, sô.',
    [REPAIR_REFUSAL.bars]: 'Falta material: {n} barras de cobre.',
    [REPAIR_REFUSAL.level]: 'Ainda não, {sobrinho}. Volta no Nível {n}.',
    [REPAIR_REFUSAL.soon]: 'Isso aí fica pra mais tarde, {sobrinho}.',
    [REPAIR_REFUSAL.done]: 'Isso aí já tá novinho, uai.',
    [REPAIR_REFUSAL.away]: 'Chega mais perto, {sobrinho}, que o tio não escuta bem.',
  },
  materials: 'Falta material, {sobrinho}. Dá uma olhada na Bolsa e volta aqui.',
  noRoom: {
    coop: 'Aí não cabe, {sobrinho}. Muda o galinheiro de lugar que o tio aumenta.',
    barn: 'Aí não cabe, {sobrinho}. Muda o celeiro de lugar que o tio aumenta.',
  },
}
