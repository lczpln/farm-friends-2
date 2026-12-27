import { villageFacts } from './model/village'
/**
 * The guide's own subjects in pt-BR: the first day, the kinds of farm, the weather, buildings and machines, friends and
 * the places of the world. Like texts.ts, no game number is ever typed here: a sentence that needs one takes the value.
 */
import {
  BUILD_ID,
  MONJOLO,
  MEAL_WAIT_HOURS,
  HOUR_MS,
  NURSERY_BATCH_MS,
  ORCHARD,
  FRUIT_TREE_SPACING,
  FRUIT_OFF_MULTIPLIER,
  SEASON_STAR_CAP,
} from '@ff2/shared'
import type { Biome, BuildId, MachineId, RepairId, WeatherInstrument } from '@ff2/shared'
import type { RoutineTime } from './model/routine'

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
      `Você começa com ${reis}, ${seeds}. A horta já vem arada: toque em um canteiro, escolha Plantar e depois a semente.`,
    water: 'Pegue o regador e molhe o que plantou. Com sede, a planta não cresce.',
    wait: (crop: string, time: string): string =>
      `Agora é esperar. ${crop} é a cultura mais rápida e leva ${time}. Ela cresce mesmo com o jogo fechado.`,
    harvest: 'Quando estiver madura, dê dois toques nela para colher.',
    sell: 'Ponha a colheita no caixote, perto da casa. O Danilo passa à meia-noite e paga por tudo.',
    again: 'Compre mais sementes no caixote da Tia Lurdinha, ao lado da porteira, e plante de novo.',
  },
  meanwhileTitle: 'Enquanto a horta cresce',
  meanwhile: {
    wood: 'Corte árvores, quebre pedras e roce o mato. Você vai precisar de lenha e pedra para as obras.',
    village:
      'Passe pela porteira, siga a Trilha e conheça a Vila do Sino. É lá que ficam as lojas e o mural de encomendas.',
    fish: 'Se a sua fazenda for de Beira do rio, pesque no seu quintal desde o primeiro dia.',
    friends: 'Peça amizade para quem você conhece. Vocês podem se visitar e trocar presentes.',
  },
  controlsTitle: 'Como jogar no celular',
  controls: {
    tap: 'Toque em qualquer coisa para ver o que dá para fazer com ela. Toque no chão e escolha Andar para ir até lá.',
    paint:
      'Com uma ferramenta ou semente na mão, toque nos canteiros ou arraste o dedo para marcar vários. Seu fazendeiro faz um por um.',
    queue: (most: string): string =>
      `Não espere seu fazendeiro terminar. Enquanto ele trabalha, toque em outra coisa e escolha o que fazer: ela entra na fila. Cabem até ${most} coisas, além da que ele está fazendo.`,
    queueOrder:
      'O número mostra a ordem da fila. Para tirar uma coisa, toque nela ou no número e escolha o X. Se você mandar andar, a fila acaba.',
    away: 'Terminou? Toque no botão verde da ferramenta para guardá-la.',
    pan: 'Arraste o dedo para olhar em volta. Com uma ferramenta na mão, use dois dedos.',
    pin: 'Se você se perder, toque no seu retrato na beirada da tela e a câmera volta para o fazendeiro.',
  },
  desktopTitle: 'No computador',
  desktop: {
    walk: 'Ande com as teclas WASD ou com as setas.',
    act: 'Aperte E ou a barra de espaço para mexer no que estiver mais perto.',
    mouse: 'O mouse funciona como o dedo no celular.',
  },
  routineTitle: 'O que acontece em cada hora',
  routineHead: ['Hora', 'O que muda'],
  routineNote: 'O jogo segue o horário de Brasília.',
  routine: {
    midnight:
      'O Danilo paga o caixote e traz as cartas, os presentes e as encomendas da noite. Os bichos comem. Chegam as sementes do dia, e os limites de presentes e roubos recomeçam.',
    morning:
      'A vila abre. O mural traz pedidos novos, as pedras da mina voltam, as barras da forja ficam prontas e a bica rega a horta.',
    evening:
      'As lojas da vila fecham e o Tio Cedinho para de trabalhar até o dia seguinte. Os murais continuam funcionando.',
  } satisfies Record<RoutineTime, string>,
  back: 'Quando você fecha o jogo, seu fazendeiro ainda fica no lugar por alguns segundos. Ao voltar, você continua de onde parou.',
} as const

