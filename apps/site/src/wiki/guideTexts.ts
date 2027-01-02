/**
 * The guide's own subjects in pt-BR: the first day, the kinds of farm, the weather, buildings and machines, friends and
 * the places of the world. Like texts.ts, no game number is ever typed here: a sentence that needs one takes the value.
 */
import {
  MONJOLO,
  SATIETY,
  HOUR_MS,
  NURSERY_BATCH_MS,
  FRUIT_TREE_SPACING,
  FRUIT_OFF_MULTIPLIER,
  SEASON_STAR_CAP,
} from '@ff2/shared'
import type { Biome, CookingSpot, MachineId, RepairId, WeatherInstrument } from '@ff2/shared'
import { listed, number } from './format'
import type { RoutineTime } from './model/routine'
import { pricesByStars } from './model/stars'
import { villageFacts } from './model/village'
import { CROP_STAT, SALE } from './texts'

export const GUIDE_SECTION = {
  comeco: { title: 'Como começar', icon: 'broto' },
  frutiferas: { title: 'Árvores frutíferas', icon: 'fruta-laranja' },
  fazendas: { title: 'Tipos de fazenda', icon: 'mapa' },
  clima: { title: 'Clima', icon: 'sol-nuvem' },
  cozinha: { title: 'Cozinha e forno', icon: 'moqueca' },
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
    tap: 'Toque em qualquer objeto para ver o que pode fazer com ele, ou toque no chão e escolha Andar.',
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
      'O Danilo paga o que está no caixote e entrega as cartas dos moradores. Os animais comem, chegam as sementes do dia, a reputação recua um pouco para o zero e os limites diários (presentes, roubos, pozinho, bancas e acupuntura) zeram.',
    morning:
      'As lojas da vila abrem, o mural traz pedidos novos, as pedras da mina reaparecem, as encomendas da Ana e da Dona Cida chegam pelo correio e a ',
    evening:
      'As lojas da vila fecham e o Tio Cedinho para de trabalhar até a manhã seguinte. Os murais continuam funcionando.',
  } satisfies Record<RoutineTime, string>,
  routineSpout: { label: 'bica', after: ' rega a horta.' },
  back: 'Ao fechar o jogo, seu fazendeiro permanece no mapa por alguns segundos. Quando voltar, você continua de onde parou.',
  alertsTitle: 'Notificações no celular',
  alerts: {
    /** Said only here: whatever sends a notification links to this block. */
    enable:
      'Para ativar, abra Configurações (na medalha do seu nível) e ligue as Notificações. No iPhone, adicione antes o jogo à Tela de Início.',
    whatLead: 'Com o jogo fechado, você recebe aviso de:',
    what: {
      harvest: 'Colheita, fruta, ovo ou leite pronto para pegar.',
      dish: 'Pratos prontos no fogão ou no forno: um aviso só, quando a fila termina.',
      thief: 'Ladrão na sua fazenda, se você tiver o cachorro de guarda.',
      mail: 'Carta, presente ou encomenda no correio.',
      friend: 'Amigo que ajudou em uma obra, jogou pozinho nas suas plantas ou bateu na sua porta.',
      build: 'Obra terminada pelo Tio Cedinho.',
    },
    harvestPace: (first: string, between: string, unanswered: number): string =>
      `Para não incomodar, os avisos de colheita pronta só começam ${first} depois que você sai, respeitam intervalo mínimo de ${between} e pausam após ${unanswered} avisos sem você abrir o jogo.`,
    search: 'notificação notificações alerta alertas aviso avisos avisar ligar ligo ativar celular iphone',
  },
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
    rio: 'Ótima para quem gosta de pescar: o riacho passa no quintal e a terra segura bem a umidade.',
    mata: 'Cercada de árvores e com tardes mais frescas que as do Campo. A lagoa é poluída, então não dá para pescar no quintal.',
    serra:
      'A mais fria de todas: excelente para hortaliças de clima ameno, mas com geadas mais frequentes e sem pesca no quintal.',
    campo:
      'A mais quente, ideal para culturas de calor. Em compensação, a terra seca mais rápido e não há pesca no quintal.',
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
  temperature: (slowest: string): string =>
    `Cada cultura tem sua faixa de temperatura (mostrada no cartão dela), e o que conta é a temperatura de agora na sua fazenda, a mesma do termômetro. Fora da faixa, a planta cresce mais devagar, mas nunca abaixo de ${slowest} da velocidade normal. O que já cresceu ela não perde: quando o tempo melhora, ela volta ao ritmo.`,
  hatesRain: (crops: string): string =>
    `Algumas culturas não gostam de chuva e crescem mais devagar enquanto ela cai: ${crops}.`,
  frost: (slowest: string): string =>
    `Na geada, faz frio demais para qualquer cultura: todas crescem a ${slowest} da velocidade até o tempo esquentar.`,
  shelter: 'Dentro da estufa, a horta fica protegida de geada, frio e calor: tudo cresce em velocidade máxima.',
  moreTitle: 'O que mais muda',
  storm:
    'Tempestades derrubam gravetos e, às vezes, um jequitibá (árvore grande) — ótimo para juntar lenha no dia seguinte.',
  fish: 'Em dias de chuva, os peixes mordem mais rápido.',
  moon: 'As fases da lua acompanham o céu de verdade: a lua cheia ilumina a noite, enquanto a lua nova deixa tudo mais escuro. Nuvens e chuva escondem o luar.',
  forest: 'Quanto mais árvores de pé houver no Morro de todos, mais chove na região. Saiba mais em ',
  readTitle: 'Como saber o tempo',
  clock: 'Toque no relógio no topo da tela para conferir o tempo atual.',
  uncle:
    'Pergunte “Como vai o tempo?” ao Tio Cedinho para saber a previsão de amanhã na sua fazenda (ele não fica na vila enquanto faz uma obra para você).',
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
  how: 'Escolha a construção na aba Obras do Tio Cedinho. A câmera vai até a sua fazenda: arraste a obra até o lugar que você quer e confirme, sem sair da vila. Os réis e os materiais só saem quando você confirma.',
  help: (minutes: number): string =>
    `Amigos que visitarem sua fazenda podem ajudar: ao tocar na obra, o tempo cai ${minutes} minutos (cada amigo ajuda uma vez por obra).`,
  alerts:
    'Fora do jogo, você recebe aviso no celular quando um amigo ajuda ou quando a obra fica pronta. Veja como ativar em ',
  head: ['Obra', 'Nível', 'Preço', 'Materiais', 'Trabalho'],
  free: 'Só os materiais',
  machinesTitle: 'Máquinas',
  machinesHow: {
    bench: 'Primeiro, encomende a bancada com o Tio Cedinho, na aba Obras. Sem ela não dá para montar máquina nenhuma.',
    recipe:
      'Compre a receita com a Dona Cida, na forja, durante o horário comercial. Você paga uma vez só e pode montar quantas quiser.',
    craft:
      'Na bancada da fazenda, escolha a máquina que quer montar. Ela monta uma por vez e continua trabalhando à noite.',
    place:
      'Retire a máquina pronta na bancada. Depois, abra a Bolsa, toque em Colocar e posicione na fazenda ou dentro das construções.',
  },
  machinesHead: ['Máquina', 'Nível', 'Receita', 'Materiais', 'Tempo'],
  use: {
    moedor: (milho: number, capim: number): string =>
      `O Moedor faz ração na hora: cada milho rende ${milho} porções e cada capim rende ${capim}.`,
    maioneseira: (hours: string, factor: string): string =>
      `A Maioneseira transforma um ovo em maionese em ${hours}. A maionese fica com as estrelas do ovo e vale ${factor} o preço dele.`,
    prensa: (hours: string, factor: string): string =>
      `A Prensa transforma um balde de leite em um queijo em ${hours}. O queijo mantém as estrelas do leite e vale ${factor} o preço dele.`,
  } satisfies Record<MachineId, unknown>,
} as const

