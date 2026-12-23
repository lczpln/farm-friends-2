/**
 * Every wiki text that is not a game number, in pt-BR: section intros, what a villager does, what a piece is for. A
 * text never holds a game number: where a sentence needs one it is a function that takes the value, and the view fills
 * it from @ff2/shared. Update these in the same PR that changes the game system they describe.
 */
import { workArea } from '@ff2/shared'
import type { AreaTool, ForgeTool, RepairId, VillageNpcId, WaterNeed, WorkAreaShape } from '@ff2/shared'

export const PAGE = {
  title: 'Wiki do sítio',
  intro:
    'O guia do sítio: quanto tempo cada coisa leva, quanto custa, quanto vende e em que nível se abre. Tudo vem direto das regras do jogo.',
  searchLabel: 'Buscar na wiki',
  searchPlaceholder: 'Buscar milho, mina, carpintaria...',
  clear: 'Limpar busca',
  nothing: 'Nada encontrado. Tente outra palavra.',
  results: (count: number): string => (count === 1 ? `${count} resultado` : `${count} resultados`),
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
  carpintaria: {
    title: 'Carpintaria',
    icon: 'tora',
    intro: (open: number, close: number) =>
      `Peça o conserto ao Tio Cedinho na vila. Ele cuida de uma obra por vez, das ${open}h às ${close}h, no horário de Brasília. O tempo que faltar fica para o próximo dia de trabalho.`,
  },
  decoracao: {
    title: 'Decoração',
    icon: 'canteiro-de-margaridas',
    intro: `Na carpintaria do Tio Cedinho, na aba Decoração, escolha o enfeite, ajuste a quantidade e toque em Comprar. As peças vão direto para a Bolsa, junto com os outros itens. Os enfeites sazonais só aparecem na época da festa.`,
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
    intro: 'Peixes, varas, iscas e pontos de pesca. O preço é o da venda do peixe, sem estrela.',
  },
  bichos: {
    title: 'Galinheiro e celeiro',
    icon: 'ovo',
    intro: 'Os bichos comem toda noite. Bicho bem alimentado dá produto, e noites seguidas melhoram o produto.',
  },
  vila: {
    title: 'Vila e comércio',
    icon: 'moeda',
    intro: 'Como o dinheiro anda: venda, encomendas, doações, amigos e as pessoas da vila.',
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
  line: `Linha de ${workArea(0, 0, { shape: 'line', axis: 'u' }).length}`,
  cross: `Cruz de ${workArea(0, 0, { shape: 'cross', axis: 'u' }).length}`,
  square: `Quadrado de ${workArea(0, 0, { shape: 'square', axis: 'u' }).length} covas`,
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
  smelt: (ores: number, bars: readonly string[], goldPrice: string): string =>
    `Dona Cida funde ${ores} minérios do mesmo metal em uma barra (${bars.join(', ').toLowerCase()}), pronta quando o dia da mina vira. Barras e minério de cobre e de prata não se vendem; o minério de ouro vale ${goldPrice}.`,
} as const

export const CARPENTRY = {
  title: 'Consertos e melhorias',
  head: ['Obra', 'Nível', 'Preço', 'Lenha', 'Pedra', 'Barras de cobre', 'Trabalho'],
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
  } satisfies Record<RepairId, string>,
  order: (name: string, stage: number) => (stage === 1 ? name : `${name} · etapa ${stage}`),
  decoration: (name: string, seasonal: boolean) => `Decoração · ${name}${seasonal ? ' (sazonal)' : ''}`,
  chip: (name: string) => `Carpintaria · ${name}`,
} as const

