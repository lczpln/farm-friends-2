import { atDensity, FOREST_NAME, type CausoId } from '@ff2/shared'

export const CAUSO_ALBUM = {
  title: 'Álbum de Causos',
  book: 'livro-ouro',
  star: 'estrela',
  line: atDensity(37.5),
  locationInk: 0x764328,
  captionInk: 0x734028,
  ruleInk: 0xa96637,
  rowMs: 135,
  rowDelayMs: 27,
  stampMs: 290,
  textMs: 170,
  starMs: 760,
  dropMs: 800,
  stepMs: 124,
} as const

interface Memory {
  title: string
  where: string
  place: string
  lines: readonly string[]
}

/** The album keeps the ending. Neither the index nor these notes explain how to find another story. */
export const CAUSO_PAGES: Record<CausoId, Memory> = {
  'raio-de-sorte': {
    title: 'Um raio de sorte',
    where: 'Na tempestade',
    place: 'tempestade-dia',
    lines: ['O raio caiu em mim.', 'Saí numa carreira só.', '', 'O trovão só me alcançou', 'lá na curva da estrada.'],
  },
  sino: {
    title: 'O sino do fundo',
    where: 'Vila do Sino',
    place: 'vila',
    lines: ['A vila dormia.', 'A outra, não.', '', 'Alguém me deu boa-noite', 'do fundo da fonte.'],
  },
  cao: {
    title: 'A outra plaquinha',
    where: 'Na fazenda',
    place: 'cachorro-latido',
    lines: ['Eu dei um nome pra ele.', 'Ele também quis dar', 'um pra mim.', '', 'Agora somos família.'],
  },
  lobo: {
    title: 'O último baile',
    where: 'Coreto da vila',
    place: 'vila',
    lines: ['Duas botinas entraram', 'na roda. Quatro patas', 'saíram dela.', '', 'O laço ficou pra mim.'],
  },
  bilu: {
    title: 'Chuva plantada',
    where: FOREST_NAME,
    place: 'placa-mata',
    lines: ['A gota subiu pro céu.', 'Choveu lá na casa dele.', '', 'No canto do desenho,', 'três dedos de terra.'],
  },
  pandora: {
    title: 'A conta da gata',
    where: 'Rio da estrada',
    place: 'placa-rio',
    lines: ['A Ana jurou que era', 'um pintado só.', '', 'A Pandora me mostrou', 'os outros três.'],
  },
  cida: {
    title: 'O eco de Cida',
    where: 'A Lavra',
    place: 'gema-ametista',
    lines: ['Duas mãos na pedra.', 'A pequena é da Cida.', '', 'Mas quem foi que', 'bateu de volta?'],
  },
  saci: {
    title: 'O gorro do Saci',
    where: 'Na fazenda',
    place: 'galo-cata-vento',
    lines: ['O galo rodou, rodou...', 'e o vento levou o gorro.', '', 'Procurei o outro pé', 'até o sol se pôr.'],
  },
}

export const CAUSO_STAMPS: Record<Exclude<CausoId, 'bilu'>, { icon: string; tilt: number; ink?: number }> = {
  'raio-de-sorte': { icon: 'energia', tilt: 8 },
  sino: { icon: 'sino', tilt: 180 },
  cao: { icon: 'pegada-lobo', tilt: -7, ink: 0x592a14 },
  lobo: { icon: 'laco-xadrez', tilt: -7 },
  pandora: { icon: 'pegada-pandora', tilt: -12, ink: 0xc28452 },
  cida: { icon: 'maos-da-serra', tilt: 2, ink: 0xa7492a },
  saci: { icon: 'gorro-saci', tilt: 7 },
}

/** Shadow, outline, lower edge and face of each piece of paper. */
export const CAUSO_PAPER = {
  layers: [
    [0x602b13, 1, 3, 0, 0.28],
    [0x814326, 0, 0, 0, 1],
    [0xebbf82, 0, 0, 1, 1],
    [0xffebc4, 0, -1, 2, 1],
  ],
  thread: 0xa96b42,
  inset: 5,
  pitch: 8,
} as const

/** Each track has its own centre and turn, left to right across the dance. */
export const DANCE_TRACKS = [
  [-98, 41, 36],
  [-78, 10, 22],
  [-106, -21, 48],
  [-70, -44, 69],
  [64, -53, 112],
  [98, -34, 155],
  [86, -2, 138],
  [109, 24, 150],
] as const
