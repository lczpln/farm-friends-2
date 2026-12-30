import { villageFacts } from './model/village'
/**
 * The guide's own subjects in pt-BR: the first day, the kinds of farm, the weather, buildings and machines, friends and
 * the places of the world. Like texts.ts, no game number is ever typed here: a sentence that needs one takes the value.
 */
import {
  MONJOLO,
  MEAL_WAIT_HOURS,
  HOUR_MS,
  NURSERY_BATCH_MS,
  FRUIT_TREE_SPACING,
  FRUIT_OFF_MULTIPLIER,
  SEASON_STAR_CAP,
} from '@ff2/shared'
import type { Biome, MachineId, RepairId, WeatherInstrument } from '@ff2/shared'
import { listed, number } from './format'
import type { RoutineTime } from './model/routine'
import { pricesByStars } from './model/stars'
import { CROP_STAT, SALE, TURN_ON_ALERTS } from './texts'

export const GUIDE_SECTION = {
  comeco: { title: 'Como começar', icon: 'broto' },
  fazendas: { title: 'Tipos de fazenda', icon: 'mapa' },
  clima: { title: 'Clima', icon: 'sol-nuvem' },
  cozinha: { title: 'Cozinha e forno', icon: 'moqueca' },
  construcoes: { title: 'Construções e máquinas', icon: 'desbloqueio-galinheiro' },
  amigos: { title: 'Amigos', icon: 'amigos' },
  lugares: { title: 'Trilha, Morro e rio', icon: 'andar' },
} as const

export const START = {
  dayTitle: 'Seu primeiro dia',
  day: {
    plant: (reis: string, seeds: string): string =>
      `Você começa com ${reis}, além de ${seeds}. A horta já vem arada: toque em um canteiro, escolha Plantar e selecione a semente.`,
    water: 'Pegue o regador e molhe o que plantou. Sem água, a planta não cresce.',
    wait: (crop: string, time: string): string =>
      `Agora é só esperar: ${crop} é a cultura mais rápida e fica pronta em ${time}. Tudo continua crescendo mesmo com o jogo fechado.`,
    harvest: 'Quando a planta estiver madura, dê dois toques nela para colher.',
    sell: 'Coloque a colheita no caixote perto da casa. O Danilo passa à meia-noite e paga por tudo.',
    again: 'Compre novas sementes no caixote da Tia Lurdinha, ao lado da porteira, e repita o ciclo.',
  },
  meanwhileTitle: 'Enquanto a horta cresce',
  meanwhile: {
    wood: 'Corte árvores, quebre pedras e roce o mato — você vai precisar de bastante lenha e pedra para as obras.',
    village: 'Saia pela porteira, siga a Trilha e visite a Vila do Sino, onde ficam as lojas e o mural de encomendas.',
    fish: 'Se a sua fazenda for de Beira do rio, você já pode pescar no quintal desde o primeiro dia.',
    friends: 'Adicione amigos para visitar outras fazendas, ajudar em obras e trocar presentes.',
  },
  controlsTitle: 'Como jogar no celular',
  controls: {
    tap: 'Toque em qualquer objeto para ver o que pode fazer com ele, ou toque no chão e escolha Andar para ir até lá.',
    paint: 'Com uma ferramenta ou semente na mão, toque nos canteiros ou arraste o dedo para marcar vários de uma vez.',
    queue: (most: string): string =>
      `Não precisa esperar uma ação acabar: enquanto o fazendeiro trabalha, toque em outra coisa para colocá-la na fila (cabem até ${most} ações em espera).`,
    queueOrder:
      'Os números mostram a ordem da fila. Para cancelar um item, toque nele ou no número e escolha o X. Se mandar andar, a fila inteira é cancelada.',
    away: 'Terminou de usar a ferramenta? Toque no botão verde dela para guardá-la.',
    pan: 'Arraste o dedo para mover a câmera. Com uma ferramenta na mão, use dois dedos.',
    pin: 'Se perder o fazendeiro de vista, toque no seu retrato na borda da tela para centralizar a câmera.',
  },
  desktopTitle: 'No computador',
  desktop: {
    walk: 'Ande com as teclas WASD ou com as setas.',
    act: 'Aperte E ou a barra de espaço para interagir com o que estiver mais perto.',
    mouse: 'O mouse funciona do mesmo jeito que o toque no celular.',
  },
  routineTitle: 'O que acontece em cada hora',
  routineHead: ['Hora', 'O que muda'],
  routineNote: 'O jogo segue o horário de Brasília.',
  routine: {
    midnight:
      'O Danilo paga o que está no caixote e entrega as cartas dos moradores. Os animais comem, chegam as sementes do dia no caixote da Tia Lurdinha e os limites de presentes e roubos zeram.',
    morning:
      'As lojas da vila abrem, o mural traz pedidos novos, as pedras da mina reaparecem, as encomendas da Ana e da Dona Cida chegam pelo correio e a bica rega a horta.',
    evening:
      'As lojas da vila fecham e o Tio Cedinho para de trabalhar até a manhã seguinte. Os murais continuam funcionando.',
  } satisfies Record<RoutineTime, string>,
  back: 'Ao fechar o jogo, seu fazendeiro permanece no mapa por alguns segundos. Quando voltar, você continua de onde parou.',
} as const

