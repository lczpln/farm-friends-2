import type { VillageNpcId } from '@ff2/shared'

/** Bubble targets of the village's people: `npc:<VillageNpcId>`. */
export const NPC_TARGET_PREFIX = 'npc:'
/** How far from an NPC (tiles) the farmer stops to talk: beside them, well inside NPC_TALK_REACH_TILES. */
export const NPC_TALK_STAND_TILES = 1
/** The building each NPC goes into at night (atlas frame): a tap on it then answers (ClosedHomes). */
export const NPC_HOME_PIECE: Readonly<Record<string, VillageNpcId>> = {
  venda: 'lurdinha',
  forja: 'cida',
  carpintaria: 'mane',
  'casa-zeca': 'zeca',
  'casa-cedinho': 'cedinho',
}
/** The speech box sits over the whole HUD and the Bolsa (whose layers reach UI_DEPTH + 31): a tap on it moves on. */
export const NPC_TALK_DEPTH_OVER_UI = 40

/**
 * The paper tag over a villager's head (critic 2026-12-11: a chip of big text read as a debug label): small capitals
 * on paper, shown only near the farmer or while they talk, fading in and out, and never under the HUD.
 */
export const NPC_TAG = {
  /** Paper around the letters (art px). */
  padX: 4,
  padY: 3,
  /** Gap between the top of the head and the tag's foot (art px). */
  gapOverHead: 3,
  /** Shown while the farmer is this close (tiles). */
  showWithinTiles: 3,
  /** Alpha change per second while fading. */
  fadePerSecond: 5,
} as const
/**
 * The top of a villager's head over their foot (art px, measured on the 2x sheets): by body, plus the straw hat's crown.
 */
export const NPC_HEAD_ABOVE_FOOT = { homem: 41, mulher: 39 } as const
export const NPC_HAT_CROWN = 5
/** The worn item that raises the head's top. */
export const HAT_ITEM = 'chapeu'

/** At night, a tap on a closed home: "z z z" floats up from where it landed, and a short note says when they open. */
export const NIGHT_ZZZ = {
  letters: 3,
  /** Between one letter and the next (ms). */
  staggerMs: 260,
  /** How high a letter floats (art px) and for how long (ms). */
  rise: 22,
  riseMs: 1100,
  /** Each letter a little right of the one before (art px). */
  drift: 6,
  /** A letter grows from this scale to full size as it rises. */
  startScale: 0.5,
} as const
export const NPC_CLOSED_NOTE = 'Abre às 5h'
/** The "Fechado" tag on a closed door: this high over the door's ground spot (art px). */
export const CLOSED_TAG_ABOVE_DOOR = 30
export const CLOSED_TAG_TEXT = 'Fechado'
