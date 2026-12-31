import { atDensity, PLACEMENT_REFUSAL, type PlacementRefusal } from '@ff2/shared'

export const MOVE = {
  liftPx: 7,
  liftMs: 120,
  shadowScale: 0.8,
  snapMs: 60,
  edgePx: atDensity(24),
  tilesPerSecond: 6,
  pulseMs: 800,
  faint: 0.55,
  bright: 0.8,
  dashPx: atDensity(2),
  gapPx: atDensity(4),
  blockedAlpha: 0.55,
  shakePx: 2,
  swings: 3,
  shakeMs: 240,
  returnMs: 250,
  dropMs: 120,
  squashMs: 80,
  scaleX: 1.1,
  scaleY: 0.9,
} as const

export const MOVE_MARK = {
  valid: { key: 'move-valid', line: 0x8a9a48, fill: 0x4a7560 },
  blocked: { key: 'move-blocked', line: 0xc0473a, fill: 0xb83c5c },
  old: { key: 'move-old', line: 0xffffff, fill: 0xffffff },
} as const
export const MOVE_REASON: Record<PlacementRefusal, string> = {
  [PLACEMENT_REFUSAL.busy]: 'Obra em andamento',
  [PLACEMENT_REFUSAL.path]: 'Fecha o caminho',
  // The mailbox is the one piece of the farm used only from its front (USE_SIDES).
  [PLACEMENT_REFUSAL.front]: 'Deixe livre a frente do correio',
  [PLACEMENT_REFUSAL.gate]: 'Muito perto da porteira',
  [PLACEMENT_REFUSAL.occupied]: 'Lugar ocupado',
  [PLACEMENT_REFUSAL.onlyOnGate]: 'Só na porteira',
}
/** What is tied to the gate finds every piece of it taken. */
export const GATE_FULL_NOTICE = 'A porteira já está enfeitada'
/** The nest nobody buys: the bird chose this gate. */
export const NEST_NOTICE = 'Um joão-de-barro fez ninho na porteira!'
/** The place of a new work, chosen on the farm from beside Tio Cedinho (Lucas 2026-12-31). */
export const PLACE_WORK = {
  notice: 'Arraste pra onde quiser',
  /** Nowhere on the farm has room for it as it is. */
  noRoom: 'Não cabe em lugar nenhum. Tire umas árvores ou pedras antes',
  /** How long the new work site is seen before the view goes back: its dust (400 ms), then a whole second clear of it. */
  seenMs: 1400,
} as const

/** Puffs of earth from under what lands: at most this many, each from the middle of a cell's edge. */
export const LANDING_DUST = { most: 8, alongCell: 0.5 } as const