export const FARMS = {
  intro:
    'Ao criar sua fazenda, o jogo sorteia um destes quatro tipos. A escolha é permanente, e cada bioma tem suas vantagens.',
  head: ['Fazenda', 'Pesca', 'Terra molhada', 'Para catar', 'Temperatura'],
  spot: (name: string, level: number): string => `${name}, nível ${level}`,
  noSpot: 'Sem pesca no quintal',
  soil: ['Dura mais', 'Dura bem', 'Normal', 'Seca mais rápido'],
  climate: (min: number, max: number): string => `${min} a ${max} °C`,
  aboutTitle: 'Como é cada tipo',
  about: {
    rio: 'Ótima para quem gosta de pescar. O riacho passa no quintal e a terra segura bem a umidade.',
    mata: 'A lagoa da Mata é poluída e não dá para pescar nela. Suas tardes são mais frescas que as do Campo.',
    serra:
      'A mais fria de todas. É ótima para hortaliças de clima fresco, mas é onde a geada mais aparece. Para pescar, visite um amigo com rio ou vá ao Rio da estrada.',
    campo:
      'A mais quente, ideal para culturas de calor. Em compensação, a terra seca mais rápido e não há água para pescar no quintal.',
  } satisfies Record<Biome, string>,
  paceTitle: 'O que nasce em cada uma',
  paceIntro:
    'Pedras e mato nascem sozinhos em áreas livres de grama, e os tocos deixados no chão voltam a virar árvores.',
  paceHead: ['Fazenda', 'Pedras novas', 'Mato novo', 'Toco vira árvore'],
  perWeek: (count: string): string => `Umas ${count} por semana`,
  perDay: (count: string): string => `Uns ${count} por dia`,
  stumpTime: (small: string, big: string): string => `Pequena em ${small}, grande em ${big}`,
  paceNote: 'Os valores são médias: em alguns dias nasce mais, em outros menos.',
  forage: (price: string): string =>
    `Cada item de coleta só aparece no seu tipo de fazenda. Pegue com a mão (sem gastar ferramenta) — cada unidade rende ${price} na venda.`,
} as const

