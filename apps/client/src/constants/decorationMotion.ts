import { IPE_BLOOM, isWithin, type DecorationId } from '@ff2/shared'
import { CHARACTER_CYCLE, type CharacterCycle } from './character'

export const DECOR_SOUND = {
  'sino-de-vento': 'sino_vento',
  'radio-de-pilha': 'radio_viola',
  'lagoinha-com-patos': 'pato',
  'viola-caipira': 'viola_ponteio',
  'galo-cata-vento': 'balanco',
  'galo-de-barro': 'galo_barro',
  rede: 'balanco',
  'balanco-de-pneu': 'balanco',
  'cadeira-de-balanco': 'balanco',
} as const satisfies Partial<Record<DecorationId, string>>
export const DECOR_AUDIO: Readonly<Partial<Record<DecorationId, string>>> = DECOR_SOUND
export const DECOR_TIMING = {
  chimeMin: 20_000,
  chimeRange: 20_000,
  windKmh: 6,
  dawnMinute: 300,
  near: 2,
  far: 9,
  climb: 1350,
  watch: 3000,
  zoom: 1000,
  wide: 0.68,
  settle: 280,
  creak: 2100,
}
/** Decorations the wind moves: their loop runs faster the harder it blows, like the sway of the plants. */
export const WIND_DRIVEN: ReadonlySet<DecorationId> = new Set([
  'fitas-do-bonfim',
  'lanterna-de-papel',
  'mobile-de-garrafas',
  'moinho-de-vento',
  'varal-de-roupas',
  'porteira-carnaval',
  'porteira-sao-joao',
  'porteira-folia',
  'porteira-ipe',
  'porteira-sino',
])
export const RIDE: Readonly<
  Partial<Record<DecorationId, { cycle: CharacterCycle; x: number; y: number; slope?: number; travel?: number }>>
> = {
  rede: { cycle: CHARACTER_CYCLE.hammock, x: 0, y: -24, slope: -0.5, travel: 5 },
  'cadeira-de-balanco': { cycle: CHARACTER_CYCLE.sit, x: 1, y: -4, slope: -0.5, travel: -3 },
  'balanco-de-pneu': { cycle: CHARACTER_CYCLE.swing, x: 3, y: -10, slope: 0.35, travel: 8 },
  'casa-na-arvore': { cycle: CHARACTER_CYCLE.climb, x: -54, y: -74 },
  mirante: { cycle: CHARACTER_CYCLE.climb, x: -34, y: -123 },
}
export function audibleShare(distance: number) {
  const { near, far } = DECOR_TIMING
  return Math.max(0, Math.min(1, (far - distance) / (far - near)))
}
export function ipeFrame(now: number) {
  return isWithin(IPE_BLOOM, now) ? 'ipe-amarelo_florido' : 'ipe-amarelo_verde'
}
export function lookoutZoom(ms: number) {
  const { zoom, watch, wide } = DECOR_TIMING
  const t = Math.max(0, Math.min(1, ms / zoom, (zoom * 2 + watch - ms) / zoom))
  return 1 - (1 - wide) * t * t * (3 - 2 * t)
}
