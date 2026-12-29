import { isTiedToGate, type Decoration, type DecorationId } from '@ff2/shared'

export const DECORATION_TAB = { hiddenIcon: 'casa', iconId: 'canteiro-de-margaridas', title: 'Decoração' } as const
export const DECORATION_TEXT = {
  season: 'Fora de época',
  fair: 'Só na feira',
  plain: 'ENFEITE',
  /** What goes nowhere but on the farm's gate says so. */
  gate: 'COLOQUE NA PORTEIRA',
} as const

/** Brief descriptions for the receipt font (capitals only), also used in the Bolsa. */
const ACTIONS: Partial<Record<DecorationId, string>> = {
  'cerca-de-madeira': 'UMA LIGA NA OUTRA',
  'portao-de-cerca': 'ABRE SOZINHO',
  'canteiro-de-margaridas': 'BALANÇA AO VENTO',
  'galo-cata-vento': 'GIRA AO VENTO',
  lampiao: 'ACENDE À NOITE',
  'sino-de-vento': 'TOQUE PARA OUVIR',
  'casinha-de-joao-de-barro': 'RECEBE UM PÁSSARO',
  'varal-de-roupas': 'BALANÇA AO VENTO',
  'bebedouro-de-passarinho': 'ATRAI PÁSSAROS',
  'radio-de-pilha': 'TOCA MODA DE VIOLA',
  rede: 'TOQUE PARA DEITAR',
  'cadeira-de-balanco': 'TOQUE PARA SENTAR',
  'balanco-de-pneu': 'TOQUE PARA BALANÇAR',
  'lagoinha-com-patos': 'NADAM E GRASNAM',
  'ipe-amarelo': 'FLORE NO INVERNO',
  oratorio: 'ACENDE À NOITE',
  'carro-de-boi': 'BOIS MEXEM A CAUDA',
  'casa-na-arvore': 'TOQUE PARA SUBIR',
  mirante: 'MOSTRA O SÍTIO',
  fogueira: 'ILUMINA À NOITE',
  'arvore-de-natal': 'PISCA À NOITE',
  'galo-de-barro': 'CANTA',
  'mobile-de-garrafas': 'BRILHA AO SOL',
  'lanterna-de-papel': 'ACENDE À NOITE',
  'viola-caipira': 'TOQUE PARA OUVIR',
}

export function decorationWords(piece: Decoration): string {
  return ACTIONS[piece.id] ?? (isTiedToGate(piece.id) ? DECORATION_TEXT.gate : DECORATION_TEXT.plain)
}

export function decorationName(piece: Decoration): string {
  return piece.name.charAt(0).toUpperCase() + piece.name.slice(1)
}

/** Offsets from banca-feira's foot. Keep the display left of Lurdinha's name tag. */
export const FAIR_DISPLAY = {
  title: 'Decoração da semana',
  icon: { x: -17, y: -36 },
  lock: { x: 12, y: 10, scale: 0.55 },
  puff: { offsets: [-12, 0, 12], radius: 7, color: 0xffe5b5, alpha: 0.8, rise: 14, scale: 1.6, duration: 360 },
  heading: (nivel: number) => 'Nível ' + nivel + ' - Até domingo',
  hint: 'Volta a cada 8 semanas',
  changed: 'A feira mudou de peça',
} as const