/** The mill's flour has no table of its own: its prices are said in the mill's line. */
const [flourPrice, ...flourWithStars] = pricesByStars(MONJOLO.price).map((price) => number(price))

/** What each finished repair does for the player; the ones the game does not take orders for have no line. */
export const REPAIR_USE: Partial<Record<RepairId, string>> = {
  casa: 'Amplia a casa e abre a cozinha com fogão a lenha (peça na aba Casa da carpintaria). Durante a obra você usa a casa normalmente, só não pode movê-la.',
  forno: 'Assa pratos no quintal para vender ou recuperar energia.',
  viveiro: `Transforma uma fruta em uma muda da mesma árvore em ${NURSERY_BATCH_MS / HOUR_MS} horas, sem gastar réis (uma por vez).`,
  monjolo: `Moenda de milho: transforma ${MONJOLO.units} milhos da mesma qualidade em fubá em ${MONJOLO.hours} horas. Mantém as estrelas do milho e rende ${flourPrice} réis sem estrelas (ou ${listed(flourWithStars)} com uma, duas e três estrelas).`,
  casinha: 'Traz o cachorro de guarda, que late para avisar quando alguém tenta roubar sua fazenda.',
  estacao:
    'Mostra a chance de chuva e, com melhorias, informa também quanto choveu e quanto tempo a rega vai durar. Onde quer que você esteja, o painel do tempo mostra a leitura da sua fazenda. Você escolhe onde colocá-la na fazenda e pode movê-la depois de pronta.',
  ponte: 'Libera o acesso ao Rio da estrada, onde todos os jogadores podem pescar juntos.',
  estufa: 'Cria canteiros protegidos do frio, do calor e da chuva. Cada melhoria amplia a área interna.',
  bica: 'Rega automaticamente a própria horta. Toque na bica da horta desejada para pedir o conserto ou uma melhoria — cada etapa alcança mais fileiras.',
}
/** January first. */
export const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const

