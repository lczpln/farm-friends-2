/**
 * Every wiki text that is not a game number, in pt-BR: section intros, what a villager does, what a piece is for. A
 * text never holds a game number: where a sentence needs one it is a function that takes the value, and the view fills
 * it from @ff2/shared. Update these in the same PR that changes the game system they describe.
 */
import { workArea } from '@ff2/shared'
import type {
  AreaTool,
  CookingSpot,
  CropRole,
  ForgeTool,
  MineOre,
  VillageNpcId,
  WaterNeed,
  WorkAreaShape,
} from '@ff2/shared'

export const PAGE = {
  title: 'Wiki do sítio',
  intro:
    'Tudo o que você precisa saber para cuidar do seu sítio: o que plantar, quanto custa, quanto rende e o que cada nível libera.',
  searchLabel: 'Buscar na wiki',
  searchPlaceholder: 'O que você quer saber?',
  clear: 'Limpar busca',
  nothing: 'Não encontrei nada com isso. Tente outra palavra.',
  results: (count: number): string => (count === 1 ? `${count} resultado` : `${count} resultados`),
  best: (count: number): string => `As ${count} melhores respostas`,
  closest: 'Não achei tudo o que você procurou. Veja o que é mais parecido:',
  corrected: (words: string): string => `Mostrando resultados para “${words}”.`,
  indexLabel: 'Seções',
  footer: 'Farm Friends, um jogo de fazenda para jogar com a família e os amigos.',
  play: 'Jogar',
  top: 'Voltar ao topo',
  /** After following a link to a thing: over the name of the subject it was tapped in, or over what was searched. */
  backTo: 'Voltar para',
  backToSearch: 'Voltar para a busca',
  home: 'Página inicial',
} as const

/** The columns of what a thing sells for, with none to three stars. */
export const SALE = {
  label: 'Venda',
  /** Said to who hears the page: the stars are pictures. */
  stars: (count: number): string => (count === 1 ? 'com uma estrela' : `com ${count} estrelas`),
} as const

export const SECTION_TEXT = {
  niveis: {
    title: 'O que cada nível libera',
    icon: 'estrela',
    intro: 'Veja tudo o que você desbloqueia a cada nível, das sementes novas às ferramentas melhores.',
  },
  culturas: {
    title: 'Culturas',
    icon: 'milho',
    intro: (count: number): string =>
      `São ${count} culturas para plantar, e cada semente ocupa um canteiro. Nos cartões:`,
    card: [
      'A quantidade é fixa: a cultura dá sempre o mesmo tanto por colheita. O que muda são as estrelas, que aumentam o preço de cada unidade.',
      'O lucro é o que sobra da venda de tudo depois de pagar a semente. O primeiro valor é sem estrelas; o segundo, com três.',
      'O lucro por hora considera o tempo que a planta leva para crescer. Ele vale para quem colhe assim que fica pronta e já planta de novo.',
    ],
  },
  estrelas: {
    title: 'Estrelas e qualidade',
    icon: 'estrela',
    intro:
      'O que você planta, pesca, cria e cozinha pode vir com estrelas, e cada estrela aumenta o preço de venda. O XP não muda.',
  },
  xp: {
    title: 'Nível, XP e energia',
    icon: 'energia',
  },
  ferramentas: {
    title: 'Horta e ferramentas',
    icon: 'ferramenta-enxada',
  },
  carpintaria: {
    title: 'Obras e carpintaria',
    icon: 'desbloqueio-galinheiro',
    intro: (open: number, close: number) =>
      `Fale com o Tio Cedinho na vila para pedir consertos e construções (aba Obras) ou a reforma da casa (aba Casa). Ele faz uma obra por vez, das ${open}h às ${close}h — o que faltar continua no dia seguinte. Enquanto estiver trabalhando na sua fazenda, ele não aparece na vila.`,
  },
  decoracao: {
    title: 'Decoração',
    icon: 'canteiro-de-margaridas',
    intro: 'Os enfeites ficam na aba Decoração do Tio Cedinho. Tudo o que você compra vai direto para a Bolsa.',
  },
  mina: {
    title: 'Mina',
    icon: 'minerio-ouro',
  },
  mato: {
    title: 'Mato, pedras e árvores',
    icon: 'tora',
    intro: 'O que cresce solto na fazenda, a ferramenta certa para cada recurso e o que você ganha ao limpar.',
  },
  pesca: {
    title: 'Pesca',
    icon: 'peixe-traira',
    intro: 'A coluna Venda mostra o preço sem estrelas e, ao lado, os valores com estrelas.',
  },
  bichos: {
    title: 'Galinheiro e celeiro',
    icon: 'ovo',
    intro: 'Os animais comem à meia-noite. Quem comeu dá ovo ou leite no dia seguinte.',
  },
  vila: {
    title: 'Vila e comércio',
    icon: 'moeda',
    intro: 'Onde vender, como funcionam as encomendas e o que cada morador faz.',
  },
  cavalos: {
    title: 'Cavalos',
    icon: 'cavalo',
    intro:
      'A cavalo você atravessa os mapas bem mais rápido do que a pé. Quem vende é o Guilherme, no estábulo da Vila do Sino, ao lado do coreto.',
  },
  roubo: {
    title: 'Roubo',
    icon: 'mao-pegar',
  },
  bolsa: {
    title: 'Bolsa e baú',
    icon: 'bolsa',
  },
} as const

export const SORT_LABEL = {
  level: 'Por nível',
  harvest: 'Lucro por colheita',
  xp: 'XP por colheita',
} as const
export const SORT_GROUP = 'Ordenar culturas'
export const LEVEL_RANGE_GROUP = 'Mostrar níveis'
export const LEVEL_RANGE_ALL = 'Todos'
export const levelRangeLabel = (from: number, to: number): string => `${from} a ${to}`

export const DECORATION_TEXT = {
  group: 'Filtrar enfeites por família',
  all: 'Todos',
  /** One piece's family; the filter buttons keep the shop's plural. */
  family: {
    Pequenos: 'Pequeno',
    Médios: 'Médio',
    Grandes: 'Grande',
    Sazonais: 'Sazonal',
    Raras: 'Raro',
    Feira: 'Feira',
  },
} as const

export const levelLabel = (level: number) => `Nível ${level}`

export const CROP_STAT = {
  grow: 'Cresce',
  seed: 'Semente',
  /** It may break after the bar, for a narrow column. */
  sell: 'Venda/\u200bun.',
  units: 'Dá sempre',
  /** What the seed's receipt in the game calls "Rende". */
  harvest: 'Vendendo tudo',
  xp: 'XP',
  profit: 'Lucro',
  profitPerHour: 'Lucro por hora',
  range: 'De zero a três estrelas:',
  level: 'Nível',
  water: 'Água',
  climate: 'Clima',
  rain: 'Não gosta de chuva',
} as const