export const FARMS = {
  intro:
    'Ao criar a fazenda, o jogo sorteia um destes quatro tipos. O tipo vale para sempre, e cada um tem o seu jeito.',
  head: ['Fazenda', 'Pesca', 'Terra molhada', 'Para catar', 'Temperatura'],
  spot: (name: string, level: number): string => `${name}, nível ${level}`,
  noSpot: 'Sem pesca no quintal',
  soil: ['Dura mais', 'Dura bem', 'Normal', 'Seca mais rápido'],
  climate: (min: number, max: number): string => `${min} a ${max} °C`,
  aboutTitle: 'Como é cada tipo',
  about: {
    rio: 'O melhor começo para quem gosta de pescar: o riacho passa no quintal e a terra segura bem a água.',
    mata: 'A lagoa da Mata é poluída e não dá para pescar nela. Suas tardes são mais frescas que as do Campo.',
    serra:
      'A mais fria de todas. É ótima para hortaliças de clima fresco, mas é onde a geada mais aparece. Para pescar, visite um amigo com rio ou vá ao Rio da estrada.',
    campo:
      'A mais quente, boa para culturas de calor. A terra seca mais depressa e não há água para pescar no quintal.',
  } satisfies Record<Biome, string>,
  paceTitle: 'O que nasce em cada uma',
  paceIntro: 'Pedras e mato nascem sozinhos na grama livre, e o toco que fica no chão vira árvore de novo.',
  paceHead: ['Fazenda', 'Pedras novas', 'Mato novo', 'Toco vira árvore'],
  perWeek: (count: string): string => `Umas ${count} por semana`,
  perDay: (count: string): string => `Uns ${count} por dia`,
  stumpTime: (time: string): string => `Em ${time}`,
  paceNote: 'O número é uma média: tem dia que nasce mais e dia que nasce menos.',
  forage: (price: string): string =>
    `Só dá para catar na fazenda daquele tipo. Use a mão, sem gastar ferramenta. Cada unidade é vendida por ${price}.`,
} as const

