import { VILLAGE_NPCS, atDensity, type CharacterLook, type VillageNpcId } from '@ff2/shared'
import { ACTION, type ActionId } from './interaction'
import { ROAD_END_PIN } from './trail'

/** Bubble targets of the village's people: `npc:<VillageNpcId>`. */
export const NPC_TARGET_PREFIX = 'npc:'
/** How far from an NPC (tiles) the farmer stops to talk: beside them, well inside NPC_TALK_REACH_TILES. */
export const NPC_TALK_STAND_TILES = 1
/** The building each NPC closes or goes into at night (atlas frame): a tap on it then answers (ClosedHomes). */
export const NPC_HOME_PIECE: Readonly<Record<string, VillageNpcId>> = {
  venda: 'lurdinha',
  forja: 'cida',
  carpintaria: 'cedinho',
  'casa-ana': 'ana',
  'casa-cedinho': 'cedinho',
  estabulo: 'guilherme',
}
/** The speech box sits over the whole HUD and the Bolsa (whose layers reach UI_DEPTH + 31): a tap on it moves on. */
export const NPC_TALK_DEPTH_OVER_UI = 40

/** The village speech box stands this far over the Bolsa's button, leaving it free (critic, #194). */
export const NPC_TALK_OVER_BAG = atDensity(4)

/** What an NPC answers when they walked off before the farmer reached them (#657). */
export const NPC_TOO_FAR_LINE = 'Chega mais perto, sô!'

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
 * The top of a villager's head over their foot (art px, measured on the 2x sheets): by body, plus a hat's crown.
 */
export const NPC_HEAD_ABOVE_FOOT = { homem: 41, mulher: 39 } as const
/** Worn items that raise the head's top, and by how much (art px, measured on the 2x sheets). */
export const NPC_HAT_CROWN: Readonly<Record<string, number>> = {
  chapeu: 5,
  'chapeu-pescador': 4,
  boina: 1,
  bone: 1,
  lenco: 2,
}

export const headAboveFootOf = (id: VillageNpcId): number => headAboveFootOfLook(VILLAGE_NPCS[id].look)

export const headAboveFootOfLook = (look: CharacterLook): number => {
  const hat = Math.max(0, ...look.wearing.map((worn) => NPC_HAT_CROWN[worn.item] ?? 0))
  return NPC_HEAD_ABOVE_FOOT[look.body] + hat
}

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
/** Tio Cedinho is at work on this player's farm: what the carpentry and his house answer to a tap. */
export const TIO_ON_JOB_NOTE = { text: 'Tio Cedinho está na sua obra', icon: 'tora' } as const
/** The village's hanging signs. Cord length, nail and inset from the plank corners in world pixels. */
export const HANGING_PLAQUE = {
  drop: 14,
  inset: 10,
  twine: 0x30140f, // @contorno
  twineWidth: 2,
  cord: 0xc89a4a, // @palha
  nail: 0x5a4c4c, // @ferro
  nailSize: 4,
  textNudgeY: 1,
} as const
/** Nail offsets from the NPC's shop or home spawn (world px). Each door sits differently on its façade. */
export const CLOSED_PLAQUE_NAIL: Readonly<Partial<Record<VillageNpcId, { x: number; y: number }>>> = {
  lurdinha: { x: 32, y: -96 },
  cida: { x: -3, y: -84 },
  cedinho: { x: 10, y: -110 }, // on the porch beam, between the two lights
  ana: { x: 11, y: -106 },
  guilherme: { x: 38, y: -70 }, // under the horseshoe over the stable's door
}
export const CLOSED_PLAQUE_TEXT = 'Fechado'

/** Tia Lurdinha's stall timings and look (#134). */
export const STALL_FEEL = {
  /** Hold a seed slot this long to buy a batch of 10 (ms). */
  longPressMs: 400,
  bulkBuyQty: 10,
  /** Footer price blinks red twice on insufficient réis. */
  priceBlinkCount: 2,
  priceBlinkMs: 120,
  priceBlinkColour: 0xc93b2b,
  /** The coin beside it takes a light red tint, so it keeps its shine and still reads as a coin (critic, #350). */
  coinBlinkTint: 0xff9480,
} as const

export const STALL_TEXT = {
  sellTab: 'Vender',
  seedsTab: 'Comprar',
  emptySell: 'Nada para vender',
  emptySeeds: 'Sem sementes',
  missingReis: (shortBy: number) => `Faltam ${shortBy} réis`,
  closed: 'Banca fechada',
} as const

/** Actions besides walking. Leave space between Ana's two captions. */
export const NPC_ACTIONS: Partial<Record<VillageNpcId, readonly ActionId[]>> = {
  ana: [ACTION.tip, ACTION.talk, ACTION.fishingShop],
  patricia: [ACTION.talk, ACTION.animalShop],
  lurdinha: [ACTION.talk, ACTION.stallSell, ACTION.stallSeeds],
  cida: [ACTION.talk, ACTION.forge],
  cedinho: [ACTION.forecast, ACTION.talk, ACTION.repairs],
  guilherme: [ACTION.talk, ACTION.stable],
}

/**
 * The way to the Morro in Vila do Sino (Lucas 2026-12-25): the edge pin with a tree, pointing at the end of the forest
 * road.
 */
export const FOREST_PIN = {
  icon: 'bioma-mata',
  ...ROAD_END_PIN,
} as const

/**
 * The way out to the trail in Vila do Sino (Lucas 2026-12-26): the edge pin with the map of the travel bubble, pointing
 * at the end of the road to the farms.
 */
export const TRAIL_PIN = {
  icon: 'mapa',
  ...ROAD_END_PIN,
} as const