export const MINE = {
  open: (level: number): string =>
    `A boca fica no fim da rua da serra, na Vila do Sino. A Dona Cida manda a carta no nível ${level}; lida a carta, a boca abre.`,
  floors: (floors: number, band: number, stops: string): string =>
    `${floors} andares em faixas de ${band}. A caçamba para nos andares ${stops}, só nos que você já alcançou.`,
  rocks: (rocks: number, hitsSmall: number, hitsBig: number): string =>
    `Cada andar tem ${rocks} pedras, e cada uma sorteia seu minério pela chance do andar. Pedra e cobre vêm em pedras pequenas (${hitsSmall} batidas); prata e ouro, em grandes (${hitsBig} batidas).`,
  reset: (hour: number): string => `As pedras voltam às ${hour}h, junto com o sino da vila.`,
  energy: (energy: number): string => `Cada batida da picareta gasta ${energy} de energia. Andar na mina é de graça.`,
  share: (players: number): string => `Até ${players} jogadores dividem a mesma cópia de um andar.`,
  passage: (hits: number, energy: number): string =>
    `Pedra da passagem: ${hits} batidas no total, de todo mundo, e ${energy} de energia cada. Quebrada, abre a escada para o andar de baixo para todos, até as pedras serem sorteadas de novo.`,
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
  theft: 'Roubo em visitas liberado',
  seed: (name: string): string => `Semente de ${name.toLowerCase()}`,
  energy: (amount: number, total: number): string => `+${amount} de energia (total ${total})`,
  garden: (cols: number, rows: number, plots: number): string => `Horta ${cols} × ${rows} (${plots} covas)`,
  mine: 'A mina abre',
  cow: 'Vaca no celeiro',
  goat: 'Cabra no celeiro',
  spot: (name: string): string => `Pesca: ${name}`,
  rod: (name: string): string => name,
  area: (shape: string, tool: string): string => `${tool}: ${shape.toLowerCase()}`,
} as const

export const FISHING = {
  facts: {
    cast: (energy: number): string => `Cada lançamento gasta ${energy} de energia. Perder o peixe não custa mais nada.`,
    first: (energy: number): string =>
      `A primeira vez que você pega cada espécie rende o XP de ${energy} de energia, uma vez só.`,
    rods: 'Toda vara pode fisgar os peixes do lugar. Uma vara melhor aumenta as chances de encontrar peixes raros e facilita a disputa.',
    stars:
      'Como na horta, as estrelas dependem do seu nível e do cuidado. Acerte os toques e evite as fintas. As iscas não dão estrelas.',
    piracema: (from: string, to: string): string =>
      `Piracema, de ${from} a ${to}: os peixes nativos migradores ainda mordem, mas voltam pra água. Dão XP e entram no álbum, só não vendem.`,
  },
  rain: (faster: string): string => `Na chuva o peixe morde mais cedo: a espera cai ${faster}.`,
  fishHead: ['Peixe', 'Vara indicada', 'Tamanho', 'Venda', 'Onde', 'Raridade'],
  size: (min: number, max: number): string => `${min} a ${max} cm`,
  piracemaTag: 'piracema',
  exoticTag: 'livre na piracema',
  rodsTitle: 'Varas',
  rodsHead: ['Vara', 'Nível', 'Preço'],
  starter: 'Inicial',
  shop: (count: number) =>
    'A Ana vende varas e iscas na vila. Na primeira conversa, ela dá uma lata com ' +
    count +
    ' minhocas. Na Bolsa, escolha a vara ou a isca e toque em Usar. Dá para pescar sem isca. Você só gasta a isca quando pega um peixe. Se nenhum peixe atraído pela isca morde naquele lugar e horário, ela fica na Bolsa.',
  spotsTitle: 'Pontos de pesca',
  spotsHead: ['Ponto', 'Nível', 'Onde fica'],
  baitsTitle: 'Iscas',
  baitsHead: ['Isca', 'Nível', 'Efeito', 'Preço por unidade'],
  worm: (reduction: string) => 'Reduz a espera em ' + reduction,
  notSold: 'Fora da loja',
  spotWhere: {
    rio: 'Só nas fazendas de rio, desde o primeiro dia.',
    estrada: 'Público, no mapa fora da fazenda. Abre pra todos com o conserto da ponte.',
    corredeira: 'Nas terras das fazendas de serra.',
    lagoa: 'Nas fazendas de mata.',
    barco: 'No cais da vila, no barco da Ana.',
  } as Record<string, string>,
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
  anyTier: 'qualquer',
  tierOrBetter: (tool: string, tier: string): string => `${tool} de ${tier} ou melhor`,
  drop: (name: string, min: number, max: number): string =>
    min === max ? `${min} ${name}` : `${min} a ${max} ${name}`,
  factsTitle: 'Árvores e tocos',
  stump: (regrow: string, sapling: string): string =>
    `Um toco vira árvore de novo depois de ${regrow}, e a muda aparece com ${sapling}.`,
  stumpSeed: (odds: string): string =>
    `Arrancar o toco dá uma semente de árvore em ${odds} das vezes. Derrubar a árvore não dá semente.`,
  weedsSeed: (odds: string): string => `Cortar mato dá semente de ${odds} das vezes.`,
  plant: (energy: number, spacing: number): string =>
    `Na sua fazenda, escolha a semente de árvore na Bolsa, toque em Plantar e depois na grama livre. Gasta ${energy} de energia e precisa de ${spacing} de distância de outra árvore.`,
  plantGrow: (sprout: string, sapling: string, full: string): string =>
    `A semente brota com ${sprout}, vira muda com ${sapling} e é árvore com ${full}.`,
  storm: (min: number, max: number, odds: string): string =>
    `Depois de uma tempestade caem de ${min} a ${max} gravetos, mais embaixo das árvores. Em ${odds} das tempestades o vento derruba uma árvore grande do mapa, na direção do vento: o tronco caído vira toco ao ser cortado.`,
  regrow: (twigs: string): string =>
    `Pedras e mato cortados não voltam no mesmo lugar: novos nascem em grama livre. Gravetos voltam em ${twigs}.`,
} as const