export const WEATHER = {
  intro:
    'O tempo muda de hora em hora e não é igual em todo o mapa: pode chover na sua fazenda e fazer sol na de um amigo.',
  effectTitle: 'O que o tempo faz com a horta',
  rain: 'Chuva rega todos os canteiros, até com o jogo fechado.',
  dry: (floor: string, max: string): string =>
    `Calor, sol, vento e ar seco gastam a água mais depressa. Mesmo no pior dia, uma rega dura ${floor}. Nos dias frescos, chega a ${max}.`,
  dew: (hours: string): string => `Nas noites de orvalho, a terra que já estava molhada ganha mais ${hours} de água.`,
  temperature: (days: number, slowest: string): string =>
    `Cada cultura tem a sua temperatura, que aparece no cartão dela. Vale a média dos últimos ${days} dias. Fora da faixa, ela cresce mais devagar, mas nunca abaixo de ${slowest} da velocidade.`,
  hatesRain: (days: number, crops: string): string =>
    `Algumas plantas não gostam de chuva e crescem mais devagar depois de ${days} dias bem molhados: ${crops}.`,
  frost: (hardy: string): string =>
    `Na geada, quase tudo cresce na metade da velocidade até esquentar. Só estas não sentem: ${hardy}.`,
  shelter: 'Dentro da estufa, a horta fica protegida da geada, do frio e do calor: tudo cresce na velocidade cheia.',
  moreTitle: 'O que mais muda',
  storm: 'Tempestade derruba gravetos e, às vezes, uma árvore grande. É lenha fácil no dia seguinte.',
  fish: 'Na chuva, os peixes mordem mais cedo.',
  moon: 'A lua do jogo é a do céu de verdade. Na lua cheia a noite fica clara, na lua nova fica escura. Nuvens e chuva escondem a lua.',
  forest: 'Quanto mais árvores houver no Morro de todos, mais chove na região. Veja mais em ',
  readTitle: 'Como saber o tempo',
  clock: 'Toque no relógio, no alto da tela, para ver o tempo de agora.',
  uncle: 'Pergunte ao Tio Cedinho “Como vai o tempo?” e ele diz o que esperar para amanhã na sua fazenda.',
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
  /** "5 barras de cobre", while wood and stone are counted without a plural. */
  material: (qty: string, name: string): string => `${qty} ${name.toLowerCase().replace(/^barra /, 'barras ')}`,
  name: {
    [BUILD_ID.coop4]: 'Galinheiro',
    [BUILD_ID.coop8]: 'Galinheiro médio',
    [BUILD_ID.coop12]: 'Galinheiro grande',
    silo: 'Silo',
    bancada: 'Bancada',
    [BUILD_ID.secondGarden]: 'Segunda horta',
    [BUILD_ID.barn4]: 'Celeiro',
    [BUILD_ID.barn8]: 'Celeiro médio',
    [BUILD_ID.barn12]: 'Celeiro grande',
  } satisfies Record<BuildId, string>,
  title: 'Construções',
  garden: (cols: number, rows: number): string =>
    `A segunda horta começa com ${cols} × ${rows} canteiros e uma bica quebrada. Toque na placa de cada horta para ampliá-la.`,
  how: 'Converse com o Tio Cedinho na vila, abra as Obras e escolha o lugar na fazenda. Você paga e entrega os materiais na hora do pedido.',
  wait: (open: number, close: number): string =>
    `O tempo de trabalho só conta das ${open}h às ${close}h, e o Tio faz uma obra por vez, contando os consertos.`,
  help: (minutes: number): string =>
    `Um amigo de visita pode ajudar: toque na obra e ela fica ${minutes} minutos mais curta. Cada amigo ajuda uma vez por obra.`,
  head: ['Obra', 'Nível', 'Preço', 'Materiais', 'Trabalho'],
  free: 'Só os materiais',
  machinesTitle: 'Máquinas',
  machinesHow: {
    recipe: 'Compre a receita com a Dona Cida, na forja, durante o dia.',
    craft: 'Na bancada da sua fazenda, escolha a máquina. Ela é feita uma por vez, e o trabalho continua à noite.',
    place:
      'Pegue a máquina pronta. Na Bolsa, toque em Colocar e escolha o lugar, na fazenda ou dentro das construções.',
  },
  machinesHead: ['Máquina', 'Nível', 'Receita', 'Materiais', 'Tempo'],
  use: {
    moedor: (milho: number, capim: number): string =>
      `O Moedor faz ração na hora: um milho vira ${milho} porções, e um capim vira ${capim}.`,
    prensa: (hours: string, factor: string): string =>
      `A Prensa transforma um balde de leite em um queijo, em ${hours}. O queijo vale ${factor} o preço do leite e mantém a qualidade.`,
  } satisfies Record<MachineId, unknown>,
} as const

/** What each finished repair does for the player; the ones the game does not take orders for have no line. */
export const REPAIR_USE: Partial<Record<RepairId, string>> = {
  casa: 'A casa ganha uma cozinha ao lado do quarto, com fogão a lenha. Peça na aba Casa da carpintaria. Durante a obra você entra, sai e dorme normalmente. Só não dá para mover a casa.',
  forno: 'Assa pratos no quintal para comer ou vender.',
  viveiro: `Compre mudas na feira da vila, das ${villageFacts.openHour}h às ${villageFacts.closeHour}h. Com o viveiro consertado, uma fruta vira uma muda da mesma espécie em ${NURSERY_BATCH_MS / HOUR_MS} horas, sem gastar réis. Prepare uma de cada vez. Plante na grama, a pelo menos ${FRUIT_TREE_SPACING} casas de outra frutífera em uma das direções do terreno. Não precisa regar. A primeira colheita é garantida. Fora da safra, as próximas levam ${FRUIT_OFF_MULTIPLIER} vezes o tempo da safra e os frutos chegam a ${SEASON_STAR_CAP} estrelas. ${ORCHARD.map((t) => t.name + ' no nível ' + t.level + ' por ' + t.fair + ' réis na feira. Primeira colheita em ' + t.first + ' dias.').join(' ')}`,
  monjolo: `Ponha ${MONJOLO.units} milhos da mesma qualidade e volte em ${MONJOLO.hours} horas para pegar o fubá. Ele conserva as estrelas do milho e vale ${MONJOLO.price} réis sem estrelas no caixote.`,
  casinha: 'Traz o cachorro de guarda, que late quando alguém tenta roubar.',
  estacao: 'Mede a chance de chuva. Com as melhorias, mostra também quanto choveu e quanto a rega dura.',
  ponte: 'Abre o caminho para o Rio da estrada, onde todos pescam juntos.',
  estufa: 'Ganha canteiros protegidos do frio, do calor e da chuva. Cada melhoria aumenta o espaço.',
  bica: 'Toque na bica da horta que você quer regar para pedir o conserto ou uma melhoria. Cada bica rega a própria horta e alcança mais fileiras a cada melhoria.',
}
export const REPAIR_USE_TEXT = {
  title: 'Para que serve cada obra',
  /** Before the link to the subject of the recipes. */
  recipes: ' Veja as receitas em ',
  greenhouse: (sizes: string): string => `São ${sizes} canteiros, conforme a etapa.`,
  size: (side: number): string => `${side}\u00a0×\u00a0${side}`,
  spout: (hour: number): string => `Funciona todo dia às ${hour}h.`,
} as const

