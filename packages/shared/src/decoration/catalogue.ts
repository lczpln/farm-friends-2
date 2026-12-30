import type { SeasonId } from '../calendar/gameCalendar'
import { CHAMPIONSHIP_TROPHY } from '../constants/championship'
import { FENCE_ITEM, type FenceItemId } from '../constants/fence'

export type DecorationFamily = 'Pequenos' | 'Médios' | 'Grandes' | 'Sazonais' | 'Raras' | 'Feira'
export type DecorationEffect = 'mexe' | 'som' | 'toque' | 'luz'

function piece<Id extends string>(
  id: Id,
  name: string,
  family: DecorationFamily,
  nivel: number,
  reis: number,
  effects: readonly DecorationEffect[] = [],
  season?: SeasonId,
) {
  const isRare = family === 'Raras'
  return { id, name, family, nivel, reis, effects, season, fairOnly: family === 'Feira', isRare } as const
}

const NOT_FOR_SALE = { nivel: 1, reis: 0 } as const

function rare<Id extends string>(id: Id, name: string, effects: readonly DecorationEffect[]) {
  return piece(id, name, 'Raras', NOT_FOR_SALE.nivel, NOT_FOR_SALE.reis, effects)
}

/**
 * Fixed prices from #205. The early six, seasonal and fair pieces kept their original prices when the
 * others moved up to Nível 60. The effects include the taps and night lights detailed in #283.
 */
export const DECORATION = [
  piece('canteiro-de-margaridas', 'canteiro de margaridas', 'Pequenos', 2, 20, ['mexe']),
  piece('vaso-de-flor', 'vaso de flor', 'Pequenos', 3, 40),
  // Laid in lines by dragging, never one by one (layout/fences). Réis only, like all the rest (Lucas 2026-12-28).
  piece(FENCE_ITEM.run, 'cerca de madeira', 'Pequenos', 4, 20),
  piece(FENCE_ITEM.gate, 'portão de cerca', 'Pequenos', 4, 150),
  piece('placa-com-nome', 'placa com nome', 'Pequenos', 5, 100),
  piece('banco', 'banco', 'Pequenos', 6, 120),
  piece('galo-cata-vento', 'galo cata-vento', 'Pequenos', 7, 160, ['mexe']),
  piece('lampiao', 'lampião', 'Pequenos', 8, 250, ['luz']),
  piece('pilha-de-lenha', 'pilha de lenha', 'Pequenos', 14, 1_400),
  piece('fardo-de-feno', 'fardo de feno', 'Pequenos', 17, 2_500),
  piece('balaio-de-frutas', 'balaio de frutas', 'Pequenos', 20, 4_300),
  piece('filtro-de-barro', 'filtro de barro', 'Pequenos', 23, 7_300),
  piece('sino-de-vento', 'sino de vento', 'Pequenos', 31, 14_000, ['som', 'toque']),
  piece('casinha-de-joao-de-barro', 'casinha de joão-de-barro', 'Pequenos', 32, 15_000, ['mexe']),
  piece('varal-de-roupas', 'varal de roupas', 'Pequenos', 38, 22_000, ['mexe']),
  piece('bebedouro-de-passarinho', 'bebedouro de passarinho', 'Pequenos', 39, 23_000, ['mexe']),
  piece('radio-de-pilha', 'rádio de pilha', 'Pequenos', 40, 24_000, ['toque', 'som']),

  piece('carrinho-de-mao', 'carrinho de mão', 'Médios', 41, 100_000),
  piece('rede', 'rede', 'Médios', 42, 110_000, ['mexe', 'toque']),
  piece('cadeira-de-balanco', 'cadeira de balanço', 'Médios', 43, 110_000, ['toque']),
  piece('espantalho-enfeitado', 'espantalho enfeitado', 'Médios', 44, 120_000),
  piece('balanco-de-pneu', 'balanço de pneu', 'Médios', 46, 130_000, ['mexe', 'toque']),
  piece('mesa-com-toalha-xadrez', 'mesa com toalha xadrez', 'Médios', 47, 140_000),
  piece('caramanchao', 'caramanchão', 'Médios', 48, 140_000),
  piece('carroca-enfeitada', 'carroça enfeitada', 'Médios', 49, 150_000),
  piece('lagoinha-com-patos', 'lagoinha com patos', 'Médios', 50, 160_000, ['mexe', 'som', 'toque']),
  piece('ipe-amarelo', 'ipê-amarelo', 'Médios', 51, 170_000, ['mexe']),
  piece('fonte', 'fonte', 'Médios', 52, 170_000),
  piece('oratorio', 'oratório', 'Médios', 53, 180_000, ['luz']),

  piece('moinho-de-vento', 'moinho de vento', 'Grandes', 54, 720_000),
  piece('gazebo', 'gazebo', 'Grandes', 55, 760_000),
  piece('carro-de-boi', 'carro de boi', 'Grandes', 56, 800_000, ['mexe']),
  piece('roda-d-agua', "roda d'água", 'Grandes', 57, 840_000),
  piece('casa-na-arvore', 'casa na árvore', 'Grandes', 58, 880_000, ['toque']),
  piece('capela-de-quintal', 'capela de quintal', 'Grandes', 59, 920_000),
  piece('mirante', 'mirante', 'Grandes', 60, 970_000, ['toque']),

  piece('bandeirinhas', 'bandeirinhas', 'Sazonais', 5, 450, [], 'festa-junina'),
  piece('fogueira', 'fogueira', 'Sazonais', 10, 2_500, [], 'festa-junina'),
  piece('presepio', 'presépio', 'Sazonais', 10, 2_500, [], 'natal'),
  piece('guirlanda', 'guirlanda', 'Sazonais', 4, 350, [], 'natal'),
  piece('arco-de-serpentina', 'arco de serpentina', 'Sazonais', 6, 600, [], 'carnaval'),
  piece('balao-de-enfeite', 'balão de enfeite', 'Sazonais', 7, 800, [], 'festa-junina'),
  piece('arvore-de-natal', 'árvore de Natal', 'Sazonais', 8, 1_200, ['mexe', 'luz'], 'natal'),
  // Tied to the farm's gate, one on each side (GATE_DECORATIONS); prices approved by Lucas 2026-12-29.
  piece('porteira-carnaval', 'máscara de Carnaval', 'Sazonais', 6, 700, ['mexe'], 'carnaval'),
  piece('porteira-sao-joao', 'balão de São João', 'Sazonais', 7, 900, ['mexe', 'luz'], 'festa-junina'),
  piece('porteira-natal', 'guirlanda de porteira', 'Sazonais', 8, 1_200, ['mexe', 'luz'], 'natal'),
  piece('porteira-folia', 'estandarte de Reis', 'Sazonais', 9, 1_500, ['mexe'], 'folia-de-reis'),
  piece('porteira-ipe', 'coroa de ipê', 'Sazonais', 10, 2_500, ['mexe'], 'primavera'),

  // Tied to the gate too, and never for sale: each has its own way to come (`rares.ts`), approved by Lucas 2026-12-29.
  rare('porteira-sino', 'sino de bambu', ['mexe']),
  rare('porteira-carranca', 'carranca do rio', ['luz']),
  rare('porteira-lampiao', 'lampião de cristal', ['luz']),
  rare('porteira-ferradura', 'ferradura da sorte', ['mexe']),
  rare('porteira-ninho', 'ninho de joão-de-barro', ['mexe']),
  // The prize of Ana's fishing championship (#930), one for each win: no limit, and it stands anywhere on the farm.
  rare(CHAMPIONSHIP_TROPHY, 'troféu de pesca', []),

  // The order of the fair's eight-week rotation (#281).
  piece('galo-de-barro', 'galo de barro', 'Feira', 4, 350, ['som']),
  piece('fitas-do-bonfim', 'fitas do Bonfim', 'Feira', 5, 450, ['mexe']),
  piece('boneca-de-pano', 'boneca de pano', 'Feira', 6, 600),
  piece('tapete-de-fuxico', 'tapete de fuxico', 'Feira', 7, 800),
  piece('carranca', 'carranca', 'Feira', 8, 1_200),
  piece('mobile-de-garrafas', 'móbile de garrafas', 'Feira', 9, 1_600, ['mexe']),
  piece('lanterna-de-papel', 'lanterna de papel', 'Feira', 11, 3_000, ['luz']),
  piece('viola-caipira', 'viola caipira', 'Feira', 12, 4_500, ['toque', 'som']),
] as const

