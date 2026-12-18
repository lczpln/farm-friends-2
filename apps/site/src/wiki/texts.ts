/**
 * Every wiki text that is not a game number, in pt-BR: section intros, what a villager does, what a piece is for. A
 * text never holds a game number: where a sentence needs one it is a function that takes the value, and the view fills
 * it from @ff2/shared. Update these in the same PR that changes the game system they describe.
 */
import type { AreaTool, ForgeTool, WaterNeed, WorkAreaShape } from '@ff2/shared'

export const PAGE = {
  title: 'Wiki do sítio',
  intro:
    'O guia do sítio: quanto tempo cada coisa leva, quanto custa, quanto vende e em que nível se abre. Tudo vem direto das regras do jogo.',
  searchLabel: 'Buscar na wiki',
  searchPlaceholder: 'Buscar: milho, mina, nível 22...',
  clear: 'Limpar busca',
  nothing: 'Nada encontrado. Tente outra palavra.',
  results: (count: number): string => (count === 1 ? '1 resultado' : `${count} resultados`),
  indexLabel: 'Seções',
  footer: 'Farm Friends. Wiki feita direto das regras do jogo.',
  play: 'Jogar',
  top: 'Voltar ao topo',
  home: 'Página inicial',
} as const

export const SECTION_TEXT = {
  niveis: {
    title: 'O que cada nível libera',
    icon: 'estrela',
    intro: 'Cada linha é um nível do jogo e as coisas novas que ele abre.',
  },
  culturas: {
    title: 'Culturas',
    icon: 'milho',
    intro: (count: number): string =>
      `As ${count} culturas do jogo. Preço de venda é o do Danilo, que leva a caixa de envio à meia-noite, para a qualidade Comum. Uma semente planta uma cova, e a cova dá as unidades do cartão.`,
    profitNote:
      'Lucro por colheita = venda × unidades − semente. Lucro por hora divide isso pelo tempo de crescer, numa cova só, sem estrela.',
  },
  estrelas: {
    title: 'Estrelas e qualidade',
    icon: 'estrela-selo',
    intro: 'Toda colheita pode vir com estrela, e a estrela multiplica o preço (arredondado pra baixo).',
  },
  xp: {
    title: 'Nível, XP e energia',
    icon: 'energia',
  },
  ferramentas: {
    title: 'Horta e ferramentas',
    icon: 'ferramenta-enxada-prata',
  },
  mina: {
    title: 'Mina',
    icon: 'minerio-ouro',
  },
} as const

export const SORT_LABEL = { level: 'Por nível', hour: 'Lucro por hora', harvest: 'Lucro por colheita' } as const
export const SORT_GROUP = 'Ordenar culturas'
export const LEVEL_RANGE_GROUP = 'Mostrar níveis'
export const LEVEL_RANGE_ALL = 'Todos'
export const levelRangeLabel = (from: number, to: number): string => `${from} a ${to}`

export const CROP_STAT = {
  grow: 'Cresce',
  seed: 'Semente',
  sell: 'Venda/un.',
  units: 'Unidades',
  harvest: 'Colheita',
  xp: 'XP',
  profitPerHour: 'Lucro por hora',
  profitPerHarvest: 'Lucro por colheita',
  level: 'Nível',
  water: 'Água',
  climate: 'Clima',
  rain: 'Não gosta de chuva',
} as const

export const WATER_LABEL: Record<WaterNeed, string> = {
  low: 'pouca água',
  medium: 'água média',
  high: 'muita água',
}

export const WATERING = {
  title: 'Rega',
  intro: (floor: string, max: string): string =>
    `Uma rega molha a cova por pelo menos ${floor}. O tempo do lugar estica isso até ${max}, e chuva forte molha todas as covas.`,
  note: (share: string): string =>
    `A cova pode ser regada de novo quando restar menos de ${share} da água. Cada carga do regador molha uma vez.`,
} as const