export const WEATHER = {
  intro:
    'O tempo muda de hora em hora e varia pelo mapa: pode estar chovendo na sua fazenda e fazendo sol na de um amigo.',
  effectTitle: 'O que o tempo faz com a horta',
  rain: 'A chuva rega todos os canteiros automaticamente, mesmo com o jogo fechado.',
  dry: (floor: string, max: string): string =>
    `Calor, sol forte, vento e ar seco fazem a terra secar mais rápido. Mesmo no pior dia, uma rega dura pelo menos ${floor}; nos dias frescos, chega a ${max}.`,
  dew: (hours: string): string => `Em noites de orvalho, a terra que já estava molhada ganha mais ${hours} de umidade.`,
  temperature: (days: number, slowest: string): string =>
    `Cada cultura tem sua faixa de temperatura (mostrada no cartão dela), calculada pela média dos últimos ${days} dias. Fora dessa faixa, ela cresce mais devagar, mas nunca abaixo de ${slowest} da velocidade normal.`,
  hatesRain: (days: number, crops: string): string =>
    `Algumas culturas não gostam de excesso de chuva e crescem mais devagar após ${days} dias muito chuvosos: ${crops}.`,
  frost: (hardy: string): string =>
    `Na geada, quase tudo cresce pela metade da velocidade até o tempo esquentar. Só estas culturas resistem sem perder ritmo: ${hardy}.`,
  shelter: 'Dentro da estufa, a horta fica protegida de geada, frio e calor: tudo cresce em velocidade máxima.',
  moreTitle: 'O que mais muda',
  storm:
    'Tempestades derrubam gravetos e, às vezes, um jequitibá, a árvore grande — ótimo para juntar lenha no dia seguinte.',
  fish: 'Em dias de chuva, os peixes mordem mais rápido.',
  moon: 'As fases da lua acompanham o céu de verdade: a lua cheia ilumina a noite, enquanto a lua nova deixa tudo mais escuro. Nuvens e chuva escondem o luar.',
  forest: 'Quanto mais árvores de pé houver no Morro de todos, mais chove na região. Saiba mais em ',
  readTitle: 'Como saber o tempo',
  clock: 'Toque no relógio no topo da tela para conferir o tempo atual.',
  uncle:
    'Pergunte “Como vai o tempo?” ao Tio Cedinho para saber a previsão de amanhã na sua fazenda. Ele não está na vila enquanto faz uma obra para você.',
  toolsHead: ['Instrumento', 'Nível', 'Como conseguir', 'O que mostra'],
  tool: {
    termometro: {
      name: 'Termômetro',
      icon: 'termometro',
      from: 'Já vem na casa',
      shows: 'O tempo e a temperatura de agora',
    },
    galo: {
      name: 'Galo cata-vento',
      icon: 'galo-cata-vento',
      from: 'Enfeite do Tio Cedinho, colocado na fazenda',
      shows: 'A força e a direção do vento',
    },
    barometro: {
      name: 'Barômetro',
      icon: 'barometro',
      from: 'Conserto da Estação do tempo',
      shows: 'A chance de chuva nas próximas horas',
    },
    pluviometro: {
      name: 'Pluviômetro',
      icon: 'pluviometro',
      from: 'Primeira melhoria da Estação do tempo',
      shows: 'Quanto choveu hoje e na semana',
    },
    higrometro: {
      name: 'Higrômetro',
      icon: 'higrometro',
      from: 'Segunda melhoria da Estação do tempo',
      shows: 'Quanto tempo uma rega vai durar',
    },
  } satisfies Record<WeatherInstrument, { name: string; icon: string; from: string; shows: string }>,
} as const

export const BUILDINGS = {
  /** "1 barra de cobre" vs "5 barras de cobre", while wood and loose stone stay uncountable. */
  material: (qty: number, formatted: string, name: string): string => {
    const lower = name.toLowerCase()
    return `${formatted} ${qty === 1 ? lower : lower.replace(/^(barra|minério) /, '$1s ').replace(/^(diamante|ametista|cenoura)$/, '$1s')}`
  },
  title: 'Construções',
  garden: (cols: number, rows: number): string =>
    `A segunda horta começa com ${cols} × ${rows} canteiros e uma bica quebrada. Toque na placa ao lado de cada horta para ampliá-la.`,
  how: 'Na carpintaria do Tio Cedinho, abra a aba Obras, escolha a construção e mostre o lugar dela na fazenda. O pagamento e os materiais são entregues na hora do pedido.',
  wait: (open: number, close: number): string =>
    `O tempo de obra só corre das ${open}h às ${close}h, e o Tio Cedinho executa uma obra por vez (incluindo consertos e a reforma da casa).`,
  help: (minutes: number): string =>
    `Amigos que visitarem sua fazenda podem ajudar: ao tocar na obra, o tempo cai ${minutes} minutos. Cada amigo pode ajudar uma vez por obra.`,
  alerts: `Fora do jogo, seu aparelho avisa na hora quando um amigo ajuda e quando a obra fica pronta. ${TURN_ON_ALERTS}`,
  head: ['Obra', 'Nível', 'Preço', 'Materiais', 'Trabalho'],
  free: 'Só os materiais',
  machinesTitle: 'Máquinas',
  machinesHow: {
    recipe: 'Compre a receita com a Dona Cida, na forja, durante o horário comercial.',
    craft:
      'Na bancada da fazenda, escolha a máquina que quer montar. Ela produz uma por vez, mas o trabalho não para à noite.',
    place:
      'Retire a máquina pronta na bancada. Depois, abra a Bolsa, toque em Colocar e posicione na fazenda ou dentro das construções.',
  },
  machinesHead: ['Máquina', 'Nível', 'Receita', 'Materiais', 'Tempo'],
  use: {
    moedor: (milho: number, capim: number): string =>
      `O Moedor faz ração na hora: cada milho rende ${milho} porções e cada capim rende ${capim}.`,
    prensa: (hours: string, factor: string): string =>
      `A Prensa transforma um balde de leite em um queijo em ${hours}. O queijo mantém as estrelas do leite e vale ${factor} o preço dele.`,
  } satisfies Record<MachineId, unknown>,
} as const