export const CROP_ROLES = {
  title: 'Qual semente escolher',
  intro:
    'Cada semente traz uma etiqueta que resume seu ponto forte entre as do mesmo nível. Sementes de nível mais alto costumam render mais, independente da etiqueta.',
  bars: 'As barras de lucro e XP de cada cartão comparam uma colheita da semente com a de outras de nível próximo.',
  search: 'escolher semente etiqueta',
} as const
/**
 * What each kind of crop is good for (#324), beside the others of about its Nível, in the words of the seed's "i" in the
 * game; its name is `CROP_ROLE_LOOK`'s. The quick ones read as balanced.
 */
export const CROP_ROLE_GUIDE: Record<Exclude<CropRole, 'fast'>, string> = {
  steady:
    'Equilíbrio entre réis e XP. As mais rápidas pagam menos por colheita, mas permitem colher mais vezes — na dúvida, escolha a que fica pronta quando você puder voltar.',
  reis: 'Foco em dinheiro: paga mais réis e dá um pouco menos de XP.',
  xp: 'Foco em evolução: dá mais XP e paga menos réis.',
}

export const SEED_PICKER_TEXT = {
  title: 'Calculadora de sementes',
  intro: 'Diga o seu nível e o que você quer ganhar, e a calculadora mostra a melhor semente para plantar.',
  level: 'Seu nível',
  less: 'Um nível a menos',
  more: 'Um nível a mais',
  goal: 'O que você quer?',
  goals: { balance: 'Um pouco de cada' },
  degrees: 'Graus agora (°C)',
  cooler: 'Um grau a menos',
  warmer: 'Um grau a mais',
  degreesHint: 'Toque no relógio do jogo, na sua fazenda, para ver a temperatura. Se não souber, deixe em branco.',
  back: 'Quando você volta para colher?',
  anyTime: 'Tanto faz',
  best: 'Plante',
  next: 'Também são boas escolhas',
  /** How the seed was chosen, under it. */
  why: {
    reis: 'É a que costuma dar mais réis por colheita',
    xp: 'É a que dá mais XP por colheita',
    balance: 'É a Equilibrada que mais rende por colheita',
  },
  usualProfit: 'Lucro em média',
  ofLevel: ' no seu nível',
  atDegrees: (degrees: string): string => ` com ${degrees} °C`,
  readyIn: (time: string): string => ` entre as que ficam prontas em até ${time}`,
  /** Added when even the best seed is out of its range. */
  slower: (maxStars?: number): string =>
    ` Mesmo assim, ela cresce mais devagar${maxStars ? ` e só chega a ${maxStars} estrelas` : ''}.`,
  note: 'O lucro já desconta o preço da semente e vai da colheita sem estrelas até a melhor que dá para conseguir. A média já conta com as estrelas, que aparecem mais quando você está acima do nível da planta. O tempo é o da planta sempre regada, na temperatura que você disser ou na ideal se deixar em branco. Se esquentar, esfriar ou chover no meio do caminho, essa conta muda.',
} as const

export const NUMBERS_TITLE = 'Para quem gosta de números'

export const WATER_LABEL: Record<WaterNeed, string> = {
  low: 'Água baixa',
  medium: 'Água média',
  high: 'Água alta',
}

export const WATERING = {
  title: 'Rega',
  intro: (floor: string, max: string): string =>
    `Planta com sede não morre: ela apenas pausa o crescimento até ser regada. Regue uma vez por dia para ela continuar crescendo. A água dura pelo menos ${floor} e pode chegar a ${max} em dias frescos e úmidos.`,
  note: (share: string): string =>
    `Você já pode regar de novo quando sobrar menos de ${share} de água. Com o regador na mão, um contorno claro destaca os canteiros que aceitam água.`,
} as const

export const SEEDS = {
  title: 'Sementes',
  start: (reis: string, seeds: string): string => `Você começa com ${reis}, além de ${seeds}.`,
  crate: (basic: number, kinds: number, stock: number): string =>
    `Compre sementes a qualquer hora no caixote da Tia Lurdinha, ao lado da porteira. Na aba Sempre tem ficam as sementes até o nível ${basic}, com estoque infinito. Na aba Hoje chegam até ${kinds} tipos sorteados entre os que você já liberou, com ${stock} unidades de cada.`,
  climate: 'Cada cultura tem uma temperatura ideal; fora dela, cresce mais devagar. Veja como funciona em ',
} as const

export const QUALITY = {
  pricesTitle: 'Preços com estrelas',
  /** What can have stars, one chip each. */
  priced: {
    crops: 'Culturas',
    fish: 'Peixes',
    dishes: 'Pratos',
    fruits: 'Frutas',
    animalProducts: 'Ovo, leite, queijo e maionese',
  },
  how: 'Como conseguir estrelas',
  care: (min: string): string =>
    `Mantenha a terra sempre molhada. Se a planta passar menos de ${min} do crescimento com a terra úmida, a colheita vem sem estrelas.`,
  chance: (top: string): string =>
    `Seu nível também ajuda: quanto mais acima do nível da cultura você estiver, maior a chance de virem estrelas (até ${top} no total).`,
  shares: (best: number, minCare: string): string =>
    `Colheitas de ${best} estrelas são raras — para ter chance, mantenha a terra molhada durante pelo menos ${minCare} do crescimento.`,
  numbers: (base: string, perLevel: string, cap: string): string =>
    `Com a terra sempre molhada, a chance de sair estrela começa em ${base} e sobe ${perLevel} para cada nível seu acima do nível da cultura (até +${cap} de bônus). Quando vem estrela, a chance de cada qualidade é:`,
  season: (cap: number): string =>
    `Se a planta crescer a maior parte do tempo fora da temperatura ideal, a colheita chega no máximo a ${cap} estrelas.`,
  otherTitle: 'Estrelas em outras atividades',
  otherHead: ['Atividade', 'Como conseguir estrelas'],
  other: {
    luck: 'Se um amigo jogar pozinho na sua planta enquanto ela cresce, ela dá pelo menos uma estrela. Veja em ',
    fruits: (cap: number): string =>
      `A chance sobe com o seu nível acima do da árvore; fora da safra, chegam no máximo a ${cap} estrelas. Veja em `,
    fish: 'Depende de acertar os toques sem cair nas fintas e do seu nível. Veja em ',
    animals:
      'Alimentando os animais toda noite, as estrelas sobem aos poucos (o queijo fica com as do leite, e a maionese, com as do ovo). Veja em ',
    dishes: 'A qualidade acompanha o ingrediente com menos estrelas. Veja em ',
  },
} as const

