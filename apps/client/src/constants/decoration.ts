import type { Decoration, DecorationId } from '@ff2/shared'

export const DECORATION_TAB = { hiddenIcon: 'casa', iconId: 'canteiro-de-margaridas', title: 'Decoração' } as const
export const DECORATION_TEXT = {
  season: 'Fora de época',
  fair: 'Só na feira',
  plain: 'ENFEITE',
} as const

/** Brief descriptions for the receipt font (capitals only), also used in the Bolsa. */
const ACTIONS: Partial<Record<DecorationId, string>> = {
  'canteiro-de-margaridas': 'BALANÇA AO VENTO',
  'galo-cata-vento': 'GIRA AO VENTO',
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
  'fitas-do-bonfim': 'BALANÇAM AO VENTO',
  'mobile-de-garrafas': 'BRILHA AO SOL',
  'lanterna-de-papel': 'ACENDE À NOITE',
  'viola-caipira': 'TOQUE PARA OUVIR',
}

export function decorationWords(piece: Decoration): string {
  return ACTIONS[piece.id] ?? DECORATION_TEXT.plain
}

export function decorationName(piece: Decoration): string {
  return piece.name.charAt(0).toUpperCase() + piece.name.slice(1)
}