/** The mill's flour has no table of its own: its prices are said in the mill's line. */
const [flourPrice, ...flourWithStars] = pricesByStars(MONJOLO.price).map((price) => number(price))

/** What each finished repair does for the player; the ones the game does not take orders for have no line. */
export const REPAIR_USE: Partial<Record<RepairId, string>> = {
  casa: 'Aumenta a casa e abre uma cozinha com fogão a lenha ao lado do quarto. Peça na aba Casa da carpintaria. Durante a obra você entra, sai e dorme normalmente, mas não pode mover a casa.',
  forno: 'Assa pratos no quintal para vender ou recuperar energia.',
  viveiro: `Transforma uma fruta em uma muda da mesma árvore em ${NURSERY_BATCH_MS / HOUR_MS} horas, sem gastar réis (uma por vez). Mudas também podem ser compradas na feira da vila, das ${villageFacts.openHour}h às ${villageFacts.closeHour}h.`,
  monjolo: `Moenda de milho: coloque ${MONJOLO.units} milhos da mesma qualidade e volte em ${MONJOLO.hours} horas para retirar o fubá. Ele mantém as estrelas do milho e vale ${flourPrice} réis no caixote, ou ${listed(flourWithStars)} com uma, duas e três estrelas.`,
  casinha: 'Traz o cachorro de guarda, que late para avisar quando alguém tenta roubar sua fazenda.',
  estacao:
    'Mostra a chance de chuva. Com as melhorias, passa a informar também quanto choveu e quanto tempo uma rega vai durar. Peça ao Tio Cedinho e escolha o lugar na sua fazenda. Depois de pronta, pode mudar de lugar pelo botão Mover, menos durante uma melhoria.',
  ponte: 'Libera o acesso ao Rio da estrada, onde todos os jogadores podem pescar juntos.',
  estufa: 'Cria canteiros protegidos do frio, do calor e da chuva. Cada melhoria amplia a área interna.',
  bica: 'Rega automaticamente a própria horta. Toque na bica da horta desejada para pedir o conserto ou uma melhoria — cada uma alcança mais fileiras.',
}
/** January first. */
export const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const

export const REPAIR_USE_TEXT = {
  title: 'Para que serve cada obra',
  /** Before the link to the subject of the recipes. */
  recipes: ' Veja as receitas em ',
  orchardTitle: 'Árvores frutíferas',
  orchardTips: [
    `Plante a muda na grama livre, deixando pelo menos ${FRUIT_TREE_SPACING} espaços de distância de outra árvore frutífera. Não precisa regar.`,
    `A primeira colheita sempre nasce no prazo normal. Depois dela, fora da safra, a árvore demora ${FRUIT_OFF_MULTIPLIER} vezes mais para dar frutos e eles chegam no máximo a ${SEASON_STAR_CAP} estrelas.`,
    'O prazo da próxima colheita só começa a contar quando você colhe. Fruta madura parada no pé não acumula.',
    'Quer mudar a árvore de lugar? Corte com o machado e a muda volta para a Bolsa. Se a árvore já cresceu, ela também dá lenha. Plantada de novo, ela recomeça do zero.',
    'Com fruta madura no pé, colha antes: só depois dá para cortar.',
  ],
  orchardHead: [
    'Fruta',
    'Nível',
    'Muda na feira',
    'Primeira colheita',
    'Próximas, na safra',
    'Próximas, fora da safra',
    'Meses de safra',
    'Frutos',
    CROP_STAT.sell,
  ],
  months: (from: string, to: string): string => `${from}\u00a0a\u00a0${to}`,
  /** Between two seasons of a year: never alone at the end of a line. */
  andMonths: ' e\u00a0',
  orchardSearch: 'viveiro muda fruta frutífera pomar safra',
  greenhouse: (first: number, later: string): string =>
    `Começa com ${first} canteiros e, com as melhorias, passa a ${later}.`,
  spout: (hour: number): string => `Liga todo dia às ${hour}h.`,
} as const