/** Cooking, on the kitchen's stove and in the yard's oven. */
export const COOKING = {
  intro:
    'Cozinhe o que você colhe, pesca e recolhe dos bichos. O prato vende por mais que os ingredientes, dá XP e devolve energia.',
  placesTitle: 'Onde cozinhar',
  stove: (level: number): string =>
    `O fogão a lenha fica na cozinha, a primeira reforma da casa. Ela abre no nível ${level}.`,
  oven: (level: number): string => `O forno a lenha fica no quintal. O conserto dele abre no nível ${level}.`,
  order: 'Os dois são pedidos ao Tio Cedinho. Veja o preço em ',
  howTitle: 'Como cozinhar',
  how: [
    'Toque no fogão ou no forno, escolha a receita e confirme. Cada prato usa uma lenha e não gasta energia.',
    'Cabe um prato por vez em cada um. Ele cozinha mesmo com o jogo fechado e espera até você tirar.',
    'Tirar o prato do fogo dá XP, e receitas mais trabalhosas dão mais. A tabela mostra o XP no nível em que a receita abre. Ele cresce com o seu nível.',
    'Onde a receita pede peixe comum, qualquer peixe comum serve, e o mais barato vai primeiro. Os raros nunca vão para a panela.',
    'Milho-pipoca não serve no lugar do milho.',
  ],
  starsTitle: 'Pratos com estrelas',
  stars: [
    'Ingredientes com estrelas fazem um prato com estrelas, que vende por mais. A energia continua a mesma.',
    'No fogão, o prato fica com a menor quantidade de estrelas entre os ingredientes, e os com menos estrelas são usados primeiro.',
    'No forno, os ingredientes de um prato têm todos a mesma qualidade.',
  ],
  eatTitle: 'Como comer',
  eat: `Na sua fazenda, abra a Bolsa e toque em Comer. Com a energia cheia, a comida fica na Bolsa. Depois de comer, espere ${MEAL_WAIT_HOURS} horas para comer de novo, mesmo que escolha outro prato. Toque no prato abaixo da barra de energia para ver quanto tempo falta.`,
  stoveRecipes: 'Receitas do fogão',
  ovenRecipes: 'Receitas do forno',
  head: ['Receita', 'Nível', 'Ingredientes', 'Preparo', 'Energia', 'XP', 'Venda sem estrelas'],
  commonFish: (units: number): string => (units === 1 ? 'Peixe comum' : 'Peixes comuns'),
  ingredient: (name: string, units: number): string => (units === 1 ? name : name.replace(/m$/, 'n') + 's'),
} as const

