/**
 * Every wiki text that is not a game number, in pt-BR: section intros, what a villager does, what a piece is for. A
 * text never holds a game number: where a sentence needs one it is a function that takes the value, and the view fills
 * it from @ff2/shared. Update these in the same PR that changes the game system they describe.
 */
import { workArea } from '@ff2/shared'
import type { AreaTool, CropRole, ForgeTool, MineOre, VillageNpcId, WaterNeed, WorkAreaShape } from '@ff2/shared'

export const PAGE = {
  title: 'Wiki do sítio',
  intro:
    'Tudo o que você precisa saber para cuidar do seu sítio: o que plantar, quanto custa, quanto rende e o que cada nível libera.',
  searchLabel: 'Buscar na wiki',
  searchPlaceholder: 'O que você quer saber?',
  clear: 'Limpar busca',
  nothing: 'Não encontrei nada com isso. Tente outra palavra.',
  results: (count: number): string => (count === 1 ? `${count} resultado` : `${count} resultados`),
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

/** Where the game's notifications are turned on, after any alert the wiki tells about. */
export const TURN_ON_ALERTS = 'Para ligar, toque na medalha do seu nível, abra Configurações e ative as Notificações.'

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
      `São ${count} culturas para plantar, e cada semente ocupa um canteiro. A venda aparece sem estrelas e com uma, duas e três. O que rende e o lucro são de uma colheita sem estrelas.`,
    profitNote: 'O lucro já desconta o valor da semente.',
  },
  estrelas: {
    title: 'Estrelas e qualidade',
    icon: 'estrela',
    intro: 'Colheitas bem cuidadas podem vir com estrelas, e cada estrela aumenta o preço de venda. O XP não muda.',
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
    title: 'Carpintaria',
    icon: 'tora',
    intro: (open: number, close: number) =>
      `Toque no Tio Cedinho, na vila, para abrir a carpintaria. Consertos e construções ficam na aba Obras, e a reforma da casa, na aba Casa. Ele faz uma obra por vez e trabalha das ${open}h às ${close}h — o que faltar continua no dia seguinte. Enquanto ele trabalha na sua fazenda, você não o encontra na vila: enfeites, conversa e previsão do tempo voltam quando a obra acaba.`,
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
    intro: 'O que cresce solto na fazenda, a ferramenta certa para cada coisa e o que você ganha ao limpar.',
  },
  pesca: {
    title: 'Pesca',
    icon: 'peixe-traira',
    intro: 'Em Venda está o preço sem estrelas. Ao lado, com uma, duas e três.',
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
  units: 'Unidades',
  /** The word of the seed's receipt in the game. */
  harvest: 'Rende',
  xp: 'XP',
  profit: 'Lucro',
  level: 'Nível',
  water: 'Água',
  climate: 'Clima',
  rain: 'Não gosta de chuva',
} as const

export const CROP_ROLES = {
  title: 'Qual semente escolher',
  intro:
    'Toda semente tem uma etiqueta, aqui e no jogo, que diz no que ela é melhor. Entre sementes de nível próximo, escolha pelo que você quer: um pouco de cada, mais réis ou mais XP. Uma semente de nível mais alto costuma render mais, seja qual for a etiqueta.',
  bars: 'As duas barras do cartão comparam com as sementes de nível próximo: a Mais réis enche a de lucro, a Mais XP enche a de XP, e a Equilibrada dá um pouco de cada, sem encher nenhuma.',
  search: 'escolher semente etiqueta',
} as const
/**
 * What each kind of crop is good for (#324), beside the others of about its Nível, in the words of the seed's "i" in the
 * game; its name is `CROP_ROLE_LOOK`'s. The quick ones read as balanced.
 */
export const CROP_ROLE_GUIDE: Record<Exclude<CropRole, 'fast'>, string> = {
  steady:
    'Réis e XP na medida. A que cresce mais rápido paga menos por colheita, mas você colhe mais vezes. Na dúvida, escolha a que fica pronta quando você volta.',
  reis: 'Paga mais réis e dá um pouco menos de XP. Boa para juntar dinheiro.',
  xp: 'Paga menos réis e dá mais XP. Boa para subir de nível.',
}