/** Ingredients a recipe takes more than one of whose plural is not the name and an s. */
const PLURAL_NAMES: Readonly<Partial<Record<string, string>>> = {
  'Cará-do-ar': 'Carás-do-ar',
  'Ervilha seca': 'Ervilhas secas',
  'Feijão-de-corda': 'Feijões-de-corda',
  'Grão-de-bico': 'Grãos-de-bico',
  'Ora-pro-nóbis': 'Ora-pro-nóbis',
  Pimentão: 'Pimentões',
}

/** Cooking, on the kitchen's stove and in the yard's oven. */
export const COOKING = {
  intro:
    'Cozinhe o que você colhe, o que pesca e o que os animais dão. O prato vende por mais que os ingredientes, dá XP e devolve energia.',
  placesTitle: 'Onde cozinhar',
  stove: (level: number): string =>
    `O fogão a lenha fica na cozinha, a reforma que aumenta a casa. Ela abre no nível ${level}.`,
  oven: (level: number): string => `O forno a lenha fica no quintal. O conserto dele abre no nível ${level}.`,
  order: 'Os dois são pedidos ao Tio Cedinho. Veja o preço em ',
  howTitle: 'Como cozinhar',
  how: [
    'Toque no fogão ou no forno, escolha a receita e confirme. A tabela mostra o que cada prato gasta, com a lenha. O que é servido cru não precisa de fogo nem de lenha. Nenhum prato gasta a sua energia.',
    'Cabe um prato por vez em cada um. Ele cozinha mesmo com o jogo fechado e espera até você tirar.',
    'Tirar o prato do fogo dá XP, e receitas mais trabalhosas dão mais. A tabela mostra o XP no nível em que a receita abre, e ele cresce com o seu nível.',
    'Milho-pipoca não serve no lugar do milho.',
  ],
  /** Before the link to the fish and how rare each one is. */
  fish: 'Onde a receita pede peixe comum, qualquer peixe de raridade comum serve, e o mais barato vai primeiro. Os incomuns e os raros nunca entram no lugar dele. Veja a raridade de cada um em ',
  starsTitle: 'Pratos com estrelas',
  stars: [
    'Ingredientes com estrelas aumentam o preço de venda do prato, mas não mudam a energia que ele recupera.',
    'O ingrediente com menos estrelas decide as estrelas do prato, no fogão e no forno. Os que têm menos estrelas são usados primeiro.',
  ],
  eatTitle: 'Como comer',
  eat: `Em qualquer lugar, até na fazenda dos amigos e na mina, abra a Bolsa e toque em Comer. Se a energia estiver cheia, o prato fica na Bolsa. Depois de comer, espere ${MEAL_WAIT_HOURS} horas para comer de novo, mesmo que escolha outro prato. Toque no ícone do prato abaixo da barra de energia para ver a Saciedade, o tempo que falta.`,
  stoveRecipes: 'Receitas do fogão',
  ovenRecipes: 'Receitas do forno',
  head: ['Receita', 'Nível', 'Ingredientes', 'Preparo', 'Energia', 'XP', SALE.label],
  /** What people call any row of the tables. */
  search: 'prato receita',
  commonFish: (units: number): string => (units === 1 ? 'Peixe comum' : 'Peixes comuns'),
  ingredient: (name: string, units: number): string =>
    units === 1 ? name : (PLURAL_NAMES[name] ?? name.replace(/m$/, 'n') + 's'),
} as const