export const ENERGY = {
  title: 'Energia',
  bar: (base: number, step: number, every: number, cap: number, capLevel: number): string =>
    `Arar, plantar, regar, cortar, minerar e pescar gastam energia. Você começa com ${base} pontos e ganha mais ${step} a cada ${every} níveis, até chegar a ${cap} no nível ${capLevel}.`,
  afterCap: (step: number, every: number): string =>
    `Depois desse nível, o limite continua subindo: mais ${step} ${step === 1 ? 'ponto' : 'pontos'} a cada ${every} níveis, sem teto.`,
  regen: (minutes: string): string => `A energia se recupera sozinha, mesmo com o jogo fechado: ${minutes}.`,
  perPoint: (minutes: number): string => (minutes === 1 ? 'um ponto por minuto' : `um ponto a cada ${minutes} minutos`),
  sleep: (times: string): string =>
    `Para recuperar mais depressa, entre em casa, toque na esteira e escolha Dormir. A energia volta ${times} mais rápido — e continua recuperando mesmo com o jogo fechado.`,
  eat: 'Comer um prato recupera energia na hora. Veja as receitas em ',
  acupuncture: (energy: number, more: number, level: number): string =>
    `A acupuntura do Wilso recupera ${energy} de energia na hora, e ${more} a partir do nível ${level} (uma vez por dia). Veja os preços na `,
  cast: (energy: number): string => `Cada lançamento da vara de pescar gasta ${energy} de energia.`,
  costs: (till: number, plant: number, water: number, harvest: number): string =>
    harvest === 0
      ? `Na horta, cada canteiro gasta ${till} de energia para arar, ${plant} para plantar e ${water} para regar. Colher não gasta energia.`
      : `Na horta, cada canteiro gasta ${till} de energia para arar, ${plant} para plantar, ${water} para regar e ${harvest} para colher.`,
  areaLink:
    'Enxadas e regadores melhores trabalham vários canteiros de uma vez e economizam energia. Veja a tabela em ',
  areaTitle: 'Enxada e regador em área',
  areaNote:
    'A tabela mostra a energia gasta por toque. Ferramentas melhores alcançam vários canteiros de uma vez e gastam menos energia por canteiro. Com a ferramenta na mão, toque no botão dela para alternar o formato.',
  areaHead: ['Formato', 'Enxada', 'Regador'],
  levelEnergy: (level: number, energy: number): string => `Nível ${level} · ${energy} de energia`,
} as const

export const XP = {
  title: 'XP',
  curve: 'Cada nível pede mais XP que o anterior. Confira os valores na tabela abaixo.',
  harvest: 'Colher é o que mais dá XP — o valor de cada cultura aparece no cartão dela.',
  side: (share: string): string =>
    `Cortar árvores, quebrar pedras, minerar e pescar também dão XP: cerca de ${share} do que a mesma energia renderia colhendo na horta.`,
  cooking: 'Cozinhar também dá XP ao retirar o prato pronto. Veja quanto cada receita rende em ',
  restedTitle: 'XP em dobro (descansado)',
  jar: 'Cada hora fora do jogo — ou dormindo na esteira — junta uma borboleta no pote da varanda (vaga-lumes à noite). Quando você entra na fazenda, elas deixam verde o anel do seu nível.',
  double:
    'Enquanto o anel estiver verde, suas colheitas dão XP em dobro. O bônus vale só para colheitas: cortar, quebrar pedras, minerar, pescar e cozinhar continuam dando o XP normal.',
  rested: (share: string, cap: string, hours: string): string =>
    `Cada hora descansada acumula bônus equivalente a ${share} do XP do seu nível, até o máximo de ${cap} (com ${hours} fora).`,
  restedCap: (spans: number): string => (spans === 1 ? 'um nível inteiro' : `${spans} níveis inteiros`),
  tableTitle: 'XP e energia por nível',
  search: 'subir de nível experiência descansado dobro borboleta vaga-lume pote',
  head: { level: 'Nível', span: 'XP do nível', total: 'XP total', energy: 'Energia' },
} as const

export const AREA_SHAPE: Record<WorkAreaShape, string> = {
  one: 'Um canteiro',
  line: `Linha de ${workArea(0, 0, { shape: 'line', axis: 'u' }).length} canteiros`,
  cross: `Cruz de ${workArea(0, 0, { shape: 'cross', axis: 'u' }).length} canteiros`,
  block: `Quadrado de ${workArea(0, 0, { shape: 'block', axis: 'u' }).length} canteiros`,
  square: `Quadrado de ${workArea(0, 0, { shape: 'square', axis: 'u' }).length} canteiros`,
}

export const TOOL_NAME: Record<ForgeTool, string> = {
  regador: 'Regador',
  enxada: 'Enxada',
  picareta: 'Picareta',
  machado: 'Machado',
}
export const AREA_TOOL_LABEL: Record<AreaTool, string> = { enxada: 'Enxada', regador: 'Regador' }
/** Tier names by tier number: 0 is the start tool. */
export const TIER_NAME = ['ferro', 'cobre', 'prata', 'ouro', 'diamante'] as const
export const toolWithTier = (tool: ForgeTool, tier: number): string =>
  `${TOOL_NAME[tool]} de ${TIER_NAME[tier] ?? ''}`.trim()
/** How each tier's icon id ends: the start tool has no ending, and copper keeps the id `bronze` it had. */
const TIER_ICON_SUFFIX = ['', '-bronze', '-prata', '-ouro', '-diamante'] as const
/** Icon id of a tool at a tier. */
export const toolIcon = (tool: ForgeTool, tier: number): string => `ferramenta-${tool}${TIER_ICON_SUFFIX[tier] ?? ''}`

export const GARDEN = {
  title: 'Horta cercada',
  head: ['Nível', 'Tamanho', 'Canteiros', 'Preço'],
  size: (cols: number, rows: number): string => `${cols} × ${rows}`,
  free: 'Grátis',
  note: 'Chegou ao nível necessário? Toque na placa ao lado do portão da horta e pague para ampliar.',
  blocked:
    'Se tiver alguma coisa sua bem onde a horta vai crescer, o jogo mostra o que precisa sair dali. É só mudar de lugar e tocar na placa de novo.',
  /** What people type to find its steps. */
  search: 'aumentar ampliar horta maior',
  second: 'Você também pode construir uma segunda horta com o Tio Cedinho. Veja o preço em ',
} as const