export const ANIMALS = {
  coopTitle: 'Galinheiro',
  coopSizes: (sizes: string): string => `O galinheiro cresce em tamanhos de ${sizes} galinhas.`,
  hen: (price: string): string => `Galinha: ${price}.`,
  racao: (price: string, milho: number, capim: number): string =>
    `Ração pronta da Tia Lurdinha: ${price}. Em casa, cada milho rende ${milho} porções e cada capim rende ${capim}.`,
  silo: (portions: number): string => `O silo guarda ${portions} porções e completa os cochos toda noite.`,
  egg: (price: string, eggs: number): string => `Ovo: ${price}, até ${eggs} por ninho.`,
  meal: (portions: number): string => `Cada bicho come ${portions} porção por noite.`,
  streak: (steps: string): string =>
    `Noites seguidas bem alimentada melhoram o produto: ele sobe de qualidade nas noites ${steps}. Noite sem comer zera a conta.`,
  barnTitle: 'Celeiro',
  barnSizes: (sizes: string): string => `O celeiro cresce em tamanhos de ${sizes} baias.`,
  barnHead: ['Bicho', 'Nível', 'Preço', 'Leite', 'Queijo'],
  name: { vaca: 'Vaca', cabra: 'Cabra' } as Record<string, string>,
  milkIcon: { vaca: 'leite', cabra: 'leite-de-cabra' } as Record<string, string>,
  milking: (buckets: number): string => `Cada ordenha dá ${buckets} balde de leite.`,
  cheese: (factor: string): string => `Queijo vale ${factor} o leite que o originou e sai com a mesma qualidade.`,
} as const