export const NUMBERS_TITLE = 'Para quem gosta de números'

export const WATER_LABEL: Record<WaterNeed, string> = {
  low: 'Água baixa',
  medium: 'Água média',
  high: 'Água alta',
}

export const WATERING = {
  title: 'Rega',
  intro: (floor: string, max: string): string =>
    `Regue uma vez por dia para a planta continuar crescendo. A água dura pelo menos ${floor} e pode chegar a ${max} em dias frescos e úmidos. Planta com sede não morre: ela apenas pausa o crescimento até ser regada.`,
  note: (share: string): string =>
    `Você já pode regar de novo quando sobrar menos de ${share} de água. Com o regador na mão, um contorno claro destaca os canteiros que aceitam água.`,
} as const

export const SEEDS = {
  title: 'Sementes',
  start: (reis: string, seeds: string): string => `Você começa com ${reis}, além de ${seeds}.`,
  crate: (basic: number, kinds: number, stock: number): string =>
    `Compre sementes no caixote da Tia Lurdinha, ao lado da porteira da fazenda, a qualquer hora. As sementes até o nível ${basic} nunca acabam: ficam na aba Sempre tem. Das demais, chegam até ${kinds} por dia na aba Hoje, sorteadas entre as que você já liberou, com ${stock} unidades de cada.`,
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
    animalProducts: 'Ovo, leite e queijo',
  },
  how: 'Como conseguir estrelas',
  care: (min: string): string =>
    `Mantenha a terra sempre molhada. Se a planta passar menos de ${min} do crescimento com a terra úmida, a colheita vem sem estrelas.`,
  chance: (top: string): string =>
    `Seu nível também ajuda: quanto mais acima do nível da cultura você estiver, maior a chance de virem estrelas (até ${top}).`,
  shares: (best: number, minCare: string): string =>
    `Colheitas de ${best} estrelas são raras — para ter chance, mantenha a terra molhada durante pelo menos ${minCare} do crescimento.`,
  numbers: (
    base: string,
    perLevel: string,
    cap: string,
    best: number,
    bestShare: string,
    second: number,
    secondShare: string,
  ): string =>
    `Com a terra sempre molhada, a chance de sair estrela começa em ${base} e sobe ${perLevel} para cada nível seu acima do nível da cultura (até +${cap} de bônus). Quando vem estrela, ${bestShare} das colheitas saem com ${best} estrelas, ${secondShare} com ${second} estrelas e o restante com uma estrela.`,
  season: (cap: number): string =>
    `Se a planta crescer a maior parte do tempo fora da temperatura ideal, a colheita chega no máximo a ${cap} estrelas.`,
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
  eat: 'Comer um prato também devolve energia, na hora. Veja como fazer e quanto cada um recupera em ',
  acupuncture: (energy: number): string =>
    `Se tiver pressa, a acupuntura do Wilso devolve ${energy} de energia por dia. Veja quanto custa em `,
  cast: (energy: number): string => `Cada lançamento da vara de pescar gasta ${energy} de energia.`,
  costs: (till: number, plant: number, water: number, harvest: number): string =>
    harvest === 0
      ? `Na horta, cada canteiro gasta ${till} de energia para arar, ${plant} para plantar e ${water} para regar. Colher não gasta energia.`
      : `Na horta, cada canteiro gasta ${till} de energia para arar, ${plant} para plantar, ${water} para regar e ${harvest} para colher.`,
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
  cooking: 'Cozinhar também dá XP, na hora de tirar o prato do fogo. Veja quanto em ',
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
  note: 'Chegou ao nível necessário? Toque na placa ao lado do portão da horta e pague para ampliar.',
  second: 'Dá para ter uma segunda horta, construída pelo Tio Cedinho. Veja o preço em ',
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
    `Toque na Dona Cida das ${open} às ${close} e a ferramenta fica pronta na hora. Com a forja fechada, faça o pedido no mural da porta: a ferramenta chega pelo correio às ${open}. Até você retirar a nova, a antiga continua funcionando.`,
  head: ['Ferramenta', 'Cobre', 'Prata', 'Ouro', 'Diamante'],
  barsTitle: 'Barras',
  smeltHead: ['Barra', 'Minério', 'Preço da Dona Cida', 'Vende por'],
  smelt: (ores: number): string =>
    `Junte ${ores} minérios do mesmo metal e peça para fundir na forja. Eles viram uma barra, que chega pelo correio na manhã seguinte. As barras servem para ferramentas, obras e máquinas, e o que sobrar você vende: a barra vale um pouco mais que os minérios e a fundição juntos.`,
} as const