export const CAN = {
  title: 'Regador',
  charges: (counts: readonly number[]): string => {
    const items = counts.map((count, tier) => `${TIER_NAME[tier] ?? ''} (${count})`)
    const list = items.length > 1 ? `${items.slice(0, -1).join(', ')} e ${items.at(-1)}` : (items[0] ?? '')
    return `Cada canteiro gasta uma carga de água. A capacidade aumenta conforme o metal: ${list}. Quando acabar, encha no poço.`
  },
} as const

export const FORGE = {
  title: 'Forja da Dona Cida',
  intro: (open: string, close: string): string =>
    `Fale com a Dona Cida das ${open} às ${close} para melhorar ferramentas na hora. Fora desse horário, deixe o pedido no mural da porta e receba pelo correio às ${open} (sua ferramenta antiga continua funcionando até você retirar a nova).`,
  head: ['Ferramenta', 'Cobre', 'Prata', 'Ouro', 'Diamante'],
  axeBenefit: 'Machado melhor derruba árvores grandes e economiza batidas em cada corte. Veja em ',
  pickaxeBenefit: 'Picareta melhor quebra pedras e minérios mais duros com menos batidas. Veja em ',
  barsTitle: 'Barras',
  smeltHead: ['Barra', 'Minério', 'Preço da Dona Cida', 'Vende por'],
  smelt: (ores: number): string =>
    `Junte ${ores} minérios iguais para fundir uma barra na forja — ela chega pelo correio na manhã seguinte. As barras servem para ferramentas, obras e máquinas, e também compensam na venda (valem mais que os minérios e a fundição juntos).`,
} as const

export const CARPENTRY = {
  title: 'Como pedir uma obra',
  head: ['Obra', 'Nível', 'Preço', 'Materiais', 'Trabalho'],
  pricesTitle: 'Preços dos consertos',
  decoration: (name: string, seasonal: boolean) => `Decoração · ${name}${seasonal ? ' (só na época)' : ''}`,
} as const

export const MINE = {
  exploreTitle: 'Como entrar e explorar',
  rocksTitle: 'Pedras, energia e minérios',
  open: (level: number): string =>
    `Ao chegar ao nível ${level}, a Dona Cida envia uma carta. Leia a carta no correio para liberar a mina — a entrada fica no Morro de todos, numa clareira depois da ponte.`,
  floors: (floors: number, stops: string): string =>
    `A mina se chama A Lavra e tem ${floors} andares. A caçamba leva direto aos andares ${stops}, desde que você já tenha chegado lá a pé.`,
  wayOut: (floor: number): string =>
    `A saída a pé para o Morro fica só no andar ${floor}. Dos andares mais fundos, volte pela caçamba.`,
  rocks: (rocks: number, bigShare: string): string =>
    `Cada andar tem ${rocks} pedras, entre pequenas e grandes (${bigShare} são grandes). Qualquer minério pode aparecer nos dois tamanhos.`,
  hits: 'Quanto mais valioso o minério dentro da pedra, mais batidas ela aguenta. Picaretas melhores reduzem o número de batidas.',
  big: (hits: number, units: number): string =>
    `Pedras grandes aguentam ${hits} ${hits === 1 ? 'batida' : 'batidas'} a mais que as pequenas, mas rendem ${units} ${units === 1 ? 'unidade' : 'unidades'} a mais de minério ou pedra.`,
  reset: (hour: number): string => `Todas as pedras voltam todo dia às ${hour}h, quando o sino da vila toca.`,
  energy: (energy: number): string =>
    `Cada batida gasta ${energy} de energia. Caminhar e descer andares não gastam nada.`,
  share: (players: number): string =>
    `Você encontra outros jogadores na mina, até ${players} por andar. As pedras de minério são individuais: ninguém pega o seu ouro.`,
  passage: (hits: number, energy: number): string =>
    `Para descer ao próximo andar, quebre a pedra da passagem junto com quem estiver ali. Ela aguenta ${hits} batidas no total (somando todos os jogadores), gastando ${energy} de energia por batida. Depois de aberta, a escada fica liberada para todos até a manhã seguinte.`,
  oreHead: ['Minério ou gema', 'Onde aparece', 'Rende', 'Picareta', 'Vende por'],
  /** Where a rock is found, from the first to the last floor that has it. */
  floorRange: (from: number, to: number): string => `Do andar ${from} ao ${to}`,
  hitsTitle: 'Batidas na pedra pequena',
  hitsRock: 'Pedra',
  hitsNote:
    'Cada coluna mostra uma picareta. O traço (-) indica que ela não é forte o suficiente para quebrar aquela pedra.',
  tooWeak: '-',
  plainRock: 'Só pedra',
  oddsTitle: 'Chance de cada minério por andar',
  floor: 'Andar',
  oreShort: {
    copper: 'Cobre',
    silver: 'Prata',
    gold: 'Ouro',
    stone: 'Pedra',
    amethyst: 'Ametista',
    topaz: 'Topázio',
    diamond: 'Diamante',
  } satisfies Record<MineOre, string>,
  oddsNote:
    'Mostra, em porcentagem, a chance de cada pedra do andar conter aquele minério. Nos andares mais fundos, a diferença restante corresponde às gemas (veja a tabela abaixo).',
  gems: (floors: { amethyst: number; topaz: number; diamond: number }): string =>
    `Nos andares mais fundos aparecem gemas: ametista a partir do andar ${floors.amethyst}, topázio imperial no ${floors.topaz} e diamante no ${floors.diamond}. Todas podem ser vendidas; o diamante também vai nas melhores ferramentas e a ametista no lampião de cristal da porteira.`,
  gemOddsTitle: 'Chance de cada gema por andar',
  pickaxe: (tier: string, level: number | undefined): string =>
    level === undefined ? 'Qualquer uma' : `De ${tier} (nível ${level})`,
  yield: (min: number, max: number): string => (min === max ? `${min}` : `${min} a ${max}`),
} as const

export const UNLOCK = {
  horse: (name: string, kind: string): string => `Cavalo: ${name} (${kind.toLowerCase()})`,
  theft: 'Roubo nas visitas',
  seed: (name: string): string => `Semente de ${name.toLowerCase()}`,
  fruitTree: (name: string): string => `Frutífera · ${name}`,
  energy: (amount: number, total: number): string => `+${amount} de energia (total: ${total})`,
  garden: (cols: number, rows: number, plots: number): string => `Horta ${cols} × ${rows} (${plots} canteiros)`,
  chest: (slots: number): string => `Baú com ${slots} espaços`,
  cookingQueue: (spot: CookingSpot, places: number): string =>
    `Fila com ${places} pratos no ${spot === 'stove' ? 'fogão' : 'forno'}`,
  mine: 'A mina abre',
  build: (name: string): string => `Obra: ${name}`,
  recipe: (name: string): string => `Receita: ${name}`,
  dish: (name: string): string => `Prato: ${name}`,
  craft: (name: string): string => `Encomenda na Dona Cida: ${name}`,
  cow: 'Vaca no celeiro',
  goat: 'Cabra no celeiro',
  spot: (name: string): string => `Pesca: ${name}`,
  rod: (name: string): string => name,
  area: (shape: string, tool: string): string => `${tool}: ${shape.toLowerCase()}`,
} as const