export const SEEDS = {
  title: 'Sementes',
  start: (reis: string, seeds: string): string => `Começo do jogo: ${reis} e ${seeds}.`,
  crate:
    'Caixote de sementes da Tia Lurdinha, na porteira: as culturas básicas nunca acabam, e todo dia, à meia-noite de Brasília, saem sementes do dia, em quantidade limitada.',
  climate:
    'Clima: cada cultura cresce na velocidade cheia dentro da sua faixa de temperatura, e algumas não gostam de chuva. Se a maior parte do crescimento foi fora de época, a colheita tem um teto de estrelas.',
} as const

export const QUALITY = {
  tableHead: ['Qualidade', 'Preço'],
  how: 'Como sai a estrela',
  care: (min: string): string =>
    `Cuidado é a parte do tempo de crescer em que a cova ficou molhada. Abaixo de ${min} de cuidado não sai estrela nenhuma.`,
  chance: (base: string, perLevel: string, cap: string, top: string): string =>
    `Chance de estrela: ${base}, mais ${perLevel} por nível acima do nível da cultura (até +${cap}), vezes o cuidado. No máximo ${top}.`,
  shares: (best: number, bestShare: string, second: number, secondShare: string, minCare: string): string =>
    `Das colheitas com estrela: ${bestShare} saem com ${best} estrelas, ${secondShare} com ${second} e o resto com a primeira. ${best} estrelas só com ${minCare} de cuidado ou mais.`,
  season: (cap: number): string => `Fora de época: no máximo ${cap} estrelas.`,
} as const

export const ENERGY = {
  title: 'Energia',
  bar: (base: number, step: number, every: number, cap: number, capLevel: number): string =>
    `Começa em ${base} e ganha +${step} a cada ${every} níveis, até ${cap} no nível ${capLevel}.`,
  afterCap: (step: number, every: number): string => `Depois disso, +${step} a cada ${every} níveis, sem teto.`,
  regen: (awake: string, asleep: string, bed: string): string =>
    `Volta ${awake} por minuto acordado e ${asleep} por minuto dormindo, vezes a cama (${bed} na primeira).`,
  cast: (energy: number): string => `Lançar a vara gasta ${energy}.`,
  costs: (till: number, plant: number, water: number, harvest: number): string =>
    `Gasto: arar ${till}, plantar ${plant}, regar ${water}, colher ${harvest}.`,
  areaTitle: 'Enxada e regador em área',
  areaNote: 'Energia por toque. Em área custa mais por toque e menos por cova.',
  areaHead: ['Formato', 'Enxada', 'Regador'],
  levelEnergy: (level: number, energy: number): string => `Nível ${level} · ${energy} de energia`,
} as const

export const XP = {
  title: 'XP',
  oldCurve: (scale: number, until: number): string =>
    `Até o nível ${until}, o XP pra passar de nível segue a curva do jogo antigo, vezes ${scale}.`,
  table: (from: number, after: string): string =>
    `Do nível ${from} em diante segue a tabela, e depois do último ponto dela sobe ${after} por nível.`,
  rested: (share: string, cap: string): string =>
    `XP descansado: fora do jogo você acumula ${share} do nível por hora, até ${cap}. Enquanto ele durar, a colheita ganha o mesmo tanto de XP a mais.`,
  restedCap: (spans: number): string => (spans === 1 ? 'um nível inteiro' : `${spans} níveis inteiros`),
  tableTitle: 'XP e energia por nível',
  head: { level: 'Nível', span: 'XP do nível', total: 'XP total', energy: 'Energia' },
} as const

export const AREA_SHAPE: Record<WorkAreaShape, string> = {
  one: 'Uma cova',
  line: 'Linha de 3',
  cross: 'Cruz de 5',
  square: 'Quadrado 3×3',
}

export const TOOL_NAME: Record<ForgeTool, string> = {
  regador: 'Regador',
  enxada: 'Enxada',
  picareta: 'Picareta',
  machado: 'Machado',
}
export const AREA_TOOL_LABEL: Record<AreaTool, string> = { enxada: 'Enxada', regador: 'Regador' }
/** Tier names by tier number: 0 is the start tool. */
export const TIER_NAME = ['ferro', 'bronze', 'prata', 'ouro'] as const
export const toolWithTier = (tool: ForgeTool, tier: number): string =>
  `${TOOL_NAME[tool]} de ${TIER_NAME[tier] ?? ''}`.trim()