export const DECORATE = {
  title: 'Como enfeitar a fazenda',
  place: 'Abra a Bolsa, selecione o enfeite e toque em Colocar. Arraste até o local desejado e confirme.',
  move: 'Para reorganizar depois, toque na peça e escolha Mover — isso também funciona para a horta, o caixote, a casinha do cachorro consertada (ele vai junto), a estação do tempo pronta e outras estruturas. Enfeites podem voltar para a Bolsa usando Guardar.',
  path: 'O jogo não permite bloquear caminhos nem ocupar a frente da porteira ou do correio.',
  indoors:
    'Dentro de casa, do galinheiro e do celeiro você pode colocar máquinas e enfeites marcados como “dentro de casa”.',
  indoorsTag: 'dentro de casa',
  touch: (pieces: string): string => `Alguns enfeites têm interação ao toque: ${pieces}.`,
  fenceTitle: 'Como cercar um pedaço da fazenda',
  fenceLay:
    'Selecione a cerca de madeira na Bolsa e toque em Colocar. Arraste o dedo pelo chão: a cerca sai em linha, do tamanho que você desenhar. Ela continua na mão para a próxima linha, até você tocar no ✓.',
  fenceJoin:
    'Comece ou termine num poste e as cercas se ligam, em linha reta, em canto ou no meio de outra. Nenhum pedaço da fazenda pode ficar fechado: deixe uma passagem ou ponha um portão.',
  fenceGate:
    'O portão de cerca vai na abertura que você deixar. Se ali já tem cerca, guarde aquele pedaço primeiro. Ele abre sozinho quando alguém chega perto e fecha depois que passa.',
  fenceStore: 'Para guardar, toque na cerca. Dá para levar só aquela ou a linha inteira de volta para a Bolsa.',
  fenceMost: (most: number): string => `Cabem até ${most} cercas e portões em cada fazenda.`,
  seasonTitle: 'Enfeites de época',
  season: (name: string, dates: string): string => `${name}: ${dates}.`,
  seasonKeep: 'Esses enfeites só ficam à venda nessas épocas, mas depois de comprados ficam com você o ano inteiro.',
  fairTitle: 'Decoração da semana',
  fair: (count: number): string =>
    `Toda semana a Tia Lurdinha vende na feira um enfeite que não existe na carpintaria. São ${count} no total, um por semana.`,
  fairHead: ['Enfeite', 'Nível', 'Preço'],
  gateTitle: 'Como enfeitar a porteira',
  gate: (pieces: string): string =>
    `${pieces} vão só na porteira da sua fazenda, um enfeite de cada lado. Selecione na Bolsa, toque em Colocar e confirme.`,
  gateChange: 'Para trocar, toque no enfeite e escolha Guardar.',
  gateTrail: 'Quem passa pela Trilha também vê os enfeites da sua porteira.',
  gateConfetti: (piece: string): string => `A ${piece} solta confete quando alguém passa.`,
  catalogue: 'Enfeites da carpintaria',
} as const

/** The rare gate decorations. */
export const RARES = {
  title: 'Enfeites raros',
  intro: (most: number): string =>
    `Estes ninguém vende. Eles também vão só na porteira, e dá para ter até ${most} de cada, um para cada lado. Ninho, só um.`,
  head: ['Enfeite', 'Como conseguir'],
  fish: (spots: readonly string[] | undefined, oneIn: string): string =>
    `Vem na linha junto com o peixe, ${spots ? `só no ${spots.join(' ou no ')}` : 'em qualquer água'}: mais ou menos um a cada ${oneIn} peixes pescados.`,
  craft: (level: number, cost: string, hour: string): string =>
    `A partir do nível ${level}, a Dona Cida faz por ${cost}. Peça na aba Enfeites da forja ou do mural dela: chega pelo correio às ${hour}.`,
  horseshoe: (carrots: string, stars: number): string =>
    `O Guilherme troca por ${carrots} de ${stars} estrelas, com quem já tem um cavalo dele.`,
  nest: (hour: number, oneIn: number): string =>
    `Um joão-de-barro pode aparecer às ${hour}h, depois de um dia de chuva na sua fazenda: uma chance em ${oneIn} a cada manhã dessas. Deixe o poste do meio da porteira livre, sem enfeite no lado direito.`,
  keep: 'Não dá para vender nem dar de presente.',
  fishing: 'Às vezes um enfeite raro vem na linha junto com o peixe. Veja quais em ',
  search: 'raro raros premio ganhar conseguir porteira',
} as const

