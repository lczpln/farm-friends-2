/**
 * Every wiki text that is not a game number, in pt-BR: section intros, what a villager does, what a piece is for. A
 * text never holds a game number: where a sentence needs one it is a function that takes the value, and the view fills
 * it from @ff2/shared. Update these in the same PR that changes the game system they describe.
 */
import { workArea } from '@ff2/shared'
import type { AreaTool, ForgeTool, RepairId, VillageNpcId, WaterNeed, WorkAreaShape } from '@ff2/shared'

/** Keeps an amount and its unit on one line. */
const unbroken = (text: string): string => text.replace(/ /g, '\u00a0')

export const PAGE = {
  title: 'Wiki do sítio',
  intro:
    'Tudo o que você precisa saber para cuidar do seu sítio: o que plantar, quanto custa, quanto rende e o que cada nível libera.',
  searchLabel: 'Buscar na wiki',
  searchPlaceholder: 'O que você quer saber?',
  clear: 'Limpar busca',
  nothing: 'Não achei nada com isso. Tente outra palavra.',
  results: (count: number): string => (count === 1 ? `${count} resultado` : `${count} resultados`),
  closest: 'Não achei tudo o que você escreveu. Isto é o mais parecido:',
  corrected: (words: string): string => `Mostrando resultados para “${words}”.`,
  indexLabel: 'Seções',
  footer: 'Farm Friends, um jogo de fazenda para jogar com a família e os amigos.',
  play: 'Jogar',
  top: 'Voltar ao topo',
  home: 'Página inicial',
} as const