export const DECORATE = {
  title: 'Como enfeitar a fazenda',
  place: 'Na Bolsa, escolha o enfeite e toque em Colocar. Arraste até o lugar certo e confirme.',
  move: 'Para mudar depois, toque na peça e escolha Mover. Também dá para mover a horta, o caixote, a casinha do cachorro já consertada (ele vai junto) e outras peças da fazenda. Enfeites podem voltar para a Bolsa em Guardar.',
  path: 'O jogo não deixa fechar o caminho nem ocupar a frente da porteira ou da caixa de correio.',
  indoors: 'Dentro de casa, do galinheiro e do celeiro cabem as máquinas e os enfeites marcados com “dentro de casa”.',
  indoorsTag: 'dentro de casa',
  touch: (pieces: string): string => `Alguns enfeites respondem ao toque: ${pieces}.`,
  seasonTitle: 'Enfeites de festa',
  season: {
    natal: 'Natal: de dezembro até o Dia de Reis, em janeiro.',
    'festa-junina': 'Festa junina: junho e julho.',
    carnaval: 'Carnaval: fevereiro.',
  },
  seasonKeep: 'Eles só são vendidos nessas épocas, mas o que você comprar é seu o ano todo.',
  fairTitle: 'Peças da feira',
  fair: (count: number): string =>
    `A Tia Lurdinha vende na feira uma peça diferente por semana, que não existe na carpintaria. São ${count} no total, e cada uma volta depois de ${count} semanas.`,
  fairHead: ['Peça', 'Nível', 'Preço'],
  catalogue: 'Enfeites da carpintaria',
} as const

export const FRIENDS = {
  addTitle: 'Fazer amigos',
  add: 'Toque na medalha do seu nível, no alto da tela, abra Amigos e escreva o nome do personagem. Quando a pessoa aceitar, vocês já são amigos.',
  most: (most: number): string =>
    `Cabem até ${most} amigos na lista. Para abrir uma vaga, toque no X na linha de um amigo e confirme.`,
  neighbour: 'Você também pode conhecer gente nova na Trilha e pedir amizade na porteira dos vizinhos.',
  names: 'Com muita gente junta, alguns nomes somem para não cobrir ninguém. Toque na pessoa para ver o nome dela.',
  gifts: (perDay: number): string =>
    `Mande presentes pela lista de amigos: até ${perDay} itens por dia, somando todos eles. Enfeites não podem ser dados. O presente espera no correio até a pessoa abrir.`,
  visitTitle: 'Visitar um amigo',
  visit:
    'Siga a Trilha até a porteira dele, toque nela ou na placa com o nome e escolha Visitar. A viagem é de graça, e ele não precisa estar jogando.',
  fish: 'Se a fazenda for de Beira do rio, você pode pescar lá. O peixe é seu.',
  help: (minutes: number): string =>
    `Ajude na obra do Tio Cedinho: toque nela durante o dia e o trabalho fica ${minutes} minutos mais curto. Cada amigo ajuda uma vez por obra.`,
  theftLead: 'Pegue parte da colheita, se tiver coragem. Para saber como funciona e como proteger a sua, veja ',
  voiceTitle: 'Conversar por voz',
  voice: {
    on: 'Você já ouve quem está por perto. Para falar também, toque no microfone, em cima da Bolsa. Ele começa desligado toda vez que você entra no jogo. Com ele ligado, o som do jogo abaixa para a conversa.',
    distance: (clear: number, silent: number): string =>
      `A voz é clara a até ${clear} passos, vai ficando baixa e some a ${silent} passos. Só quem fala precisa ligar o microfone.`,
    mute: 'Quem está falando fica com o nome em verde. Não quer ouvir essa pessoa? Toque no nome dela. Ela não fica sabendo.',
    off: 'Não quer ouvir ninguém? Toque na medalha do seu nível, abra Configurações e desligue a Voz. A escolha fica guardada no aparelho.',
  },
  reputationTitle: 'Reputação',
  reputation: (max: number): string =>
    `Seu jeito de jogar conta. A barra no seu perfil vai de -${max}, Malandro, a +${max}, Gente Boa. Todo mundo começa no zero, e só você vê a sua. Toque nela para ver o que cada lado dá e o que soma pontos.`,
  good: (gift: number, tree: number, help: number, order: number): string =>
    `Para subir: presenteie um amigo (+${gift}, uma vez por dia para cada um), plante no Morro (+${tree}), ajude na obra de um amigo (+${help}) ou entregue uma encomenda do mural (+${order}).`,
  bad: (theft: number, tree: number): string =>
    `Para descer: roube de um amigo (-${theft}) ou corte uma árvore do Morro (-${tree}). Se o dono recuperar o que você pegou, não conta. As árvores da sua fazenda também não.`,
  drift: (slow: number, fast: number): string =>
    `Toda noite a barra volta um pouco para o zero. São ${slow} pontos perto do meio e até ${fast} perto das pontas.`,
  goodPerks: (discount: string, bonus: string): string =>
    `Gente Boa paga menos por sementes, ração, bichos, varas, iscas e enfeites, e recebe mais pelas encomendas. Com a barra cheia, são ${discount} de desconto e ${bonus} a mais.`,
  badPerks: (from: number, to: number, ratio: string): string =>
    `Malandro rouba mais rápido e vende melhor na barraca da vila. Com a barra cheia, o roubo leva ${to} segundo em vez de ${from}, e a barraca paga ${ratio} do preço.`,
  titles: (side: number, top: number): string =>
    `Até ${side} pontos para qualquer lado, você é Neutro. A partir de ${top}, vira Coração de Ouro ou Rei dos Ladrões.`,
} as const