export const FRIENDS = {
  addTitle: 'Fazer amigos',
  add: 'Toque na medalha do seu nível no topo da tela, abra Amigos e digite o nome do jogador. Assim que a pessoa aceitar, vocês aparecem na lista um do outro.',
  most: (most: number): string =>
    `Sua lista comporta até ${most} amigos. Para liberar uma vaga, toque no X ao lado de um amigo e confirme.`,
  neighbour:
    'Você também pode conhecer vizinhos caminhando pela Trilha e enviar pedido de amizade direto pela porteira deles.',
  names:
    'Quando muita gente se reúne no mesmo lugar, alguns nomes se escondem para não poluir a tela. Toque no personagem para ver quem é.',
  gifts: (perDay: number): string =>
    `Envie presentes pela lista de amigos: até ${perDay} itens por dia no total (enfeites não podem ser enviados). O presente fica aguardando no correio até a pessoa abrir.`,
  visitTitle: 'Visitar um amigo',
  visit:
    'Siga a Trilha até a porteira dele, toque nela ou na placa com o nome e escolha Visitar. A viagem é de graça, e ele não precisa estar jogando.',
  knock: `Na casa dele só dá para bater na porta. Se ele estiver jogando em outro lugar, vê um aviso na tela dizendo quem bateu. Se estiver fora do jogo, o aviso chega no aparelho dele. Quer receber os seus? ${TURN_ON_ALERTS}`,
  fish: 'Se a fazenda for de Beira do rio, você pode pescar lá. O peixe é seu.',
  help: (minutes: number): string =>
    `Durante o dia, toque em uma obra do Tio Cedinho para acelerar o trabalho em ${minutes} minutos (cada amigo pode ajudar uma vez por obra).`,
  theftLead: 'Se tiver coragem, dá até para roubar parte da colheita. Entenda as regras e como se proteger em ',
  luckTitle: 'Pozinho de boa sorte',
  luck: {
    how: 'Na fazenda de um amigo, toque em uma planta que ainda está crescendo e jogue o pozinho. É de graça e não gasta energia.',
    gives: (stars: number): string =>
      `A planta que recebe sai com pelo menos ${stars} ${stars === 1 ? 'estrela' : 'estrelas'} na colheita. Ela brilha até lá, mas não cresce mais rápido.`,
    limits: (friend: number, farm: number): string =>
      `Cada amigo joga até ${friend} por dia em cada fazenda, e cada fazenda recebe até ${farm} por dia. O disco do trevo, abaixo da energia, mostra quantos você já jogou ali hoje.`,
    once: 'Cada planta recebe uma vez só. Depois da colheita, a próxima que nascer no canteiro pode receber de novo.',
    name: (points: number): string => `O primeiro pozinho do seu dia vale +${points} de Gente Boa.`,
    note: 'Se alguém jogar pozinho nas suas plantas enquanto você estiver fora, o bilhete do Danilo conta quem ajudou.',
  },
  voiceTitle: 'Conversar por voz',
  voice: {
    on: 'Você já escuta quem está por perto. Para falar, toque no microfone acima da Bolsa. O som do jogo abaixa e o microfone continua ligado ao mudar de lugar. Ele começa desligado ao entrar no jogo e desliga se a conexão cair ou se o jogo ficar em segundo plano.',
    distance: (clear: number, silent: number): string =>
      `A voz fica nítida até ${clear} passos de distância, vai diminuindo aos poucos e some a partir de ${silent} passos. Só quem quer falar precisa ligar o microfone.`,
    mute: 'O nome de quem está falando fica verde. Não quer ouvir alguém? Toque no nome da pessoa para silenciá-la — ela não recebe nenhum aviso.',
    off: 'Se preferir desativar a voz por completo, toque na medalha do seu nível, abra Configurações e desligue a opção Voz. A escolha fica salva no seu aparelho.',
  },
  reputationTitle: 'Reputação',
  reputation: (max: number): string =>
    `Suas ações movem a barra de reputação no perfil, que vai de Malandro (-${max}) a Gente Boa (+${max}). Todo mundo começa no zero e só você vê a sua barra — toque nela para conferir os bônus ativos e como pontuar.`,
  good: (gift: number, luck: number, tree: number, help: number, order: number): string =>
    `Para subir (Gente Boa): envie presente a um amigo (+${gift}, uma vez por dia por amigo), jogue pozinho de boa sorte na planta de um amigo (+${luck}, uma vez por dia), plante uma árvore no Morro (+${tree}), ajude em uma obra (+${help}) ou entregue uma encomenda do mural (+${order}).`,
  bad: (theft: number, tree: number, stump: number): string =>
    `Para descer (Malandro): roube de um amigo (-${theft}), corte uma árvore no Morro (-${tree}) ou arranque um toco de lá (-${stump}), mesmo que outra pessoa tenha cortado a árvore. Roubos recuperados pelo dono e o que você corta ou arranca na sua própria fazenda não tiram pontos.`,
  drift: (slow: number, fast: number): string =>
    `Toda noite a reputação recua um pouco em direção ao zero: ${slow} pontos quando está perto do neutro e até ${fast} pontos perto dos extremos.`,
  goodPerks: (discount: string, bonus: string): string =>
    `Bônus de Gente Boa: desconto em sementes, ração, animais, varas, iscas e enfeites, além de pagamento maior nas encomendas. Com a barra cheia, são ${discount} de desconto e ${bonus} a mais.`,
  badPerks: (from: number, to: number, ratio: string): string =>
    `Bônus de Malandro: roubos mais rápidos e pagamento melhor na banca da Tia Lurdinha. Com a barra cheia, o roubo cai de ${from} para ${to} ${to === 1 ? 'segundo' : 'segundos'}, e a banca paga ${ratio} do valor.`,
  titles: (side: number, top: number): string =>
    `Entre -${side} e +${side} pontos, seu título é Neutro. A partir de ${top} pontos, você se torna Coração de Ouro (no lado positivo) ou Rei dos Ladrões (no negativo).`,
} as const