export const FISHING = {
  facts: {
    cast: (energy: number): string =>
      `Cada lançamento gasta ${energy} de energia. Se o peixe escapar, você não perde mais nada.`,
    first: (energy: number): string =>
      `A primeira vez que você pesca cada espécie dá um XP extra, equivalente a gastar ${energy} de energia.`,
    rods: 'Qualquer vara pesca qualquer peixe do local. Varas melhores aumentam a chance de peixes raros e deixam mais fácil acertar o toque.',
    stars:
      'Para pegar peixes com estrelas, acerte bem os toques e não caia nas fintas. Seu nível também ajuda — as iscas não alteram as estrelas.',
    piracema: (from: string, to: string): string =>
      `De ${from} a ${to} é época de piracema (a regra de soltar os peixes marcados na tabela ainda não está ativa).`,
  },
  rain: (faster: string): string => `Chuva e tempestade atraem as mesmas espécies e reduzem a espera em ${faster}.`,
  fishHead: ['Peixe', 'Quando', 'Onde', SALE.label, 'Vara indicada', 'Tamanho', 'Raridade'],
  /** What people call any row of the table. */
  fishSearch: 'peixe',
  howTitle: 'Como pescar',
  tipsTitle: 'Varas, estrelas e piracema',
  fishTitle: 'Peixes',
  how: {
    cast: 'Toque na água e escolha Pescar. Quando a boia afundar, toque rápido para fisgar.',
    fight:
      'Na disputa, toque no momento em que os dois aros se juntarem. Cada acerto enche a barra — quando completar, o peixe é seu.',
    feint: 'Aro vermelho é finta do peixe: não toque.',
    timing: (day: number, night: number): string =>
      `Alguns peixes dependem do horário e do clima: o dia vai das ${day}h às ${night}h (horário de Brasília) e o restante é noite. O clima conta na hora do lançamento, e o horário na hora da mordida.`,
    album: 'Todos os peixes que você já pescou ficam no Álbum de pesca, no seu perfil, com o maior tamanho de cada um.',
    cook: 'Peixe também vira prato no fogão e no forno. Veja as receitas em ',
  },
  period: { day: 'Dia', night: 'Noite', both: 'Dia e noite' },
  localPeriod: (name: string, when: 'day' | 'night' | 'both') =>
    when === 'both' ? name : `${name} (${when === 'day' ? 'só de dia' : 'só à noite'})`,
  rainLabel: 'com chuva',
  dryLabel: 'sem chuva',
  size: (min: number, max: number): string => `${min}\u00a0a\u00a0${max} cm`,
  piracemaTag: 'piracema',
  exoticTag: 'livre na piracema',
  rodsTitle: 'Varas',
  rodsHead: ['Vara', 'Nível', 'Preço'],
  starter: 'Inicial',
  shop: (count: number, open: string) =>
    `A Ana vende varas e iscas na vila (na primeira conversa, ela dá ${count} minhocas de presente). À noite, deixe o pedido no mural dela para receber pelo correio às ${open}.`,
  bait: 'Para equipar vara ou isca, selecione na Bolsa e toque em Usar. As iscas não mudam o horário nem o clima de cada peixe, e não são gastas se nenhum alvo puder morder ali (nem se o peixe escapar).',
  larvae: (qty: number, energy: number) =>
    `Larvas (Brejo do Sapo): colete nos tocos do brejo (${qty} larvas por ${energy} de energia). Ela dobra a chance de fisgar o peixe exclusivo daquele horário e clima.`,
  larvaeSearch: 'larva larvas isca brejo toco',
  spotsTitle: 'Onde pescar',
  spotsHead: ['Ponto', 'Nível', 'Onde fica'],
  baitsTitle: 'Iscas',
  baitsHead: ['Isca', 'Nível', 'Efeito', 'Preço ou local de coleta'],
  worm: (reduction: string) => 'Reduz a espera em ' + reduction,
  spotWhere: {
    rio: 'Na sua fazenda, se ela for de Beira do rio.',
    brejo:
      'Acessível por uma passagem no Rio da estrada quando a maré baixa. Após consertar a ponte, a Ana envia uma carta à meia-noite com uma pista.',
    estrada:
      'Do outro lado da ponte da sua fazenda, depois de consertada. É um rio público, onde você pesca com outros jogadores.',
  } as Record<string, string>,
  spotFriend: 'Você também pode pescar no quintal de um amigo de Beira do rio.',
  month: (day: number, month: number): string => `${day}/${month}`,
} as const