export const PLACES = {
  trailTitle: 'Trilha',
  trail: {
    where: 'A porteira da sua fazenda dá na Trilha, o caminho que liga as fazendas à Vila do Sino.',
    gates:
      'As porteiras têm uma placa com o nome da fazenda e do dono. A do amigo que está jogando mostra uma luz verde.',
    neighbours:
      'Todas as fazendas do jogo têm porteira ali, e você encontra quem estiver passando. Para fazer amizade com um vizinho, toque na porteira dele ou na placa com o nome e escolha Adicionar. A placa mostra uma cartinha enquanto ele não responde.',
    biomes: 'O caminho passa por regiões diferentes. Uma placa mostra o nome de cada uma e o tempo que faz ali.',
    home: 'Perdeu a sua porteira? Toque na casinha na beirada da tela e a câmera mostra onde ela está.',
  },
  stallTitle: 'Banca na porteira',
  stall: {
    where:
      'Toda fazenda tem uma banca na Trilha, do lado da porteira. A placa mostra ABERTO enquanto tiver alguma coisa à venda.',
    sell: (slots: number): string =>
      `Para vender, vá até a sua banca, toque nela e escolha o que sai da Bolsa. Cabem ${slots} tipos de item de uma vez.`,
    price: (min: number, max: number): string =>
      `Você escolhe o preço, de ${min} a ${max} vezes o que o Danilo paga. A estrela do item conta.`,
    away: 'A banca vende mesmo com você fora do jogo. De noite, um lampião aceso mostra que tem coisa à venda.',
    collect: 'Uma moeda em cima da banca avisa que tem dinheiro esperando. Toque nela para receber.',
    back: 'Mudou de ideia? Toque na banca, escolha o item e use Retirar. Ele volta para a Bolsa.',
    buy: (day: number, stall: number): string =>
      `Para comprar, toque na banca de qualquer vizinho. Não precisa ser amigo. São até ${day} itens por dia, e no máximo ${stall} da mesma banca.`,
  },
  hillTitle: 'Morro de todos',
  hill: {
    where: 'Fica depois da feira, na Vila do Sino. É uma floresta de todos os jogadores.',
    rain: 'Quanto mais árvores de pé, mais chove na região. Cortar todas deixa o tempo mais seco para todo mundo.',
    plant:
      'Qualquer um pode cortar e plantar ali. Para plantar, escolha a semente de árvore na Bolsa e toque em um dos lugares marcados no chão. As árvores das fazendas também contam para a chuva.',
    farm: (cap: number): string => `Cada fazenda soma ou tira no máximo ${cap} árvores dessa conta.`,
    full: (trees: number): string => `Com ${trees} árvores na conta, a mata está completa.`,
    sign: (rows: number): string =>
      `A placa na entrada mostra os ${rows} jogadores que mais plantaram e os que mais cortaram, na sua fazenda e no Morro. Arrancar toco e roçar mato não contam.`,
  },
  riverTitle: 'Rio da estrada',
  river: {
    open: (level: number): string =>
      `No nível ${level}, peça ao Tio Cedinho para consertar a ponte da sua fazenda. Cada jogador conserta a sua.`,
    fish: 'Do outro lado, todos pescam no mesmo rio, a qualquer hora. Ali vivem todas as espécies, mas cada uma tem seu horário e clima.',
    show: 'Quando alguém pega um peixe, ele aparece em cima da cabeça da pessoa para todos verem.',
  },
} as const
