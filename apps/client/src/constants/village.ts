import type { VillageNpcId } from '@ff2/shared'

/** Bubble targets of the village's people: `npc:<VillageNpcId>`. */
export const NPC_TARGET_PREFIX = 'npc:'
/** NPC name chips are warm brown, so a villager never reads as another player (whose chips are near black). */
export const NPC_CHIP_COLOUR = 0x6b4520
/** How far from an NPC (tiles) the farmer stops to talk: beside them, well inside NPC_TALK_REACH_TILES. */
export const NPC_TALK_STAND_TILES = 1
/** The building each NPC goes into at night (atlas frame): a tap on it then answers NPC_ASLEEP_LINE. */
export const NPC_HOME_PIECE: Readonly<Record<string, VillageNpcId>> = {
  venda: 'lurdinha',
  forja: 'cida',
  carpintaria: 'mane',
  'casa-zeca': 'zeca',
  'casa-cedinho': 'cedinho',
}
/** The speech box sits over the whole HUD and the Bolsa (whose layers reach UI_DEPTH + 31): a tap on it moves on. */
export const NPC_TALK_DEPTH_OVER_UI = 40