export const CARPENTRY = {
  title: 'Consertos e melhorias',
  head: ['Obra', 'Nível', 'Preço', 'Materiais', 'Trabalho'],
  pricesTitle: 'Preços e materiais',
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
    `A saída para o Morro fica só no andar ${floor}. Para voltar de um andar mais fundo, pegue a caçamba, que está em todos os andares.`,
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
  oreHead: ['Minério ou gema', 'Rende', 'Picareta', 'Vende por'],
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
    `Lá no fundo aparecem gemas: ametista a partir do andar ${floors.amethyst}, topázio imperial a partir do ${floors.topaz} e diamante a partir do ${floors.diamond}. Todas podem ser vendidas, e a Dona Cida usa o diamante nas melhores ferramentas e a ametista no lampião de cristal da porteira.`,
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
      `De ${from} a ${to} é piracema. A soltura dos peixes marcados na tabela ainda não está ativa no jogo.`,
  },
  rain: (faster: string): string =>
    `Chuva e tempestade atraem as mesmas espécies. Nas duas, a espera fica ${faster} menor.`,
  fishHead: ['Peixe', 'Quando', 'Onde', SALE.label, 'Vara indicada', 'Tamanho', 'Raridade'],
  /** What people call any row of the table. */
  fishSearch: 'peixe',
  howTitle: 'Como pescar',
  tipsTitle: 'Varas, estrelas e piracema',
  fishTitle: 'Peixes',
  how: {
    cast: 'Toque na água e escolha Pescar. Quando a boia afundar, toque rápido para fisgar.',
    fight:
      'Na disputa, toque quando os dois aros se juntarem. Cada acerto enche a barra. Quando ela ficar cheia, o peixe é seu.',
    feint: 'Aro vermelho é finta do peixe. Não toque nele.',
    timing: (day: number, night: number): string =>
      `O clima que conta é o do rio na hora do lançamento. O horário que vale é o da mordida. O dia vai das ${day}h às ${night}h, no horário de Brasília. O resto é noite.`,
    album: 'Os peixes que você já pegou ficam no Álbum de pesca, no seu perfil, com o maior tamanho de cada um.',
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
    `A Ana vende varas e iscas na vila. Na primeira conversa, ela dá uma lata com ${count} minhocas. À noite, peça no mural dela e a encomenda chega pelo correio às ${open}.`,
  bait: 'Escolha a vara ou a isca na Bolsa e toque em Usar, em qualquer lugar do jogo. Dá para pescar sem isca. A isca não muda o horário nem o clima de cada espécie. Se nenhum dos peixes que ela atrai puder morder, você guarda a isca. A minhoca reduz a espera em qualquer condição.',
  larvae: (qty: number, energy: number) =>
    `No Brejo do Sapo, procure os tocos com larvas. Catar rende ${qty} larvas por ${energy} de energia. Na hora da mordida, a espécie exclusiva daquele horário e clima conta em dobro com essa isca. Se o peixe escapar ou a Bolsa encher, você conserva a isca.`,
  spotsTitle: 'Onde pescar',
  spotsHead: ['Ponto', 'Nível', 'Onde fica'],
  baitsTitle: 'Iscas',
  baitsHead: ['Isca', 'Nível', 'Efeito', 'Preço ou local de coleta'],
  worm: (reduction: string) => 'Reduz a espera em ' + reduction,
  spotWhere: {
    rio: 'Na sua fazenda, se ela for de Beira do rio.',
    brejo:
      'Procure a passagem no Rio da estrada quando a água baixar. Na meia-noite depois do conserto da ponte, chega uma carta da Ana com uma pista.',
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
  axe: 'As batidas da tabela são com o machado mais simples que corta cada coisa. Cada metal melhor economiza uma batida, até sobrar uma só.',
  seedsTitle: 'Sementes de árvore',
  seedsIntro:
    'Cada árvore dá a sua própria semente. Os dias contam a partir do plantio, e não precisa regar. Aroeira, jequitibá e pinheiro são árvores de lenha: não dão fruta.',
  seedsHead: ['Semente', 'Tamanho', 'Brota em', 'Vira muda em', 'Adulta em', 'Toco volta em', 'Venda'],
  size: { small: 'Pequena', big: 'Grande' },
  stump: (sapling: string): string =>
    `Se você deixar o toco no chão, a mesma árvore volta sozinha, mais rápido do que plantando de novo. A muda aparece no toco ${sapling} antes. Na fazenda do tipo Mata, o toco volta ainda mais cedo.`,
  stumpSeed: (odds: string): string =>
    `Para conseguir a semente, derrube a árvore e arranque o toco: há ${odds} de chance de vir a semente daquela árvore. Sem o toco, ela não volta sozinha.`,
  weedsSeed: (odds: string): string =>
    `Ao roçar mato, há ${odds} de chance de encontrar uma semente de alguma planta da horta que você já liberou.`,
  plant: (energy: number): string =>
    `Para plantar uma árvore, escolha a semente na Bolsa, toque em Plantar e depois na grama livre (gasta ${energy} de energia). Ela precisa de espaço nas laterais — não pode encostar em outra árvore, em pedra nem bloquear passagem — mas pode tocar outra árvore na diagonal ou ficar perto de mato. No Morro funciona igual.`,
  plantGrow: 'Jequitibá e pinheiro demoram mais para crescer que a aroeira, mas rendem muito mais lenha.',
  storm: (min: number, max: number, odds: string): string =>
    `Depois de uma tempestade, procure gravetos pelo chão: caem de ${min} a ${max} (ou mais, se você plantou árvores). Em ${odds} das tempestades, o vento também derruba um jequitibá, que rende bastante lenha.`,
  regrow: (twigs: string): string =>
    `Pedras e mato voltam a nascer com o tempo em pontos livres da grama. Os gravetos reaparecem em ${twigs}.`,
  pace: 'A velocidade com que tudo renasce varia conforme o tipo de fazenda. Veja os números da sua em ',
} as const

export const ANIMALS = {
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
  buildLink: 'Preços e materiais das obras estão em ',
  barnTitle: 'Celeiro',
  barnSizes: (sizes: string): string =>
    `O celeiro também é obra do Tio Cedinho e pode ser ampliado para caber ${sizes} animais, entre vacas e cabras.`,
  barnHead: ['Animal', 'Nível', 'Preço'],
  productsTitle: 'Ovo, leite e queijo',
  productsHead: ['Produto', SALE.label],
  name: { vaca: 'Vaca', cabra: 'Cabra' } as Record<string, string>,
  milkIcon: { vaca: 'leite', cabra: 'leite-de-cabra' } as Record<string, string>,
  milking: (buckets: number): string =>
    buckets === 1 ? 'Cada ordenha rende um balde de leite.' : `Cada ordenha rende ${buckets} baldes de leite.`,
  cheese: (factor: string): string =>
    `Na Prensa, o leite vira queijo com as mesmas estrelas e vale ${factor} o preço do leite.`,
} as const

export const VILLAGE = {
  sellTitle: 'Vender',
  sellSearch: 'vender peixe ovo leite queijo prato lenha pedra minério barra',
  sell: (ratio: string): string =>
    `Coloque sua colheita no caixote da fazenda: o Danilo passa à meia-noite, leva tudo e paga o valor cheio (se mudar de ideia antes disso, retire pela aba “No caixote”). Precisa do dinheiro na hora? Venda na banca da Tia Lurdinha, que paga imediatamente, mas ${ratio} do valor. Ela só compra o que se planta e se colhe: lavoura, frutas, sementes de árvore, fubá, capim, pequi, pinhão e cogumelo. O resto, como peixe, lenha, minério, ovo e queijo, você vende para o Danilo ou na sua banca.`,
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
    'A Tia Lurdinha pede colheitas. A Dona Cida pede pedra, lenha e, para quem já explora a mina, minério. O Tio Cedinho pede lenha, feijão e milho. A Ana pede peixes da sua fazenda e milho para isca. O Guilherme pede capim, cenoura e grãos para os cavalos. O Wilso pede ervas e raízes, e cogumelo se a sua fazenda for da Mata.',
  ordersSeed: (level: number): string =>
    `A partir do nível ${level}, encomendas de pedra, lenha, capim, cogumelo, minério e peixe também dão uma semente rara como recompensa.`,
  lettersTitle: 'Correio',
  letters: {
    round: 'O Danilo passa à meia-noite e deixa as cartas no correio da fazenda. Bandeirinha levantada é carta nova.',
    news: 'Sempre que você sobe de nível, os moradores escrevem avisando o que foi liberado.',
    gifts: 'Presentes de amigos também chegam pelo correio.',
  },
  parcels: (open: string): string =>
    `Tudo o que você encomenda da Ana e da Dona Cida chega às ${open}, em uma carta de cada uma: varas, iscas, ferramentas e barras. Abra a carta e toque em Retirar. Se a Bolsa estiver cheia, a encomenda fica guardada na carta.`,
  alerts: `Fora do jogo, o correio avisa no seu aparelho assim que chega uma carta ou um presente. ${TURN_ON_ALERTS}`,
  donateTitle: 'Doações e Livro de Ouro',
  donate: (amounts: string): string =>
    `Você pode doar na caixa em frente à capela (${amounts}). As doações de todos os jogadores se somam para restaurar a vila, uma construção de cada vez.`,
  goal: (name: string, reis: string): string => `${name}: ${reis}`,
  goalName: { capela: 'Capela', torre: 'Torre do sino', coreto: 'Coreto' } as Record<string, string>,
  goldenBook: (first: string): string =>
    `Quem soma ${first} ou mais em doações entra no Livro de Ouro da capela. Continue doando para subir de faixa.`,
  clinicTitle: 'Clínica do Wilso',
  clinicSearch: 'acupuntura agulha médico doutor clínica hospital cansado cansaço recuperar energia',
  clinic: {
    how: 'Entre na clínica, toque no Wilso e escolha Acupuntura. Ele atende a qualquer hora.',
    gives: (energy: number): string =>
      `Uma sessão devolve ${energy} de energia na hora. É uma por dia, e a próxima libera à meia-noite.`,
    fits: 'Ele só atende se a energia toda couber na sua barra, para você não pagar por ponto perdido.',
    worth: (share: string): string =>
      `O preço acompanha o seu nível: é cerca de ${share} do que essa energia rende plantando a semente mais nova que você já pode comprar. Compensa quando falta energia e ainda há canteiro para plantar. Para pescar ou minerar, costuma sair mais caro do que rende.`,
  },
  clinicHead: ['A partir do nível', 'Sessão'],
  whoTitle: 'Quem é quem',
  whoHead: ['Quem', 'O que faz'],
  daniloName: 'Danilo',
  who: {
    patricia: 'Filha da Tia Lurdinha. Na banca dela você compra galinhas, vacas, cabras e ração.',
    lurdinha:
      'Esposa do Tio Cedinho e mãe da Patricia. Cura quase tudo com verdura, chá e vitamina. Vende sementes, compra sua colheita na hora e cuida da feira, com a decoração da semana.',
    guilherme:
      'Filho do Tio Cedinho e da Tia Lurdinha, irmão da Patricia. Vive no estábulo, é doido por cavalo e até relincha. Vende os cavalos e o apito.',
    cida: 'É a ferreira da vila. Melhora suas ferramentas, funde minérios em barras e vende as receitas das máquinas.',
    ana: 'Sua prima, dona do Pancho, da Pantufa e da Pandora. Vende varas e iscas e adora contar como ganhou seus prêmios de pesca — a cada história, o peixe cresce.',
    cedinho:
      'Marido da Tia Lurdinha. Aposentou, mas não para quieto: vive de café e faz a própria cerveja. Na carpintaria, faz obras, reforma a sua casa, vende enfeites e prevê o tempo de amanhã na sua fazenda.',
  } satisfies Record<VillageNpcId, string>,
  wilsoName: 'Wilso',
  wilso:
    'É o doutor da vila, apaixonado por medicina chinesa. Faz acupuntura na clínica e busca quem fica preso na maré do Brejo do Sapo.',
  danilo: 'É o entregador. À meia-noite, paga o que está no caixote e deixa as cartas no correio.',
} as const

export const HORSES_GUIDE = {
  head: ['Cavalo', 'Tipo', 'Nível', 'Preço', 'Velocidade'],
  speed: 'A velocidade é comparada com andar a pé.',
  once: 'Cada cavalo é comprado uma vez só e já vem com o nome que o Guilherme deu. Ele não pode ser vendido de volta.',
  oneOut:
    'Só um cavalo fica fora do estábulo por vez. Para trocar, fale com o Guilherme e escolha outro dos seus: é de graça, e o que estava com você volta sozinho.',
  rideTitle: 'Montar e desmontar',
  ride: {
    mount: 'Toque no seu cavalo e escolha a sela para montar. Montado, toque nele de novo para desmontar.',
    work: 'Para plantar, usar uma ferramenta ou pescar, você desce sozinho. Para subir de novo, basta tocar no cavalo.',
    doors:
      'Cavalo não entra na mina, nas construções nem na fazenda de um amigo. Você desce na entrada, e ele espera do lado de fora. Na sua fazenda ele entra.',
    waits:
      'Ele fica parado onde você desceu, mesmo com o jogo fechado, e todos podem ver. Uma plaquinha mostra o nome dele e o do dono.',
    goesHome: (days: number): string =>
      `Se você passar ${days} dias sem entrar no jogo, ele volta sozinho para o estábulo.`,
    call: (open: number, close: number): string =>
      `Deixou o cavalo longe? O Guilherme chama de graça, das ${open}h às ${close}h.`,
  },
  whistleTitle: 'Apito',
  whistle: {
    buy: (level: number, price: string): string =>
      `A partir do nível ${level}, o Guilherme vende um apito por ${price}. Um só serve para todos os seus cavalos.`,
    use: 'Escolha o apito na Bolsa e toque em Apitar: ela se fecha, e o cavalo vem correndo de onde estiver.',
    where: 'O apito não funciona onde cavalo não entra, nem com todos os seus cavalos no estábulo.',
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
    targets: 'Dá para roubar colheitas maduras da horta e da estufa, ovos dos ninhos e leite do celeiro.',
    take: (seconds: number): string =>
      `Durante a visita, toque na colheita, no ninho ou no animal e depois na máscara. Fique parado por ${seconds} segundos até a barra encher (para quem tem reputação de Malandro, enche mais rápido).`,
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
      `Cada fazenda também tem um limite diário somando todos os visitantes: ${share} do total de canteiros, galinhas, vacas e cabras. A horta inicial, com ${plots} canteiros, pode ser roubada no máximo ${limit} vezes por dia.`,
    reset:
      'Os limites zeram à meia-noite (horário de Brasília). Só conta quando a barra completa — mesmo que o dono recupere os itens depois, o roubo continua contando.',
    disc: 'O disco de ladrão, logo abaixo da energia, mostra quantos roubos você já fez no dia. Toque nele para ver os limites.',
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
    note: 'Se você for roubado enquanto estiver fora, o bilhete do Danilo avisa quem passou, o que levou e em qual quantidade. Tentativas interrompidas e itens recuperados não aparecem no bilhete. Ele também conta quem jogou pozinho de boa sorte nas suas plantas.',
  },
  dog: {
    title: 'O cachorro de guarda',
    repair: (level: number, price: string, wood: string, work: string): string =>
      `O cachorro chega assim que a casinha dele for consertada. Peça a obra ao Tio Cedinho na carpintaria a partir do nível ${level}: custa ${price}, ${wood} de lenha e ${work} de trabalho.`,
    name: (letters: number): string =>
      `Para dar um nome a ele, toque na casinha e escolha Dar nome. Cabem até ${letters} letras, contando os espaços. O nome fica escrito na casinha, quem visita sua fazenda também vê, e você pode trocar quando quiser, sem pagar nada.`,
    pet: 'Para fazer carinho, toque na casinha e escolha Fazer carinho. Ele abana o rabo e late feliz. Não gasta energia, e só o dono da fazenda pode.',
    bark: `Ele late na hora em que alguém começa a roubar. Se você estiver na fazenda (mesmo dentro de casa), o retrato dele aparece com “Au! Au! Au!”. Se estiver fora do jogo, o aviso chega como notificação no seu aparelho. ${TURN_ON_ALERTS} No iPhone, adicione antes o jogo à Tela de Início.`,
    only: 'O cachorro só avisa: quem corre atrás do ladrão é você. Sem ele, os roubos funcionam do mesmo jeito, só não há alerta.',
  },
  alert: {
    title: 'Aviso de colheita',
    ready: `Fora do jogo, seu aparelho avisa na hora em que uma colheita, um ovo ou o leite fica pronto, de dia ou de noite, para você chegar antes do ladrão. ${TURN_ON_ALERTS}`,
    pace: (first: string, between: string, unanswered: number): string =>
      `Nada chega nos primeiros ${first} depois que você sai, e entre dois avisos passam pelo menos ${between}. Depois de ${unanswered} avisos sem você abrir o jogo, eles param até você voltar.`,
  },
  /** What people may type to find each block. */
  search: {
    all: 'roubo roubar ladrão máscara',
    limits: 'roubo roubar ladrão proteção proteger',
    recover: 'roubo roubar ladrão recuperar pegar de volta',
    dog: 'roubo roubar ladrão cachorro cão latido latir proteção casinha notificação notificações aviso',
    alert: 'roubo roubar ladrão notificação notificações aviso avisar celular colheita pronta madura ovo leite',
  },
} as const

export const BAG = {
  bag: (slots: number, stack: number): string =>
    `A Bolsa tem ${slots} espaços, e cada espaço empilha até ${stack} unidades do mesmo item com a mesma qualidade.`,
  chest: (slots: number): string =>
    `O Baú fica ao lado da porta da casa e começa com ${slots} espaços. Toque nele para abrir.`,
  growTitle: 'Aumentar o Baú',
  growHead: ['Nível', 'Espaços', 'Preço'],
  free: 'Grátis',
  grow: 'Chegou ao nível necessário? Toque no Baú e depois no balão com a seta verde para comprar a melhoria. Os espaços novos liberam na hora, e você paga uma única vez.',
  full: 'Com a Bolsa cheia, não dá para colher, cortar, minerar nem pescar. Guarde algo no Baú ou venda antes de continuar.',
  quantity:
    'Selecione um item e use os botões de menos e mais para escolher a quantidade. Toque no número para alternar direto entre uma unidade e o máximo.',
  bamboo:
    'A vara de bambu ocupa um espaço na Bolsa. Se estiver usando outra vara, você pode guardá-la no Baú, mas não pode vendê-la nem enviá-la de presente.',
  tabs: 'Na aba Bolsa, toque em Guardar para levar itens ao Baú. Na aba Baú, toque em Retirar para trazê-los de volta. Se já houver itens iguais e da mesma qualidade no Baú, aparece um botão redondo no topo da aba Bolsa. Toque nele para guardar todos os iguais de uma vez, até onde couber.',
} as const