export const WILDS = {
  head: ['Recurso', 'Ferramenta', 'Batidas', 'Energia', 'Rende'],
  name: {
    weeds: 'Mato',
    twigs: 'Gravetos',
    smallTree: 'Aroeira (árvore pequena)',
    bigTree: 'Jequitibá (árvore grande)',
    pine: 'Pinheiro (árvore grande)',
    stump: 'Toco',
    fallenTree: 'Tronco caído',
    smallRock: 'Pedra pequena',
    bigRock: 'Pedra grande',
  } as Record<string, string>,
  tool: { foice: 'Foice', machado: 'Machado', picareta: 'Picareta' } as Record<string, string>,
  hand: 'Com a mão',
  tierOrBetter: (tool: string, tier: string): string => `${tool} de ${tier} ou melhor`,
  drop: (name: string, min: number, max: number): string =>
    min === max ? `${min} de ${name.toLowerCase()}` : `${min} a ${max} de ${name.toLowerCase()}`,
  pricesTitle: 'Quanto valem os materiais',
  pricesHead: ['Material', 'De onde vem', 'Venda'],
  fromFarm: (farm: string): string => `Grama das fazendas do tipo ${farm}`,
  pricesNote:
    'Vale mais a pena guardar a lenha e a pedra: as obras do Tio Cedinho pedem bastante das duas, e quase todo prato do fogão e do forno gasta lenha.',
  factsTitle: 'Árvores, tocos e mato',
  axe: 'As batidas da tabela consideram o machado mínimo para cada árvore. Cada melhoria de metal reduz uma batida, até o mínimo de uma.',
  seedsTitle: 'Sementes de árvore',
  seedsIntro:
    'Aroeira, jequitibá e pinheiro são árvores de lenha (não dão frutas) e não precisam de rega. Os prazos abaixo contam a partir do plantio.',
  seedsHead: ['Semente', 'Tamanho', 'Brota em', 'Vira muda em', 'Adulta em', 'Toco volta em', 'Venda'],
  size: { small: 'Pequena', big: 'Grande' },
  stump: (sapling: string): string =>
    `Se deixar o toco no chão, a árvore cresce de novo sozinha — mais rápido do que replantar (e ainda mais depressa na fazenda de Mata). A muda aparece ${sapling} antes.`,
  stumpSeed: (odds: string): string =>
    `Para conseguir sementes, derrube a árvore e arranque o toco (${odds} de chance de cair a semente). Sem o toco, a árvore não volta sozinha.`,
  weedsSeed: (odds: string): string =>
    `Ao roçar mato, há ${odds} de chance de encontrar uma semente de alguma planta da horta que você já liberou.`,
  plant: (energy: number): string =>
    `Para plantar, escolha a semente na Bolsa, toque em Plantar e depois na grama livre (${energy} de energia). Ela não pode encostar lateralmente em outra árvore, em pedra nem bloquear passagem — mas pode tocar outra árvore na diagonal ou ficar perto de mato. No Morro funciona igual.`,
  plantGrow: 'Jequitibá e pinheiro demoram mais para crescer que a aroeira, mas rendem muito mais lenha.',
  storm: (min: number, max: number, odds: string): string =>
    `Depois de uma tempestade, procure gravetos pelo chão: caem de ${min} a ${max} (ou mais, se você plantou árvores). Em ${odds} das tempestades, o vento também derruba um jequitibá, que rende bastante lenha.`,
  regrow: (twigs: string): string =>
    `Pedras e mato voltam a nascer com o tempo em pontos livres da grama. Os gravetos reaparecem em ${twigs}.`,
  pace: 'A velocidade com que tudo renasce varia conforme o tipo de fazenda. Veja os números da sua em ',
} as const

export const ANIMALS = {
  feedTitle: 'Alimentação e ração',
  coopTitle: 'Galinheiro',
  coopSizes: (sizes: string): string =>
    `Peça o galinheiro ao Tio Cedinho e compre galinhas na banca da Patricia, na vila. Ele começa pequeno e pode ser ampliado para abrigar ${sizes} galinhas.`,
  hen: (price: string): string => `Cada galinha custa ${price}.`,
  racao: (price: string, milho: number, capim: number): string =>
    `A Patricia vende ração pronta por ${price} a porção. Com um Moedor, você produz a sua: cada milho rende ${milho} porções e cada capim rende ${capim}.`,
  silo: (portions: number): string =>
    `O silo armazena até ${portions} porções de ração e abastece automaticamente os cochos do galinheiro e do celeiro toda noite.`,
  nest: (eggs: number): string =>
    eggs === 1
      ? 'Só cabe um ovo por ninho, então recolha antes da noite seguinte.'
      : `Só cabem ${eggs} ovos por ninho, então recolha antes da noite seguinte.`,
  meal: (portions: number): string =>
    portions === 1
      ? 'Cada animal come uma porção por noite. Lembre de tocar no cocho para encher antes da meia-noite.'
      : `Cada animal come ${portions} porções por noite. Lembre de tocar no cocho para encher antes da meia-noite.`,
  streak: (steps: string): string =>
    `Animal alimentado toda noite produz com mais qualidade: as estrelas sobem após ${steps} noites seguidas. Se passar uma noite sem comer, a contagem recomeça.`,
  cook: 'Ovo e leite de vaca também são ingredientes do fogão da cozinha. Veja as receitas em ',
  buildLink: 'Preços e materiais das obras e máquinas estão em ',
  barnTitle: 'Celeiro',
  barnSizes: (sizes: string): string =>
    `O celeiro também é obra do Tio Cedinho e pode ser ampliado para caber ${sizes} animais, entre vacas e cabras.`,
  barnHead: ['Animal', 'Nível', 'Preço'],
  productsTitle: 'Ovo, leite, queijo e maionese',
  productsHead: ['Produto', SALE.label],
  name: { vaca: 'Vaca', cabra: 'Cabra' } as Record<string, string>,
  milkIcon: { vaca: 'leite', cabra: 'leite-de-cabra' } as Record<string, string>,
  milking: (buckets: number): string =>
    buckets === 1 ? 'Cada ordenha rende um balde de leite.' : `Cada ordenha rende ${buckets} baldes de leite.`,
  cheese: (factor: string): string =>
    `Na Prensa, o leite vira queijo com as mesmas estrelas e vale ${factor} o preço do leite.`,
  mayonnaise: (factor: string): string =>
    `Na Maioneseira, o ovo vira maionese com as mesmas estrelas e vale ${factor} o preço do ovo.`,
} as const