export const SECTION_TEXT = {
  niveis: {
    title: 'O que cada nível libera',
    icon: 'estrela',
    intro: 'Veja o que você ganha a cada nível, das sementes novas às ferramentas melhores.',
  },
  culturas: {
    title: 'Culturas',
    icon: 'milho',
    intro: (count: number): string =>
      `São ${count} culturas para plantar. Cada semente ocupa um canteiro, e o cartão mostra quanto ele rende. O preço de venda é o do caixote, para uma colheita sem estrela.`,
    profitNote:
      'O lucro já desconta o preço da semente. Com pouco tempo para jogar, prefira o maior lucro por colheita. Se você volta toda hora, olhe o lucro por hora.',
  },
  estrelas: {
    title: 'Estrelas e qualidade',
    icon: 'estrela',
    intro: 'Uma colheita bem cuidada pode vir com estrelas, e cada estrela aumenta o preço de venda.',
  },
  xp: {
    title: 'Nível, XP e energia',
    icon: 'energia',
  },
  ferramentas: {
    title: 'Horta e ferramentas',
    icon: 'ferramenta-enxada-prata',
  },
  carpintaria: {
    title: 'Carpintaria',
    icon: 'tora',
    intro: (open: number, close: number) =>
      `Converse com o Tio Cedinho na vila e abra as Obras. Ele faz uma obra por vez e só trabalha das ${open}h às ${close}h. O que faltar continua no dia seguinte.`,
  },
  decoracao: {
    title: 'Decoração',
    icon: 'canteiro-de-margaridas',
    intro: 'Os enfeites são vendidos pelo Tio Cedinho, na aba Decoração. O que você compra vai para a Bolsa.',
  },
  mina: {
    title: 'Mina',
    icon: 'minerio-ouro',
  },
  mato: {
    title: 'Mato, pedras e árvores',
    icon: 'tora',
    intro: 'O que cresce solto na fazenda, a ferramenta que cada coisa pede e o que ela rende.',
  },
  pesca: {
    title: 'Pesca',
    icon: 'peixe-traira',
    intro: 'O preço da tabela é o de um peixe sem estrela.',
  },
  bichos: {
    title: 'Galinheiro e celeiro',
    icon: 'ovo',
    intro: 'Os bichos comem à meia-noite. Quem comeu dá ovo ou leite no dia seguinte.',
  },
  vila: {
    title: 'Vila e comércio',
    icon: 'moeda',
    intro: 'Onde vender, quem pede encomendas e o que cada morador faz.',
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

export const SORT_LABEL = { level: 'Por nível', hour: 'Lucro por hora', harvest: 'Lucro por colheita' } as const
export const SORT_GROUP = 'Ordenar culturas'
export const LEVEL_RANGE_GROUP = 'Mostrar níveis'
export const LEVEL_RANGE_ALL = 'Todos'
export const levelRangeLabel = (from: number, to: number): string => `${from} a ${to}`

export const DECORATION_TEXT = {
  group: 'Filtrar enfeites por família',
  all: 'Todos',
  /** One piece's family; the filter buttons keep the shop's plural. */
  family: { Pequenos: 'Pequeno', Médios: 'Médio', Grandes: 'Grande', Sazonais: 'De festa', Feira: 'Da feira' },
  seasons: { natal: 'Natal', 'festa-junina': 'Festa junina', carnaval: 'Carnaval' },
} as const

export const levelLabel = (level: number) => `Nível ${level}`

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

export const NUMBERS_TITLE = 'Para quem gosta de números'

export const WATER_LABEL: Record<WaterNeed, string> = {
  low: 'pouca água',
  medium: 'água média',
  high: 'muita água',
}

export const WATERING = {
  title: 'Rega',
  intro: (floor: string, max: string): string =>
    `Regue uma vez por dia e a planta não para de crescer. A água dura pelo menos ${floor} e pode chegar a ${max} em dias frescos e úmidos. Planta com sede não morre: ela só espera pela água.`,
  note: (share: string): string =>
    `Você pode regar de novo quando sobrar menos de ${share} da água. Com o regador na mão, um contorno claro mostra quais canteiros aceitam água.`,
} as const

export const SEEDS = {
  title: 'Sementes',
  start: (reis: string, seeds: string): string => `Você começa com ${reis}, ${seeds}.`,
  crate: (basic: number, kinds: number, stock: number): string =>
    `Compre sementes no caixote da Tia Lurdinha, ao lado da porteira da sua fazenda, a qualquer hora. As sementes até o nível ${basic} nunca acabam. Das outras, chegam até ${kinds} tipos por dia, com ${stock} de cada.`,
  climate: 'Cada cultura gosta de uma temperatura. Fora dela, a planta cresce mais devagar. Veja como em ',
} as const

export const QUALITY = {
  tableHead: ['Qualidade', 'Preço'],
  how: 'Como sai a estrela',
  care: (min: string): string =>
    `Mantenha a terra molhada. Se ela passar menos de ${min} do tempo molhada, a colheita sai sem estrela.`,
  chance: (top: string): string =>
    `Seu nível também ajuda. Quanto mais acima do nível da cultura você estiver, maior a chance de estrela, até ${top}.`,
  shares: (best: number, minCare: string): string =>
    `Uma colheita de ${best} estrelas é rara. Para ter chance, deixe a terra molhada pelo menos ${minCare} do tempo.`,
  numbers: (base: string, perLevel: string, cap: string, bestShare: string, secondShare: string): string =>
    `Com a terra sempre molhada, a chance de estrela começa em ${base} e sobe ${perLevel} por nível acima do nível da cultura, até mais ${cap}. Das colheitas com estrela, ${bestShare} vêm com a nota máxima e ${secondShare} com uma a menos.`,
  season: (cap: number): string =>
    `Se a planta passou a maior parte do tempo no calor ou no frio errado, a colheita vem com no máximo ${cap} estrelas.`,
} as const

export const ENERGY = {
  title: 'Energia',
  bar: (base: number, step: number, every: number, cap: number, capLevel: number): string =>
    `Arar, plantar, cortar e pescar gastam energia. Você começa com ${base} e ganha mais ${step} a cada ${every} níveis, até ${cap} no nível ${capLevel}.`,
  afterCap: (step: number, every: number): string =>
    `Depois disso, são mais ${step} a cada ${every} níveis, sem limite.`,
  regen: (minutes: string): string => `A energia volta sozinha, até com o jogo fechado: ${minutes}.`,
  perPoint: (minutes: number): string => `um ponto a cada ${minutes} minutos`,
  sleep: (times: string): string =>
    `Para recuperar mais rápido, entre em casa, toque na esteira e escolha Dormir. A energia volta ${times} mais rápido. Você pode fechar o jogo e continuar dormindo.`,
  cast: (energy: number): string => `Lançar a vara de pescar gasta ${energy}.`,
  costs: (till: number, plant: number, water: number, harvest: number): string =>
    harvest === 0
      ? `Cada canteiro gasta ${till} para arar, ${plant} para plantar e ${water} para regar. Colher é de graça.`
      : `Cada canteiro gasta ${till} para arar, ${plant} para plantar, ${water} para regar e ${harvest} para colher.`,
  areaTitle: 'Enxada e regador em área',
  areaNote:
    'A tabela mostra a energia de cada toque. Ferramentas melhores trabalham vários canteiros de uma vez e gastam menos em cada um. Com a ferramenta na mão, toque no botão dela para trocar o formato.',
  areaHead: ['Formato', 'Enxada', 'Regador'],
  levelEnergy: (level: number, energy: number): string => `Nível ${level} · ${energy} de energia`,
} as const

export const XP = {
  title: 'XP',
  curve: 'Cada nível pede mais XP que o anterior. A tabela mostra quanto.',
  harvest: 'Colher é o que mais dá XP. O XP de cada cultura está no cartão dela.',
  side: (share: string): string =>
    `Cortar, quebrar pedra, minerar e pescar também dão XP: cerca de ${share} do que a mesma energia renderia na horta.`,
  cooking: 'Cozinhar dá XP quando você tira o prato do fogo. Veja quanto em ',
  jar: 'Cada hora fora do jogo, ou dormindo na cama, traz uma borboleta para o pote da varanda. À noite são vaga-lumes. Quando você entra na fazenda, elas pintam de verde o anel do nível.',
  double:
    'Enquanto o anel tiver verde, colher dá XP em dobro. Só a colheita dobra: cortar árvore e mato, quebrar pedra, minerar, pescar e cozinhar dão o XP normal.',
  rested: (share: string, cap: string, hours: string): string =>
    `Cada hora vale ${share} do nível em XP de bônus. O máximo é ${cap}, com ${hours} fora.`,
  restedCap: (spans: number): string => (spans === 1 ? 'um nível inteiro' : `${spans} níveis inteiros`),
  tableTitle: 'XP e energia por nível',
  search: 'subir de nível experiência',
  head: { level: 'Nível', span: 'XP do nível', total: 'XP total', energy: 'Energia' },
} as const

export const AREA_SHAPE: Record<WorkAreaShape, string> = {
  one: 'Um canteiro',
  line: `Linha de ${workArea(0, 0, { shape: 'line', axis: 'u' }).length}`,
  cross: `Cruz de ${workArea(0, 0, { shape: 'cross', axis: 'u' }).length}`,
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
  note: 'Chegou no nível? Toque na placa ao lado do portão da horta e pague para aumentar.',
} as const

export const CAN = {
  title: 'Regador',
  charges: (counts: readonly number[]): string =>
    `Cada canteiro usa uma carga de água. O regador de ${counts.map((count, tier) => `${TIER_NAME[tier] ?? ''} leva ${count}`).join(', o de ')}. Quando acabar, encha no poço.`,
} as const

export const FORGE = {
  title: 'Forja da Dona Cida',
  intro: (open: string, close: string): string =>
    `Converse com a Dona Cida das ${open} às ${close} e a ferramenta fica pronta na hora. Com a forja fechada, faça o pedido no mural da porta: o Danilo entrega à meia-noite.`,
  head: ['Ferramenta', 'Cobre', 'Prata', 'Ouro', 'Diamante'],
  cell: (level: number, reis: string, qty: number, material: string): string =>
    `Nível ${level} · ${reis} · ${unbroken(
      `${qty} ${material
        .toLowerCase()
        .replace(/^barra /, 'barras ')
        .replace(/^diamante$/, 'diamantes')}`,
    )}`,
  barsTitle: 'Barras',
  smeltFee: (barName: string, fee: string): string => `${fee} a ${barName.toLowerCase()}`,
  /** `fees`: what each bar costs to smelt, by `smeltFee`. */
  smelt: (ores: number, fees: readonly string[], goldPrice: string): string =>
    `Junte ${ores} minérios do mesmo metal e peça para fundir na forja. Eles viram uma barra, pronta na manhã seguinte. A Dona Cida cobra ${fees.join(', ')}. As barras servem para ferramentas, obras e máquinas. O minério de ouro também pode ser vendido por ${goldPrice}.`,
} as const

export const CARPENTRY = {
  title: 'Consertos e melhorias',
  head: ['Obra', 'Nível', 'Preço', 'Materiais', 'Trabalho'],
  names: {
    casinha: 'Casinha do cachorro',
    ponte: 'Ponte',
    monjolo: 'Monjolo',
    forno: 'Forno',
    estufa: 'Estufa',
    engenho: 'Engenho',
    viveiro: 'Viveiro',
    bica: 'Bica',
    estacao: 'Estação do tempo',
    casa: 'Cozinha',
  } satisfies Record<RepairId, string>,
  order: (name: string, stage: number) => (stage === 1 ? name : `${name} · etapa ${stage}`),
  pricesTitle: 'Preços e materiais',
  decoration: (name: string, seasonal: boolean) => `Decoração · ${name}${seasonal ? ' (só na época da festa)' : ''}`,
  chip: (name: string) => `Carpintaria · ${name}`,
} as const

export const MINE = {
  open: (level: number): string =>
    `No nível ${level}, a Dona Cida manda uma carta. Leia a carta no correio e a mina abre. A entrada fica no Morro de todos, numa clareira depois da ponte.`,
  floors: (floors: number, stops: string): string =>
    `São ${floors} andares. A caçamba leva direto aos andares ${stops}, desde que você já tenha chegado lá a pé.`,
  rocks: (rocks: number, bigShare: string): string =>
    `Cada andar tem ${rocks} pedras, pequenas ou grandes. Qualquer minério pode vir nas duas, e ${bigShare} delas são grandes.`,
  hits: 'Quanto mais valioso o que tem dentro, mais batidas a pedra aguenta. Com uma picareta melhor, você precisa de menos.',
  big: (hits: number, units: number): string =>
    `A pedra grande aguenta ${hits} batidas a mais que a pequena e rende ${units} a mais.`,
  reset: (hour: number): string => `As pedras voltam todo dia às ${hour}h, quando o sino da vila toca.`,
  energy: (energy: number): string => `Cada batida gasta ${energy} de energia. Andar e descer não gastam nada.`,
  share: (players: number): string =>
    `Você encontra outros jogadores na mina, até ${players} por andar. As pedras de minério são suas: ninguém pega o seu ouro.`,
  passage: (hits: number, energy: number): string =>
    `Para descer, quebrem juntos a pedra da passagem. Ela aguenta ${hits} batidas, somando as de todo mundo, e cada uma gasta ${energy} de energia. Depois disso, a escada fica aberta para todos até a manhã seguinte.`,
  oreHead: ['Minério ou gema', 'Rende', 'Picareta', 'Vende por'],
  notSold: 'não vende',
  hitsTitle: 'Batidas na pedra pequena',
  hitsRock: 'Pedra',
  hitsNote: 'Cada coluna é uma picareta. O traço quer dizer que ela não quebra a pedra.',
  tooWeak: '-',
  plainRock: 'Só pedra',
  oddsTitle: 'Chance de cada minério por andar',
  oddsHead: ['Andar', 'Cobre', 'Prata', 'Ouro', 'Pedra'],
  oddsNote:
    'De cada cem pedras do andar, quantas têm cada minério. As que faltam para cem, nos andares fundos, têm gemas.',
  gems: (floors: { amethyst: number; topaz: number; diamond: number }): string =>
    `Lá no fundo aparecem gemas: ametista a partir do andar ${floors.amethyst}, topázio imperial a partir do ${floors.topaz} e diamante a partir do ${floors.diamond}. Todas podem ser vendidas, e com o diamante a Dona Cida forja as melhores ferramentas.`,
  gemOddsTitle: 'Chance de cada gema por andar',
  gemOddsHead: ['Andar', 'Ametista', 'Topázio', 'Diamante'],
  pickaxe: (tier: string, level: number | undefined): string =>
    level === undefined ? 'Qualquer uma' : `De ${tier} (nível ${level})`,
  yield: (min: number, max: number): string => (min === max ? `${min}` : `${min} a ${max}`),
} as const

export const UNLOCK = {
  theft: 'Roubo nas visitas',
  seed: (name: string): string => `Semente de ${name.toLowerCase()}`,
  energy: (amount: number, total: number): string => `+${amount} de energia (total: ${total})`,
  garden: (cols: number, rows: number, plots: number): string => `Horta ${cols} × ${rows} (${plots} canteiros)`,
  chest: (slots: number): string => `Baú com ${slots} espaços`,
  mine: 'A mina abre',
  build: (name: string): string => `Obra: ${name}`,
  recipe: (name: string): string => `Receita: ${name}`,
  dish: (name: string): string => `Prato: ${name}`,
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
      `A primeira vez que você pega cada peixe dá um XP extra, como se você tivesse gasto ${energy} de energia.`,
    rods: 'Qualquer vara pega qualquer peixe do lugar. Com uma vara melhor, os raros aparecem mais e fica mais fácil acertar o toque.',
    stars:
      'Para ganhar estrelas, acerte os toques e não caia nas fintas. Seu nível também ajuda. As iscas não mudam as estrelas.',
    piracema: (from: string, to: string): string =>
      `De ${from} a ${to} é piracema. A soltura dos peixes marcados na tabela ainda não está ativa no jogo.`,
  },
  rain: (faster: string): string =>
    `Chuva e tempestade atraem as mesmas espécies. Nas duas, a espera fica ${faster} menor.`,
  fishHead: ['Peixe', 'Quando', 'Onde', 'Venda', 'Vara indicada', 'Tamanho', 'Raridade'],
  howTitle: 'Como pescar',
  fishTitle: 'Peixes',
  how: {
    cast: 'Toque na água e escolha Pescar. Quando a boia afundar, toque rápido para fisgar.',
    fight:
      'Aí começa a disputa: toque na hora em que os dois aros se juntam. Cada acerto enche a barra, e com ela cheia o peixe é seu.',
    feint: 'Aro vermelho é finta do peixe. Não toque nele.',
    timing: (day: number, night: number): string =>
      `Vale o clima do rio quando você lança a linha e a hora da mordida. O dia vai das ${day}h às ${night}h, no horário de Brasília. O resto é noite.`,
    album: 'Os peixes que você já pegou ficam no Álbum de pesca, no seu perfil, com o maior tamanho de cada um.',
  },
  period: { day: 'Dia', night: 'Noite', both: 'Dia e noite' },
  rainLabel: 'com chuva',
  dryLabel: 'sem chuva',
  size: (min: number, max: number): string => `${min} a ${max} cm`,
  piracemaTag: 'piracema',
  exoticTag: 'livre na piracema',
  rodsTitle: 'Varas',
  rodsHead: ['Vara', 'Nível', 'Preço'],
  starter: 'Inicial',
  shop: (count: number) =>
    `A Ana vende varas e iscas na vila. Na primeira conversa, ela dá uma lata com ${count} minhocas. À noite, peça no mural dela e a encomenda chega pelo correio à meia-noite.`,
  bait: 'Escolha a vara ou a isca na Bolsa e toque em Usar. Dá para pescar sem isca. A isca não muda o horário nem o clima de cada espécie. Se nenhum dos peixes que ela atrai puder morder, você guarda a isca. A minhoca reduz a espera em qualquer condição.',
  spotsTitle: 'Onde pescar',
  spotsHead: ['Ponto', 'Nível', 'Onde fica'],
  baitsTitle: 'Iscas',
  baitsHead: ['Isca', 'Nível', 'Efeito', 'Preço por unidade'],
  worm: (reduction: string) => 'Reduz a espera em ' + reduction,
  spotWhere: {
    rio: 'Na sua fazenda, se ela for de Beira do rio.',
    estrada:
      'Do outro lado da ponte da sua fazenda, depois de consertada. É um rio público, onde você pesca com outros jogadores.',
  } as Record<string, string>,
  spotFriend: 'Você também pode pescar no quintal de um amigo de Beira do rio.',
  month: (day: number, month: number): string => `${day}/${month}`,
} as const

export const WILDS = {
  head: ['Coisa', 'Ferramenta', 'Batidas', 'Energia', 'Rende'],
  name: {
    weeds: 'Mato',
    twigs: 'Gravetos',
    smallTree: 'Árvore pequena',
    bigTree: 'Árvore grande',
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
  pricesHead: ['Material', 'Venda'],
  pricesNote: 'Vale mais guardar a lenha e a pedra: as obras do Tio Cedinho pedem bastante das duas.',
  factsTitle: 'Árvores, tocos e mato',
  axe: 'As batidas da tabela são com o machado mais simples que corta cada coisa. Cada metal melhor economiza uma batida, até sobrar uma só.',
  stump: (regrow: string, sapling: string): string =>
    `Se você deixar o toco no chão, ele vira árvore de novo em ${regrow}. A muda aparece ${sapling} antes.`,
  stumpSeed: (odds: string): string =>
    `Se você arrancar o toco, a árvore não volta, mas em ${odds} das vezes você ganha uma semente de árvore.`,
  weedsSeed: (odds: string): string => `Ao cortar mato, às vezes você acha uma semente. A chance é de ${odds}.`,
  plant: (energy: number): string =>
    `Para plantar uma árvore, escolha a semente na Bolsa, toque em Plantar e depois na grama livre. Gasta ${energy} de energia. Uma árvore não pode ficar colada do lado de outra, mas pode encostar na diagonal. Pode plantar ao lado do mato, mas não ao lado de pedra nem onde fecharia a passagem. No Morro é igual.`,
  plantGrow: (sprout: string, sapling: string, full: string): string =>
    `Ela brota em ${sprout}, vira muda em ${sapling} e fica adulta em ${full}. Não precisa regar.`,
  storm: (min: number, max: number, odds: string): string =>
    `Depois de uma tempestade, procure gravetos no chão: caem de ${min} a ${max}, ou mais se você plantou árvores. Em ${odds} das tempestades, o vento também derruba uma árvore grande, que rende bastante lenha.`,
  regrow: (twigs: string): string =>
    `Pedras e mato nascem de novo com o tempo, em outros lugares da grama. Os gravetos voltam em ${twigs}.`,
  pace: 'O ritmo muda com o tipo de fazenda. Veja quanto nasce na sua em ',
} as const

export const ANIMALS = {
  coopTitle: 'Galinheiro',
  coopSizes: (sizes: string): string =>
    `Peça o galinheiro ao Tio Cedinho e compre as galinhas com a Patricia, na vila. Ele começa pequeno e pode ser ampliado: cabem ${sizes} galinhas.`,
  hen: (price: string): string => `Cada galinha custa ${price}.`,
  racao: (price: string, milho: number, capim: number): string =>
    `Na banca da Patricia, cada porção de ração pronta custa ${price}. Com um Moedor, você faz a sua: cada milho rende ${milho} porções e cada capim rende ${capim}.`,
  silo: (portions: number): string =>
    `O silo guarda ${portions} porções e enche os cochos sozinho toda noite, no galinheiro e no celeiro.`,
  egg: (price: string, eggs: number): string =>
    `Um ovo vale ${price}. Cabe só ${eggs} em cada ninho, então pegue antes da próxima noite.`,
  meal: (portions: number): string =>
    `Cada bicho come ${portions} porção por noite. Toque no cocho para encher antes da meia-noite.`,
  streak: (steps: string): string =>
    `Bicho que come toda noite produz melhor: a qualidade sobe com ${steps} noites seguidas. Uma noite sem comer e a conta recomeça.`,
  buildLink: 'Preços e materiais das obras estão em ',
  barnTitle: 'Celeiro',
  barnSizes: (sizes: string): string =>
    `O celeiro também é obra do Tio Cedinho e pode ser ampliado: cabem ${sizes} bichos, entre vacas e cabras.`,
  barnHead: ['Bicho', 'Nível', 'Preço', 'Leite', 'Queijo'],
  name: { vaca: 'Vaca', cabra: 'Cabra' } as Record<string, string>,
  milkIcon: { vaca: 'leite', cabra: 'leite-de-cabra' } as Record<string, string>,
  milking: (buckets: number): string => `Cada ordenha dá ${buckets} balde de leite.`,
  cheese: (factor: string): string => `Na Prensa, o leite vira queijo com a mesma qualidade e vale ${factor} o preço.`,
} as const

export const VILLAGE = {
  sellTitle: 'Vender',
  sellSearch: 'vender peixe ovo leite queijo lenha pedra',
  sell: (ratio: string): string =>
    `Ponha a colheita no caixote da sua fazenda. O Danilo passa à meia-noite, leva tudo e paga o preço cheio. Mudou de ideia antes disso? Retire pela aba “Na caixa”. Com pressa, venda na barraca da Tia Lurdinha: ela paga na hora, mas só ${ratio} do preço.`,
  hours: (open: number, close: number): string =>
    `As lojas da vila abrem às ${open}h e fecham às ${close}h. Os murais e a caixa de doações funcionam a qualquer hora.`,
  ordersTitle: 'Mural de encomendas',
  orders: (min: number, max: number, hour: number): string =>
    `Todo dia, às ${hour}h, o mural da vila traz ${min} ou ${max} pedidos novos, sempre de coisas que você já consegue fazer. Você pode entregar a qualquer hora.`,
  ordersPay: (factor: string): string =>
    `Uma encomenda paga ${factor} o preço do Danilo. Vale olhar o mural antes de pôr a colheita no caixote.`,
  ordersXp: (share: string): string =>
    `Cada entrega também dá XP: ${share} do que o seu nível pede. Quem entrega todo dia sobe um pouco mais rápido.`,
  ordersWho:
    'A Tia Lurdinha pede colheitas. A Dona Cida pede pedra e lenha. O Tio Cedinho pede lenha e peixe da sua fazenda.',
  ordersSeed: (level: number): string =>
    `A partir do nível ${level}, pedidos de pedra, lenha e peixe também dão uma semente rara.`,
  lettersTitle: 'Correio',
  letters: {
    round:
      'O Danilo passa à meia-noite e deixa as cartas na caixa de correio da sua fazenda. Bandeirinha levantada quer dizer carta nova.',
    news: 'Quando você sobe de nível, os moradores escrevem para contar o que você já pode fazer ou comprar.',
    parcels: 'Os presentes dos amigos e as encomendas da Ana também chegam pelo correio.',
  },
  donateTitle: 'Doações e Livro de Ouro',
  donate: (amounts: string): string =>
    `Doe na caixa em frente à capela: ${amounts}. As doações de todos os jogadores se somam para restaurar a vila, uma construção por vez.`,
  goal: (name: string, reis: string): string => `${name}: ${reis}`,
  goalName: { capela: 'Capela', torre: 'Torre do sino', coreto: 'Coreto' } as Record<string, string>,
  goldenBook: (first: string): string =>
    `Quem doa ${first} ou mais, somando tudo, entra no Livro de Ouro da capela. Continue doando para subir de faixa.`,
  whoTitle: 'Quem é quem',
  whoHead: ['Quem', 'O que faz'],
  daniloName: 'Danilo',
  who: {
    patricia: 'Filha da Tia Lurdinha. Na banca dela você compra galinhas, vacas, cabras e ração.',
    lurdinha:
      'Mulher do Tio Cedinho e mãe da Patricia. Cura quase tudo com verdura, chá e vitamina. Vende sementes, compra sua colheita na hora e cuida da peça da semana na feira.',
    cida: 'É a ferreira. Melhora suas ferramentas, funde minérios e vende as receitas das máquinas.',
    ana: 'Sua prima, dona do Pancho, da Pantufa e da Pandora. Vende varas e iscas e conta como ganhou seus prêmios de pesca. A cada história, o peixe cresce.',
    cedinho:
      'Marido da Tia Lurdinha. Aposentou, mas não para quieto: vive de café e faz a própria cerveja. Na carpintaria, faz obras, vende enfeites e adivinha o tempo de amanhã na sua fazenda.',
  } satisfies Record<VillageNpcId, string>,
  danilo: 'É o entregador. À meia-noite, paga o que está no caixote e deixa as cartas.',
} as const

export const THEFT_GUIDE = {
  how: {
    title: 'Como roubar',
    level: (level: number): string =>
      `Só dá para roubar de amigos. Você e o dono precisam estar no nível ${level} ou acima.`,
    targets: 'Dá para levar colheitas maduras da horta e da estufa, ovos dos ninhos e leite do celeiro.',
    take: (seconds: number): string =>
      `Na visita, toque na colheita, no ninho ou no bicho e depois na máscara. Fique parado por ${seconds} segundos, até a barra encher. Para quem é Malandro, ela enche mais rápido.`,
    stop: 'Se você andar ou o dono te alcançar, a barra para e nada é levado.',
    queue:
      'Enquanto a barra enche, toque em outra coisa e mande pegar também: ela entra na fila e ganha um número. Se você andar ou o dono te pegar, a fila acaba.',
    loot: 'Não tem sorteio: barra cheia, roubo feito. Você leva tudo o que estava ali, com as estrelas que o dono teria, mas não ganha XP. Precisa ter espaço na Bolsa.',
    pending:
      'O que você pegou aparece na Bolsa com uma máscara. Só dá para usar, vender ou guardar depois de sair da fazenda.',
  },
  limits: {
    title: 'Limites e proteção',
    thief: (perDay: number, perFarm: number): string =>
      `Cada pessoa rouba até ${perDay} vezes por dia, no máximo ${perFarm} na mesma fazenda.`,
    farm: (share: string, plots: number, limit: number): string =>
      `Cada fazenda também tem um limite por dia, somando todos os amigos: ${share} do total de canteiros, galinhas, vacas e cabras. A horta inicial, com ${plots} canteiros, é roubada no máximo ${limit} vezes.`,
    reset:
      'As contas recomeçam à meia-noite de Brasília. Só conta quando a barra enche. Se o dono recuperar os itens, continua contando.',
    disc: 'O disco do ladrão, embaixo da energia, mostra os roubos do dia. Toque nele para ver os limites.',
  },
  recover: {
    title: 'Como recuperar seus itens',
    chase:
      'Quando alguém rouba, uma máscara aparece em cima do ladrão. Toque nela e você corre atrás. Vocês precisam estar no mesmo lugar: no terreiro ou dentro da mesma construção.',
    interrupt:
      'Se você alcançar o ladrão antes de a barra encher, o roubo é interrompido. O que ele já tinha pegado antes fica com ele.',
    last: 'Se a barra já encheu, você recupera só o último roubo, e só enquanto o ladrão não sair da fazenda.',
    bagFull: 'Sua Bolsa precisa ter espaço. Se estiver cheia, libere espaço e toque na máscara de novo.',
    caught: 'Quem é pego não rouba mais na sua fazenda até a meia-noite.',
    note: 'Se roubarem enquanto você está fora, o bilhete do Danilo conta quem levou, o quê e quanto. Tentativas interrompidas e itens recuperados não entram.',
  },
  dog: {
    title: 'O cachorro de guarda',
    repair: (level: number, price: string, wood: string, work: string): string =>
      `O cachorro chega quando a casinha dele é consertada. Peça ao Tio Cedinho, na carpintaria, a partir do nível ${level}: ${price}, ${wood} lenhas e ${work} de trabalho.`,
    bark: 'Ele late assim que alguém começa a roubar. Se você estiver na fazenda, mesmo dentro de casa, o retrato dele aparece com “Au! Au! Au!”.',
    only: 'Ele só avisa: quem corre atrás do ladrão é você. Sem o cachorro, os roubos acontecem do mesmo jeito, só que ninguém late para avisar.',
  },
  /** What people may type to find each block. */
  search: {
    all: 'roubo roubar ladrão máscara',
    limits: 'roubo roubar ladrão proteção proteger',
    recover: 'roubo roubar ladrão recuperar pegar de volta',
    dog: 'roubo roubar ladrão cachorro cão latido latir proteção casinha',
  },
} as const

export const BAG = {
  bag: (slots: number, stack: number): string =>
    `A Bolsa tem ${slots} espaços, e cada um guarda até ${stack} unidades do mesmo item e da mesma qualidade.`,
  chest: (slots: number): string =>
    `O Baú fica ao lado da porta da casa e começa com ${slots} espaços. Toque nele para abrir.`,
  growTitle: 'Aumentar o Baú',
  growHead: ['Nível', 'Espaços', 'Preço'],
  free: 'Grátis',
  grow: 'Chegou no nível? Toque no Baú e no balão com a seta verde para pagar. Os espaços novos aparecem na hora, e cada aumento é pago uma vez só.',
  full: 'Com a Bolsa cheia, não dá para colher, cortar, minerar nem pescar. Guarde ou venda alguma coisa antes.',
  quantity:
    'Escolha o item e ajuste a quantidade com os botões de menos e mais. Toque no número para alternar entre uma unidade e o máximo.',
  bamboo:
    'A vara de bambu ocupa espaço na Bolsa. Você pode guardá-la no Baú se estiver usando outra vara, mas não pode vendê-la nem dá-la de presente.',
  tabs: 'Na aba Bolsa, toque em Guardar para mandar os itens para o Baú. Na aba Baú, toque em Retirar para trazê-los de volta. Quando a Bolsa tem itens que já estão no Baú com a mesma qualidade, aparece um botão redondo no alto da aba Bolsa: ele guarda todos de uma vez, até onde couber.',
} as const