export type Decoration = (typeof DECORATION)[number]
export type DecorationId = Decoration['id']

/** What may also stand inside a building (#282): one-tile pieces, but not the ones that tower over a room. */
export const INDOOR_DECORATIONS: ReadonlySet<Exclude<DecorationId, FenceItemId>> = new Set([
  'vaso-de-flor',
  'galo-cata-vento',
  'lampiao',
  'pilha-de-lenha',
  'balaio-de-frutas',
  'filtro-de-barro',
  'sino-de-vento',
  'casinha-de-joao-de-barro',
  'bebedouro-de-passarinho',
  'radio-de-pilha',
  'arvore-de-natal',
  'guirlanda',
  'balao-de-enfeite',
  'galo-de-barro',
  'boneca-de-pano',
  'carranca',
  'mobile-de-garrafas',
  'lanterna-de-papel',
  'viola-caipira',
])

/** What is tied to the farm's gate, one on each of its pieces, and stands nowhere else. */
export const GATE_DECORATIONS: ReadonlySet<DecorationId> = new Set([
  'fitas-do-bonfim',
  'porteira-carnaval',
  'porteira-sao-joao',
  'porteira-natal',
  'porteira-folia',
  'porteira-ipe',
  'porteira-sino',
  'porteira-carranca',
  'porteira-lampiao',
  'porteira-ferradura',
  'porteira-ninho',
])

const byId = new Map<string, Decoration>(DECORATION.map((piece) => [piece.id, piece]))

export function isDecorationId(value: unknown): value is DecorationId {
  return typeof value === 'string' && byId.has(value)
}

export function decorationById(id: DecorationId): Decoration {
  return byId.get(id)!
}

/** Its name with a capital, as a title or a list shows it. */
export function decorationName(piece: Decoration): string {
  return piece.name.charAt(0).toUpperCase() + piece.name.slice(1)
}