export const VILLAGE = {
  sellTitle: 'Vender',
  sellSearch: 'vender enfeite decoração peixe ovo leite queijo maionese prato lenha pedra minério barra',
  sellCrate:
    'Caixote da fazenda: o Danilo passa à meia-noite e paga o valor cheio por tudo que estiver lá (se mudar de ideia antes, retire pela aba “No caixote”).',
  sellStall: (ratio: string): string =>
    `Banca da Tia Lurdinha: paga na hora, mas ${ratio} do valor. Ela compra apenas itens da terra (lavouras, frutas, sementes de árvore, fubá, capim, pequi, pinhão e cogumelo). Lenha, minério, ovo, queijo e maionese vão no caixote ou na sua banca, e enfeites, só no caixote.`,
  sellFish: (ratio: string): string =>
    `Loja da Ana: ela compra os seus peixes na aba Vender. Também paga na hora, ${ratio} do valor. Se não tiver pressa, no caixote você recebe o valor cheio.`,
  sellOwnStall:
    'Sua banca: anuncie itens da Bolsa na Trilha para vizinhos comprarem pelo preço que você definir. Veja em ',
  hours: (open: number, close: number): string =>
    `As lojas da vila abrem às ${open}h e fecham às ${close}h. Os murais e a caixa de doações funcionam a qualquer hora.`,
  ordersTitle: 'Mural de encomendas',
  orders: (count: number, hour: number): string =>
    `Todo dia, às ${hour}h, o mural da vila traz ${count} pedidos novos — sempre de itens que você já consegue produzir. Você pode entregar a qualquer hora.`,
  ordersPay: (factor: string): string =>
    `Cada encomenda paga ${factor} o valor do Danilo. Vale conferir o mural antes de mandar tudo para o caixote.`,
  ordersXp: (share: string): string =>
    `Entregar encomendas também rende XP: ${share} do total do seu nível. Quem entrega todo dia sobe de nível mais rápido.`,
  ordersWho:
    'Quem pede o quê: Tia Lurdinha (colheitas), Dona Cida (pedra, lenha e minérios), Tio Cedinho (lenha, feijão e milho), Ana (peixes da sua fazenda e milho), Guilherme (capim, cenoura e grãos) e Wilso (ervas, raízes e cogumelo na Mata).',
  ordersSeed: (level: number): string =>
    `A partir do nível ${level}, encomendas que não são de lavoura (pedra, lenha, minério, peixe e itens coletados) também dão uma semente rara como recompensa.`,
  lettersTitle: 'Correio',
  letters: {
    round: 'O Danilo passa à meia-noite e deixa as cartas no correio da fazenda. Bandeirinha levantada é carta nova.',
    news: 'Sempre que você sobe de nível, os moradores escrevem avisando o que foi liberado.',
    gifts: 'Presentes de amigos também chegam pelo correio.',
  },
  parcels: (open: string): string =>
    `Encomendas feitas à Ana e à Dona Cida (varas, iscas, ferramentas, barras e enfeites da forja) chegam pelo correio às ${open}. Abra a carta e toque em Retirar — se a Bolsa estiver cheia, o item fica guardado lá até liberar espaço.`,
  alerts: 'Fora do jogo, o correio avisa no celular assim que chega carta ou presente. Veja como ativar em ',
  donateTitle: 'Doações e Livro de Ouro',
  donate: (amounts: string): string =>
    `Você pode doar na caixa em frente à capela (${amounts}). As doações de todos os jogadores se somam para restaurar a vila, uma construção de cada vez.`,
  goals: (list: string): string => `Metas de restauração da vila: ${list}.`,
  goal: (name: string, reis: string): string => `${name} (${reis})`,
  goalName: { capela: 'Capela', torre: 'Torre do sino', coreto: 'Coreto' } as Record<string, string>,
  goldenBook: (first: string): string =>
    `Quem soma ${first} ou mais em doações entra no Livro de Ouro da capela. Continue doando para subir de faixa.`,
  clinicTitle: 'Clínica do Wilso',
  clinicSearch: 'acupuntura agulha médico doutor clínica hospital cansado cansaço recuperar energia',
  clinic: {
    how: 'Entre na clínica, toque no Wilso e escolha Acupuntura. Ele atende a qualquer hora.',
    gives: (energy: number, more: number, level: number): string =>
      `Cada sessão recupera ${energy} de energia na hora, e ${more} a partir do nível ${level} (limite de uma por dia, liberando novamente à meia-noite).`,
    fits: 'Ele só atende se a energia toda couber na sua barra, para você não desperdiçar pontos.',
    worth: (share: string, laterShare: string, level: number): string =>
      `O preço acompanha o seu nível: cerca de ${share} do que essa energia rende na horta, e só ${laterShare} a partir do nível ${level}. Compensa quando falta energia para plantar, mas costuma sair caro para pescar ou minerar.`,
  },
  clinicHead: ['A partir do nível', 'Sessão'],
  whoTitle: 'Quem é quem',
  whoHead: ['Quem', 'O que faz'],
  who: {
    patricia: 'Filha da Tia Lurdinha. Na banca dela você compra galinhas, vacas, cabras e ração.',
    lurdinha:
      'Esposa do Tio Cedinho e mãe da Patricia. Cura quase tudo com verdura, chá e vitamina. Vende sementes, compra sua colheita na hora e cuida da feira, com a decoração da semana.',
    guilherme:
      'Filho do Tio Cedinho e da Tia Lurdinha, irmão da Patricia. Vive no estábulo, é doido por cavalo e até relincha. Vende os cavalos e o apito, e troca cenouras pela ferradura da sorte.',
    cida: 'É a ferreira da vila. Melhora suas ferramentas, funde minérios em barras, vende receitas de máquinas e faz enfeites raros sob encomenda.',
    ana: 'Sua prima, dona do Pancho, da Pantufa e da Pandora. Vende varas e iscas, compra seus peixes na hora e adora contar como ganhou seus prêmios de pesca — a cada história, o peixe cresce.',
    cedinho:
      'Marido da Tia Lurdinha. Aposentou, mas não para quieto: vive de café e faz a própria cerveja. Na carpintaria, faz obras, reforma a sua casa, vende enfeites e prevê o tempo de amanhã na sua fazenda.',
  } satisfies Record<VillageNpcId, string>,
  wilso:
    'É o doutor da vila, apaixonado por medicina chinesa. Faz acupuntura na clínica e busca quem fica preso na maré do Brejo do Sapo.',
  danilo: 'É o entregador. À meia-noite, paga o que está no caixote e deixa as cartas no correio.',
} as const

export const HORSES_GUIDE = {
  head: ['Cavalo', 'Tipo', 'Nível', 'Preço', 'Velocidade'],
  speed: 'A velocidade é comparada com andar a pé.',
  once: 'Cada cavalo já vem com nome próprio e não pode ser vendido depois de comprado.',
  oneOut:
    'Você só pode andar com um cavalo fora do estábulo por vez. Para trocar, fale com o Guilherme de graça — o anterior volta sozinho.',
  rideTitle: 'Montar e desmontar',
  ride: {
    mount: 'Toque no seu cavalo e escolha a sela para montar. Montado, toque nele de novo para desmontar.',
    work: 'Para plantar, usar uma ferramenta ou pescar, você desce sozinho. Para subir de novo, basta tocar no cavalo.',
    doors:
      'O cavalo entra na sua fazenda, na Trilha, na Vila, no Morro e no Rio da estrada. Na mina, no Brejo do Sapo, dentro de construções e na fazenda de amigos você desmonta na entrada e ele espera do lado de fora. Nas pedras do rio ele também não pisa: você desce na margem e ele fica ali te esperando.',
    waits: 'Ele fica esperando onde você desceu, visível para outros jogadores mesmo com você offline.',
    goesHome: (days: number): string =>
      `Se você passar ${days} dias sem entrar no jogo, ele volta sozinho para o estábulo.`,
    call: (open: number, close: number): string =>
      `Deixou o cavalo longe? O Guilherme chama de graça, das ${open}h às ${close}h.`,
  },
  whistleTitle: 'Apito',
  whistle: {
    buy: (level: number, price: string): string =>
      `A partir do nível ${level}, o Guilherme vende um apito por ${price}. Um só serve para todos os seus cavalos.`,
    use: 'Selecione o apito na Bolsa e toque em Apitar para chamar o cavalo de onde ele estiver.',
    where: 'O apito só funciona onde o cavalo pode entrar e se houver um cavalo fora do estábulo.',
    keep: 'Você pode guardar o apito no Baú, mas não pode vendê-lo nem enviá-lo de presente.',
  },
  search: 'cavalo cavalos montar cavalgar andar rápido correr velocidade estábulo guilherme',
  whistleSearch: 'apito assobio assobiar chamar cavalo longe perdido',
} as const