export const PLACES = {
  trailTitle: 'Trilha',
  trail: {
    where: 'A porteira da sua fazenda dá acesso à Trilha, o caminho que liga todas as fazendas à Vila do Sino.',
    gates:
      'Cada porteira tem uma placa com o nome da fazenda e do dono. Quando um amigo está online, a placa acende uma luz verde.',
    neighbours:
      'Na Trilha você cruza com quem estiver passando. Para adicionar um vizinho, toque na porteira ou na placa dele e escolha Adicionar — uma cartinha aparece na placa enquanto o pedido aguarda resposta.',
    biomes:
      'O caminho atravessa regiões diferentes; placas ao longo da Trilha indicam o nome de cada uma e o tempo que faz ali.',
    home: 'Perdeu sua porteira de vista? Toque no ícone de casinha na borda da tela para a câmera mostrar onde ela está.',
  },
  stallTitle: 'Banca na porteira',
  stall: {
    where:
      'Toda fazenda tem uma banca na Trilha, ao lado da porteira. A placa exibe ABERTO sempre que houver itens à venda.',
    sell: (slots: number): string =>
      `Para anunciar, toque na sua banca e escolha itens da Bolsa. Cabem até ${slots} tipos de item ao mesmo tempo.`,
    price: (min: number, max: number): string =>
      `Você define o preço, entre ${min} e ${max} vezes o que o Danilo paga (as estrelas do item contam na base).`,
    away: 'A banca continua vendendo mesmo com você offline. À noite, um lampião aceso indica que há mercadoria disponível.',
    collect: 'Quando alguém compra, uma moeda aparece sobre a banca. Toque nela para coletar os réis.',
    back: 'Mudou de ideia? Toque na banca, selecione o item e escolha Retirar para devolvê-lo à Bolsa.',
    buy: (day: number, stall: number): string =>
      `Para comprar, basta tocar na banca de qualquer vizinho — não precisa ser amigo. O limite é de ${day} itens por dia, sendo no máximo ${stall} da mesma banca.`,
  },
  hillTitle: 'Morro de todos',
  hill: {
    where: 'Fica depois da feira, na Vila do Sino. É uma floresta compartilhada por todos os jogadores.',
    rain: 'Quanto mais árvores estiverem de pé, mais chove na região. Desmatar tudo deixa o clima mais seco para todo mundo.',
    plant:
      'Qualquer jogador pode cortar e plantar no Morro. Para plantar, escolha a semente de aroeira, jequitibá ou pinheiro na Bolsa e toque em um dos espaços marcados no chão. Tocos e sementes levam ali o mesmo tempo que na maioria das fazendas; só o toco da Mata é mais rápido.',
    farm: (cap: number): string =>
      `As árvores das fazendas também entram nessa conta da chuva: cada fazenda pode somar ou reduzir até ${cap} árvores no saldo da região.`,
    full: (trees: number): string => `A mata atinge o máximo de chuva quando a soma chega a ${trees} árvores.`,
    sign: (rows: number): string =>
      `A placa na entrada mostra o ranking: os ${rows} jogadores que mais plantaram e os que mais cortaram árvores ali no Morro. O que você faz na sua fazenda não conta. Arrancar tocos e roçar mato não entram no ranking.`,
    reputation: (tree: number, stump: number, planted: number): string =>
      `As árvores dali mexem na sua reputação: cortar (-${tree}), arrancar um toco (-${stump}) e plantar (+${planted}). Se você deixar o toco no chão, a árvore volta sozinha.`,
  },
  riverTitle: 'Rio da estrada',
  river: {
    open: (level: number): string =>
      `A partir do nível ${level}, peça ao Tio Cedinho para consertar a ponte da sua fazenda. Cada jogador conserta a sua.`,
    fish: 'Do outro lado, todos pescam no mesmo rio, a qualquer hora. Ali vivem todas as espécies, mas cada uma tem seu horário e clima.',
    show: 'Quando alguém pega um peixe, ele aparece em cima da cabeça da pessoa para todos verem.',
  },
} as const