export const REPAIR_USE_TEXT = {
  title: 'Para que serve cada conserto',
  /** Before the link to the subject of the recipes. */
  recipes: ' Veja as receitas em ',
  /** Before the link to the fruit trees subject on the Viveiro bullet. */
  orchard: ' Veja todas as frutas e safras em ',
  greenhouse: (first: number, later: string): string =>
    `Começa com ${first} canteiros e, com as melhorias, passa a ${later}.`,
  spout: (hour: number): string => `Liga todo dia às ${hour}h.`,
} as const

export const ORCHARD_GUIDE = {
  intro: `Compre a muda na feira da vila, das ${villageFacts.openHour}h às ${villageFacts.closeHour}h, e plante na grama: árvore frutífera não ocupa canteiro nem precisa de rega.`,
  rulesTitle: 'Como plantar e colher',
  tips: [
    `Plante a muda na grama livre, deixando pelo menos ${FRUIT_TREE_SPACING} espaços de distância de outra árvore frutífera.`,
    `A primeira colheita sempre nasce no prazo normal. Depois dela, fora da safra, a árvore demora ${FRUIT_OFF_MULTIPLIER} vezes mais para dar frutos e eles chegam no máximo a ${SEASON_STAR_CAP} estrelas.`,
    'O prazo da próxima colheita só começa a contar quando você colhe. Fruta madura parada no pé não acumula.',
    'Para mudar a árvore de lugar, colha os frutos maduros primeiro e corte com o machado: a muda volta para a Bolsa (árvores adultas também rendem lenha), mas ela recomeça do zero ao ser replantada.',
  ],
  nurseryLink: 'Para produzir novas mudas de graça a partir de uma fruta, conserte o ',
  nurseryName: 'Viveiro',
  tableTitle: 'Frutas, safras e preços',
  head: [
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
  search: 'viveiro muda fruta frutífera pomar safra',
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
    'Use colheitas, peixes e produtos dos animais para preparar pratos. Eles vendem por mais que os ingredientes separados, dão XP e recuperam energia.',
  placesTitle: 'Onde cozinhar',
  stove: (level: number): string =>
    `O fogão a lenha fica na cozinha, liberada com a reforma da casa a partir do nível ${level}.`,
  oven: (level: number): string => `O forno a lenha fica no quintal e pode ser consertado a partir do nível ${level}.`,
  order: 'As duas obras são pedidas ao Tio Cedinho. Veja preços e materiais em ',
  howTitle: 'Como cozinhar',
  how: [
    'Toque no fogão ou no forno, escolha a receita e confirme. Cozinhar não gasta energia — a tabela abaixo lista os ingredientes e a lenha necessários (pratos crus não usam lenha).',
    'O fogão e o forno preparam um prato por vez, continuam funcionando com o jogo fechado e guardam o prato pronto até você retirar.',
    'Para retirar, toque no balão em cima do fogão ou do forno: ele entrega de uma vez tudo o que está pronto e cabe na Bolsa.',
    'Você ganha XP ao retirar o prato pronto. O valor na tabela vale para o nível em que a receita abre e cresce conforme o seu nível.',
    'Milho-pipoca não serve no lugar do milho.',
  ],
  /** Before the link to how to turn them on. */
  alerts: 'Fora do jogo, o celular avisa quando o último prato da fila fica pronto. Veja como ativar em ',
  /** Before the link to the fish and how rare each one is. */
  fish: 'Receitas que pedem “peixe comum” aceitam qualquer espécie comum — o jogo usa o mais barato primeiro e nunca gasta peixes incomuns ou raros. Veja as raridades em ',
  queueTitle: 'Fila de pratos',
  queue: (places: number): readonly string[] => [
    `No começo, cabe ${places} prato no fogão e ${places} no forno. Com a fila, você deixa vários de uma vez: quando um fica pronto, o próximo começa sozinho, mesmo com o jogo fechado.`,
    'Cada prato gasta os ingredientes e a lenha ao entrar na fila, e o prato pronto ocupa o lugar até você retirar.',
    'Para aumentar, abra a aba Fila no próprio fogão ou forno e toque em Aumentar. Os lugares novos abrem na hora, e cada melhoria é paga uma única vez.',
  ],
  queueHead: ['Onde', 'Nível', 'Pratos na fila', 'Preço'],
  queueSpot: { stove: 'Fogão', oven: 'Forno' } satisfies Record<CookingSpot, string>,
  queueSearch: 'aumentar ampliar fila maior vários pratos',
  starsTitle: 'Pratos com estrelas',
  stars: [
    'Ingredientes com estrelas aumentam o preço de venda do prato, mas não mudam a energia recuperada.',
    'A qualidade do prato acompanha o ingrediente com menos estrelas (o jogo sempre usa os ingredientes de menor qualidade primeiro).',
  ],
  eatTitle: 'Como comer',
  eat: [
    'Você pode comer em qualquer mapa (inclusive na mina e na fazenda de amigos): abra a Bolsa e toque em Comer. Se a energia já estiver cheia, o prato não é gasto.',
    `Cada prato enche um pouco a sua Saciedade, que vai de zero a ${SATIETY.full}%. Dá para comer vários seguidos, desde que o próximo ainda caiba. Os pratos que dão mais energia enchem mais, mas rendem mais para o tanto que enchem.`,
    `A Saciedade vai baixando sozinha, mesmo com o jogo fechado: de ${SATIETY.full}% até zerar, leva ${SATIETY.emptiesInMs / HOUR_MS} horas. Toque no ícone de prato abaixo da energia para ver quanto falta.`,
  ],
  stoveRecipes: 'Receitas do fogão',
  ovenRecipes: 'Receitas do forno',
  head: ['Receita', 'Nível', 'Ingredientes', 'Preparo', 'Energia', 'Saciedade', 'XP', SALE.label],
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
  beside:
    'As peças andam de pouquinho em pouquinho, então dá para encostar um vaso no outro, na cerca da horta ou na frente da casa.',
  path: 'O jogo não permite bloquear caminhos nem ocupar a frente da porteira, da porta de casa, do portão da horta ou do correio.',
  sell: (share: string): string =>
    `Enjoou de um enfeite? Guarde na Bolsa e coloque no caixote: o Danilo paga ${share} do preço da loja. Na sua banca ele não pode ser vendido.`,
  indoors:
    'Dentro de casa, do galinheiro e do celeiro você pode colocar máquinas e enfeites marcados como “dentro de casa”.',
  indoorsTag: 'dentro de casa',
  touch: (pieces: string): string => `Alguns enfeites têm interação ao toque: ${pieces}.`,
  fenceTitle: 'Como cercar um pedaço da fazenda',
  fenceLay:
    'Selecione a cerca na Bolsa, toque em Colocar e arraste o dedo pelo chão para puxar uma linha do tamanho desejado. Você pode traçar várias linhas seguidas e tocar no ✓ quando terminar.',
  fenceJoin:
    'Para conectar cercas, comece ou termine em um poste existente. Não é possível cercar uma área totalmente fechada: deixe uma passagem livre ou coloque um portão.',
  fenceGate:
    'Coloque o portão de cerca em uma abertura livre (se já houver cerca ali, guarde esse trecho antes). Ele abre e fecha automaticamente quando alguém passa.',
  fenceStore: 'Para recolher, toque na cerca e escolha guardar só aquele pedaço ou a linha inteira.',
  fenceMost: (most: number): string => `Cabem até ${most} cercas e portões em cada fazenda.`,
  seasonTitle: 'Enfeites de época',
  season: (name: string, dates: string): string => `${name}: ${dates}.`,
  seasonKeep: 'Esses enfeites só ficam à venda nessas épocas, mas depois de comprados ficam com você o ano inteiro.',
  fairTitle: 'Decoração da semana',
  fair: (count: number): string =>
    `Toda semana a Tia Lurdinha vende na feira um enfeite exclusivo que não existe na carpintaria. São ${count} peças em rodízio.`,
  fairHead: ['Enfeite', 'Nível', 'Preço'],
  gateTitle: 'Como enfeitar a porteira',
  gate: (pieces: string): string =>
    `Estes enfeites vão apenas na porteira da fazenda (um de cada lado): ${pieces}. Para usar, selecione na Bolsa, toque em Colocar e confirme.`,
  gateChange: 'Para trocar ou tirar, toque no enfeite e escolha Guardar.',
  gateTrail: 'Quem passa pela Trilha também vê os enfeites da sua porteira.',
  gateConfetti: (piece: string): string => `A ${piece} solta confete quando alguém passa.`,
  catalogue: 'Enfeites da carpintaria',
} as const

/** The rare gate decorations. */
export const RARES = {
  title: 'Enfeites raros',
  intro: (most: number): string =>
    `Enfeites exclusivos da porteira que não são vendidos nas lojas. Em geral, você pode ter até ${most} de cada (um por lado).`,
  head: ['Enfeite', 'Como conseguir'],
  fish: (spots: readonly string[] | undefined, oneIn: string): string =>
    `Pode vir na linha ao pescar (${spots ? `só no ${spots.join(' ou no ')}` : 'em qualquer local'}): cerca de um a cada ${oneIn} peixes.`,
  craft: (level: number, cost: string, hour: string): string =>
    `A partir do nível ${level}, encomende com a Dona Cida por ${cost} (aba Enfeites da forja ou no mural). Chega pelo correio às ${hour}.`,
  horseshoe: (carrots: string, stars: number): string =>
    `O Guilherme troca por ${carrots} de ${stars} estrelas (é preciso já ter um cavalo comprado com ele).`,
  nest: (hour: number, oneIn: number, most: number): string => {
    const limit = most === 1 ? 'Limite de um por fazenda.' : `Limite de ${most} por fazenda.`
    return `Pode aparecer às ${hour}h depois de um dia de chuva na sua fazenda (uma chance em ${oneIn}), se o lado direito da porteira estiver livre. ${limit}`
  },
  keep: (price: string, lantern: string, lanternPrice: string): string =>
    `Se não quiser mais um enfeite raro, o Danilo compra pelo caixote por ${price}. O ${lantern} vale mais: ${lanternPrice}. Só não dá para dar de presente nem vender na sua banca.`,
  fishing: 'Ao pescar, você também pode conseguir enfeites raros para a porteira. Veja quais em ',
  search: 'raro raros premio ganhar conseguir porteira',
} as const

/** Ana's weekly fishing championship (#930). */
export const CHAMPIONSHIP_GUIDE = {
  title: 'Campeonato de pesca da Ana',
  start:
    'O campeonato só começa depois que alguém do servidor conserta a ponte: o primeiro sai na segunda-feira seguinte.',
  week: 'Toda segunda-feira, à meia-noite, a Ana sorteia o peixe da semana e manda uma carta para todo mundo contando qual é.',
  count:
    'Você não precisa se inscrever. É só pescar o peixe da semana, onde quiser: o maior que você pegar já está valendo, e o peixe continua sendo seu.',
  after:
    'Só contam os peixes que você pescar depois que a semana começou. Os recordes que você já tinha no álbum não valem.',
  see: (rows: string): string =>
    `Para ver quem está ganhando, vá até a Ana, na vila, toque nela e escolha o troféu. Lá você vê o peixe da semana, quanto tempo falta, os ${rows} primeiros colocados e o maior peixe que você pegou.`,
  lead: 'Quando você fica em primeiro, o jogo avisa na hora. Se alguém passar na sua frente enquanto você estiver jogando, ele avisa também.',
  prize:
    'Quem pega o maior peixe ganha um troféu de pesca, que chega na carta da segunda-feira seguinte. Se der empate, cada um ganha o seu.',
  nobody: 'Se ninguém pegar o peixe da semana, ninguém leva o troféu, e na segunda-feira a Ana sorteia de novo.',
  trophy: (price: string): string =>
    `Toda vez que você ganha, vem mais um troféu, e dá para deixar todos eles juntos no chão do sítio. Se não quiser guardar, o Danilo compra pelo caixote por ${price}. Só não dá para dar de presente nem vender na sua banca.`,
  trophyTitle: 'Troféu de pesca',
  trophyLink:
    'Quem ganha o campeonato da semana leva este troféu para enfeitar o chão do sítio. Veja como participar em ',
  search: 'campeonato concurso torneio competicao premio trofeu ana ganhar',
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
    `Envie presentes pela lista de amigos: até ${perDay} itens por dia no total (enfeites, mudas de frutíferas, o apito, a vara de bambu e a vara e a isca em uso não podem ser enviados). O presente fica aguardando no correio até a pessoa abrir.`,
  visitTitle: 'Visitar um amigo',
  visit:
    'Siga pela Trilha até a porteira do amigo, toque nela (ou na placa com o nome) e escolha Visitar. A visita é gratuita e funciona mesmo quando ele está offline.',
  knock:
    'Você pode bater na porta da casa de um amigo para chamar a atenção dele — o aviso aparece na tela ou como notificação no celular se ele estiver fora do jogo. Veja como ativar em ',
  fish: 'Se a fazenda dele for de Beira do rio, você pode pescar lá — e o peixe fica com você.',
  help: (minutes: number): string =>
    `Durante o dia, toque em uma obra do Tio Cedinho para acelerar o trabalho em ${minutes} minutos (cada amigo pode ajudar uma vez por obra).`,
  theftLead: 'Se tiver coragem, dá até para roubar parte da colheita. Entenda as regras e como se proteger em ',
  luckTitle: 'Pozinho de boa sorte',
  luck: {
    how: 'Na fazenda de um amigo, toque em uma planta que ainda está crescendo e jogue o pozinho. É de graça e não gasta energia.',
    gives: (stars: number): string =>
      `A planta escolhida sai com pelo menos ${stars} ${stars === 1 ? 'estrela' : 'estrelas'} na colheita (ela fica brilhando, mas não cresce mais rápido).`,
    limits: (friend: number, farm: number): string =>
      `Você pode jogar até ${friend} por dia em cada amigo, e cada fazenda recebe até ${farm} por dia no total. O ícone de trevo abaixo da energia mostra quantos você já jogou ali hoje.`,
    once: 'Cada planta só pode receber pozinho uma vez.',
    name: (points: number): string => `O primeiro pozinho que você joga no dia dá +${points} de reputação (Gente Boa).`,
    note: `Se alguém jogar pozinho nas suas plantas com você na fazenda, um aviso aparece na hora. Se você estiver em outro lugar ou dentro de uma construção, o bilhete do Danilo conta quem ajudou quando você voltar para a fazenda. Fora do jogo, o celular também avisa. Veja como ativar em `,
  },
  voiceTitle: 'Conversar por voz',
  voice: {
    on: 'Você já escuta quem está por perto. Para falar, toque no microfone acima da Bolsa. O som do jogo abaixa e o microfone continua ligado ao mudar de lugar. Ele começa desligado ao entrar no jogo e desliga se a conexão cair ou se o jogo ficar em segundo plano.',
    distance: (clear: number, silent: number): string =>
      `A voz fica nítida até ${clear} passos de distância, vai diminuindo aos poucos e some a partir de ${silent} passos. Só quem quer falar precisa ligar o microfone.`,
    mute: 'O nome de quem está falando fica verde. Não quer ouvir alguém? Toque no nome da pessoa para silenciá-la — ela não recebe nenhum aviso.',
    off: 'Se preferir desativar a voz por completo, toque na medalha do seu nível, abra Configurações e desligue a opção Voz. A escolha fica salva no seu aparelho.',
  },
  reactionsTitle: 'Reações',
  reactions: {
    how: 'Toque no seu personagem e escolha um sticker. Ele aparece em cima da sua cabeça e todo mundo por perto vê.',
    which: (names: readonly string[]): string =>
      `São ${names.length} reações: ${names.slice(0, -1).join(', ')} e ${names.at(-1)}.`,
    free: 'É de graça, não gasta energia e funciona em qualquer mapa, até andando ou trabalhando.',
    bubble: 'Em cima de um canteiro ou no cavalo, toque no personagem e depois em Reagir.',
  },
  reputationTitle: 'Reputação',
  reputation: (max: number): string =>
    `Suas ações movem a barra de reputação no perfil, que vai de Malandro (-${max}) a Gente Boa (+${max}). Todo mundo começa no zero e só você vê a sua barra — toque nela para conferir os bônus ativos e como pontuar.`,
  good: (gift: number, luck: number, tree: number, help: number, order: number): string =>
    `Para subir (Gente Boa): envie presente a um amigo (+${gift}, uma vez por dia por amigo), jogue pozinho de boa sorte em uma planta (+${luck}, uma vez por dia), plante uma árvore no Morro (+${tree}), ajude em uma obra (+${help}) ou entregue uma encomenda do mural (+${order}).`,
  bad: (theft: number, tree: number, stump: number): string =>
    `Para descer (Malandro): roube de um amigo (-${theft}), corte uma árvore no Morro (-${tree}) ou arranque um toco no Morro (-${stump}). Roubos recuperados pelo dono e árvores da sua própria fazenda não tiram pontos.`,
  drift: (slow: number, fast: number): string =>
    `Toda noite a reputação recua um pouco em direção ao zero: ${slow} pontos quando está perto do neutro e até ${fast} pontos perto dos extremos.`,
  goodPerks: (discount: string, bonus: string): string =>
    `Bônus de Gente Boa: desconto em sementes, mudas de frutíferas, ração, animais, cavalos, apito, varas, iscas e enfeites, além de pagamento maior nas encomendas. Com a barra cheia, são ${discount} de desconto e ${bonus} a mais.`,
  badPerks: (from: number, to: number, ratio: string): string =>
    `Bônus de Malandro: roubos mais rápidos e pagamento melhor ao vender para a Tia Lurdinha e para a Ana. Com a barra cheia, o roubo cai de ${from} para ${to} ${to === 1 ? 'segundo' : 'segundos'}, e as duas pagam ${ratio} do valor.`,
  titles: (side: number, top: number): string =>
    `Com menos de ${side} pontos para qualquer lado, seu título é Neutro. A partir de ${side} você vira Gente Boa ou Malandro, e a partir de ${top}, Coração de Ouro ou Rei dos Ladrões.`,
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
      'Qualquer jogador pode cortar e plantar no Morro: escolha uma semente de árvore (aroeira, jequitibá ou pinheiro) na Bolsa e toque em um espaço livre marcado no chão.',
    farm: (cap: number): string =>
      `As árvores das fazendas também entram nessa conta da chuva: cada fazenda pode somar ou reduzir até ${cap} árvores no saldo da região.`,
    full: (trees: number): string => `A mata atinge o máximo de chuva quando a soma chega a ${trees} árvores.`,
    sign: (rows: number): string =>
      `A placa na entrada mostra o ranking dos ${rows} jogadores que mais plantaram e mais cortaram árvores no Morro (árvores da sua fazenda, tocos e mato não entram na conta).`,
    reputation: (tree: number, stump: number, planted: number): string =>
      `Cuidar do Morro também afeta sua reputação: plantar soma +${planted}, cortar tira -${tree} e arrancar um toco tira -${stump} (deixe o toco no chão para a árvore crescer de novo). Entenda os bônus em `,
  },
  riverTitle: 'Rio da estrada',
  river: {
    open: (level: number): string =>
      `A partir do nível ${level}, peça ao Tio Cedinho para consertar a ponte da sua fazenda (cada jogador conserta a própria).`,
    fish: 'Do outro lado da ponte, todos pescam no mesmo rio a qualquer hora — ali vivem todas as espécies, cada uma com seu horário e clima.',
    show: 'Sempre que alguém fisga um peixe, ele aparece acima da cabeça do personagem para todos verem.',
  },
} as const