export const VILLAGE = {
  sellTitle: 'Vender',
  sell: (ratio: string): string =>
    `Escolha o item e a quantidade. Na caixa de envio, toque em Enviar. O Danilo leva tudo à meia-noite e paga o preço cheio. Até lá, abra a aba “Na caixa” para retirar itens. Na barraca da vila, toque em Vender para receber na hora ${ratio} do preço.`,
  hours: (open: number, close: number): string =>
    `A vila fica aberta das ${open}h às ${close}h (Brasília). Fora disso os moradores estão em casa.`,
  start: (reis: string, seeds: string): string => `Você começa com ${reis} e as sementes: ${seeds}.`,
  seedCrate: (basic: number, kinds: number, stock: number): string =>
    `Caixote de sementes da Tia Lurdinha: as sementes até o nível ${basic} são sempre vendidas, sem limite. Acima disso o caixote tem ${kinds} sementes do dia, ${stock} de cada, por jogador.`,
  ordersTitle: 'Mural de encomendas',
  orders: (min: number, max: number, hour: number): string =>
    `O mural sorteia de ${min} a ${max} encomendas por dia e vira às ${hour}h. Pedem coisas que você já consegue fazer.`,
  ordersPay: (factor: string, share: string): string =>
    `Cada encomenda paga ${factor} o preço da caixa. As encomendas do dia somam no máximo ${share} do que um dia de trabalho rende no seu nível.`,
  donateTitle: 'Doações e Livro de Ouro',
  donate: (amounts: string): string =>
    `A caixa da capela aceita doações de ${amounts}. Todo mundo do servidor soma na mesma meta.`,
  goal: (name: string, reis: string): string => `${name}: ${reis}`,
  goalName: { capela: 'Capela', torre: 'Torre do sino', coreto: 'Coreto' } as Record<string, string>,
  goldenBook: (first: string, growth: string): string =>
    `O Livro de Ouro registra seu nome por faixa de doação: a primeira abre em ${first} e cada faixa pede ${growth} a anterior.`,
  friendsTitle: 'Amigos',
  friends:
    'Amigo se pede pelo nome do personagem, e só vale quando o outro aceita. Visitar a fazenda de um amigo só deixa pescar e pegar.',
  theftLead: 'Para pegar algo na visita ou proteger a sua fazenda, veja ',
  gifts: (perDay: number): string =>
    `Presentes pra amigos: até ${perDay} itens por dia, somando todos os amigos. O presente espera no correio até você abrir. Se a Bolsa estiver cheia, libere espaço e tente de novo.`,
  reputationTitle: 'Reputação',
  reputation: (max: number): string =>
    `Uma barra no seu Perfil, de -${max} (Malandro) a +${max} (Gente Boa). Todo mundo começa no zero, e só você vê a sua.`,
  reputationGood: (gift: number, tree: number, help: number, order: number): string =>
    `Sobe com presente (+${gift} por amigo por dia), árvore plantada no Morro (+${tree}), ajuda na obra de um amigo (+${help}) e encomenda do mural entregue (+${order}).`,
  reputationBad: (theft: number, tree: number): string =>
    `Desce a cada roubo que você leva embora (-${theft}) e a cada árvore derrubada no Morro (-${tree}). Se o dono recuperar a colheita, aquele roubo não conta. As árvores da sua fazenda não contam.`,
  reputationDrift: (slow: number, fast: number): string =>
    `À meia-noite ela volta um pouco para o zero: ${slow} pontos perto do meio, até ${fast} nas pontas.`,
  reputationTitles: (side: number, top: number): string =>
    `Os títulos: Neutro até ${side} pontos, depois Malandro ou Gente Boa e, a partir de ${top}, Rei dos Ladrões ou Coração de Ouro.`,
  goodPerks: (discount: string, bonus: string): string =>
    `Gente Boa, com a barra cheia: ${discount} de desconto em sementes, ração, animais, varas, iscas e enfeites, e ${bonus} a mais nas encomendas do mural.`,
  badPerks: (from: number, to: number, ratio: string): string =>
    `Malandro, com a barra cheia: o roubo cai de ${from} segundos para ${to}, e a barraca da vila paga ${ratio} do preço.`,
  whoTitle: 'Quem é quem',
  whoHead: ['Quem', 'O que faz'],
  daniloName: 'Danilo',
  who: {
    patricia: 'Filha da Tia Lurdinha. Vende galinhas, vacas e cabras na banca dela.',
    lurdinha: 'Vende sementes no caixote e na barraca da vila e pede colheitas no mural.',
    cida: 'A ferreira da vila: forja as ferramentas, funde os minérios e abre a mina.',
    ana: 'Sua prima, dona do Pancho, da Pantufa e da Pandora. Vende varas e iscas e conta como ganhou seus prêmios de pesca. A cada história, o peixe cresce.',
    cedinho: 'Apresenta a fazenda no primeiro dia. Na carpintaria, aceita consertos e vende enfeites para o sítio.',
  } satisfies Record<VillageNpcId, string>,
  danilo: 'O entregador: leva a caixa de envio e traz as cartas à meia-noite.',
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
    `O Baú, ao lado da porta da casa, tem ${slots} espaços. Só mexe nele quem está perto.`,
  full: 'Com a Bolsa cheia, colheita, corte, mineração e pesca não funcionam: guarde ou venda antes.',
  quantity:
    'Escolha o item e ajuste a quantidade com os botões de menos e mais. Toque no número para alternar entre uma unidade e o máximo.',
  bamboo:
    'A vara de bambu ocupa espaço na Bolsa. Você pode guardá-la no Baú se estiver usando outra vara, mas não pode vendê-la nem dá-la de presente.',
  tabs: 'Na aba Bolsa, toque em Guardar para mandar os itens para o Baú. Na aba Baú, toque em Retirar para trazê-los de volta. Com Guardar iguais, você transfere de uma vez os itens que já estão no Baú com a mesma qualidade, até onde couber.',
} as const