export const THEFT_GUIDE = {
  how: {
    title: 'Como roubar',
    level: (level: number): string =>
      `Só é possível roubar de amigos — você e o dono da fazenda precisam estar no nível ${level} ou acima.`,
    targets:
      'Dá para roubar colheitas maduras das hortas e da estufa, frutas maduras no pé, ovos dos ninhos e leite do celeiro. Da árvore vão só as frutas: ela continua lá e dá mais depois.',
    take: (seconds: number): string =>
      `Durante a visita, toque na colheita, na árvore, no ninho ou no animal e depois na máscara. Fique parado por ${seconds} segundos até a barra encher.`,
    reputation: 'Quem tem reputação de Malandro enche a barra de roubo mais rápido. Veja em ',
    stop: 'Se você se mexer ou o dono te alcançar antes, a barra é cancelada e nada é levado.',
    queue:
      'Enquanto a barra enche, você pode tocar em outros itens para colocá-los na fila (cada um ganha um número). Se você andar ou for pego, a fila é cancelada.',
    loot: 'Não existe sorteio: completou a barra, o roubo está feito. Você leva tudo o que havia ali, com as estrelas originais, mas não ganha XP. É preciso ter espaço na Bolsa.',
    pending:
      'Os itens roubados ficam marcados com uma máscara na Bolsa e só podem ser usados, vendidos ou guardados depois que você sair da fazenda.',
  },
  limits: {
    title: 'Limites e proteção',
    thief: (perDay: number, perFarm: number): string =>
      `Cada jogador pode roubar até ${perDay} vezes por dia, com limite de ${perFarm} na mesma fazenda.`,
    farm: (share: string, plots: number, limit: number): string =>
      `Cada fazenda também tem um limite diário somando todos os visitantes: ${share} do total de canteiros, árvores frutíferas, galinhas, vacas e cabras. A horta inicial, com ${plots} canteiros, pode ser roubada no máximo ${limit} vezes por dia.`,
    reset:
      'Os limites zeram à meia-noite (horário de Brasília). Só conta quando a barra completa — mesmo que o dono recupere os itens depois, o roubo continua contando.',
    disc: 'O disco de ladrão, logo abaixo da energia, mostra quantos roubos você já fez no dia. Toque nele para ver os limites.',
    harvestAlert:
      'Quer colher antes do ladrão? O celular avisa assim que uma colheita, uma fruta, um ovo ou leite fica pronto. Veja como ativar em ',
  },
  recover: {
    title: 'Como recuperar seus itens',
    chase:
      'Quando alguém está roubando, uma máscara aparece sobre o ladrão. Toque nela para correr atrás — vocês precisam estar no mesmo ambiente (no terreiro ou dentro da mesma construção).',
    interrupt:
      'Se alcançar o ladrão antes de a barra encher, o roubo é interrompido (o que ele já levou antes continua com ele).',
    last: 'Se a barra já tiver enchido, você consegue recuperar apenas o último roubo, e só enquanto o ladrão ainda estiver na sua fazenda.',
    bagFull:
      'Você precisa de espaço livre na Bolsa para recuperar os itens. Se estiver cheia, abra espaço e toque na máscara de novo.',
    caught: 'Quem é pego fica impedido de roubar na sua fazenda até a meia-noite.',
    note: 'Se você for roubado enquanto estiver fora, o bilhete do Danilo avisa quem passou, o que levou e em qual quantidade (tentativas interrompidas e itens recuperados não entram). Ele também avisa quem jogou pozinho de boa sorte nas suas plantas.',
  },
  dog: {
    title: 'O cachorro de guarda',
    repair: (level: number, price: string, wood: string, work: string): string =>
      `O cachorro chega assim que a casinha dele for consertada. Peça a obra ao Tio Cedinho na carpintaria a partir do nível ${level}: custa ${price}, ${wood} de lenha e ${work} de trabalho.`,
    name: (letters: number): string =>
      `Para batizar o cachorro, toque na casinha e escolha Dar nome (até ${letters} letras, contando espaços). O nome aparece para os visitantes e pode ser trocado de graça quando quiser.`,
    pet: 'Você também pode fazer carinho tocando na casinha — não gasta energia e só o dono pode.',
    bark: 'Ele late assim que alguém começa a roubar. Se você estiver na fazenda (mesmo dentro de casa), o retrato dele aparece com “Au! Au! Au!”. Fora do jogo, o aviso chega no celular. Veja como ativar em ',
    only: 'O cachorro só avisa: quem corre atrás do ladrão é você. Sem ele, os roubos funcionam do mesmo jeito, só não há alerta.',
  },
  /** What people may type to find each block. */
  search: {
    all: 'roubo roubar ladrão máscara',
    limits: 'roubo roubar ladrão proteção proteger',
    recover: 'roubo roubar ladrão recuperar pegar de volta',
    dog: 'roubo roubar ladrão cachorro cão latido latir proteção casinha notificação notificações aviso',
  },
} as const

export const BAG = {
  howTitle: 'Como funciona',
  bag: (slots: number, stack: number): string =>
    `A Bolsa tem ${slots} espaços, e cada espaço empilha até ${stack} unidades do mesmo item com a mesma qualidade.`,
  chest: (slots: number): string =>
    `O Baú fica ao lado da porta da casa e começa com ${slots} espaços. Toque nele para abrir.`,
  growTitle: 'Aumentar o Baú',
  growHead: ['Nível', 'Espaços', 'Preço'],
  growSearch: 'aumentar ampliar baú maior',
  free: 'Grátis',
  grow: 'Chegou ao nível necessário? Toque no Baú e depois no balão com a seta verde para comprar a melhoria. Os espaços novos liberam na hora, e você paga uma única vez.',
  full: 'Com a Bolsa cheia, não dá para colher, cortar, minerar nem pescar. Guarde algo no Baú ou venda antes de continuar.',
  quantity:
    'Selecione um item e use os botões de menos e mais para escolher a quantidade. Toque no número para alternar direto entre uma unidade e o máximo.',
  bamboo:
    'A vara de bambu ocupa um espaço na Bolsa. Se estiver usando outra vara, você pode guardá-la no Baú, mas não pode vendê-la nem enviá-la de presente.',
  tabs: 'Na aba Bolsa, toque em Guardar para levar itens ao Baú; na aba Baú, toque em Retirar para trazê-los de volta. Se a Bolsa tiver itens que já existem no Baú com a mesma qualidade, aparece um botão redondo no topo para guardar todos iguais de uma vez.',
} as const