/** Icon id of a tool at a tier (the start tier has no suffix). */
export const toolIcon = (tool: ForgeTool, tier: number): string =>
  tier === 0 ? `ferramenta-${tool}` : `ferramenta-${tool}-${TIER_NAME[tier]}`

export const GARDEN = {
  title: 'Horta cercada',
  head: ['Nível', 'Tamanho', 'Covas', 'Preço'],
  size: (cols: number, rows: number): string => `${cols} × ${rows}`,
  free: 'Grátis',
  note: 'Cada passo só abre depois de pago, no portão da horta.',
} as const

export const CAN = {
  title: 'Regador',
  charges: (counts: readonly number[]): string =>
    `Cargas por regador: ${counts.map((count, tier) => `${TIER_NAME[tier] ?? ''} ${count}`).join(', ')}.`,
} as const

export const FORGE = {
  title: 'Forja da Dona Cida',
  intro: (open: string, close: string): string =>
    `Aberta das ${open} às ${close} (Brasília). Fora do horário, o quadro na porta aceita o pedido e o Danilo entrega à meia-noite.`,
  head: ['Ferramenta', 'Bronze', 'Prata', 'Ouro'],
  cell: (level: number, reis: string, bars: number, barName: string): string =>
    `Nível ${level} · ${reis} · ${bars} × ${barName}`,
  barsTitle: 'Barras',
  smelt: (ores: number, bars: readonly string[]): string =>
    `Dona Cida funde ${ores} minérios do mesmo metal em uma barra (${bars.join(', ').toLowerCase()}), pronta quando o dia da mina vira. Minério e barra não se vendem.`,
} as const

export const MINE = {
  open: (level: number): string => `Abre no nível ${level}, com a carta da Dona Cida.`,
  floors: (floors: number, band: number, stops: string): string =>
    `${floors} andares em faixas de ${band}. O carrinho para nos andares ${stops}.`,
  rocks: (small: number, big: number, hitsSmall: number, hitsBig: number): string =>
    `Cada andar tem ${small + big} pedras: ${small} pequenas (${hitsSmall} batidas) e ${big} grandes (${hitsBig} batidas).`,
  reset: (hour: number): string => `As pedras voltam às ${hour}h, junto com o sino da vila.`,
  energy: (energy: number): string => `Cada batida da picareta gasta ${energy} de energia. Andar na mina é de graça.`,
  share: (players: number): string => `Até ${players} jogadores dividem a mesma cópia de um andar.`,
  passage: (hits: number, energy: number): string =>
    `Pedra da passagem: ${hits} batidas no total, de todo mundo, e ${energy} de energia cada.`,
  oreHead: ['Minério', 'Pedra', 'Batidas', 'Rende', 'Picareta'],
  size: { small: 'pequena', big: 'grande' },
  oddsTitle: 'Chance de cada minério por andar',
  oddsHead: ['Andar', 'Cobre', 'Prata', 'Ouro', 'Pedra'],
  oddsNote: 'Percentual das pedras do andar. A chance de cada minério muda com o andar.',
  pickaxe: (tier: string, level: number | undefined): string =>
    level === undefined ? 'Qualquer picareta' : `Picareta de ${tier} (nível ${level})`,
  yield: (min: number, max: number): string => (min === max ? `${min}` : `${min} a ${max}`),
} as const

export const UNLOCK = {
  seed: (name: string): string => `Semente de ${name.toLowerCase()}`,
  energy: (amount: number, total: number): string => `+${amount} de energia (total ${total})`,
  garden: (cols: number, rows: number, plots: number): string => `Horta ${cols} × ${rows} (${plots} covas)`,
  mine: 'A mina abre',
  spot: (name: string): string => `Pesca: ${name}`,
  rod: (name: string): string => name,
  area: (shape: string, tool: string): string => `${tool}: ${shape.toLowerCase()}`,
} as const
