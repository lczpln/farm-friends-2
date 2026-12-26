import { VILLAGE_NPCS, atDensity, type CharacterLook, type VillageNpcId } from '@ff2/shared'
import { ACTION, type ActionId } from './interaction'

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
/**
 * The "Fechado" plank hung on a closed door (critic 2026-12-11): its nail this high over the door's ground spot, the
 * plank `drop` under the nail, the twine from the nail to `inset` in from its top corners (world px).
 */
export const CLOSED_PLAQUE = {
  nailAboveDoor: 104,
  drop: 14,
  inset: 10,
  twine: 0x30140f, // @contorno
  twineWidth: 2,
  cord: 0xc89a4a, // @palha
  nail: 0x5a4c4c, // @ferro
  nailSize: 4,
  textNudgeY: 1,
} as const
/** Where a home's door is off its villager's `casa` spot (world px, x only): the spot sits on the free lane beside it. */
export const CLOSED_PLAQUE_DOOR_X: Readonly<Partial<Record<VillageNpcId, number>>> = { lurdinha: 64 }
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
}

/**
 * The way to the Morro in Vila do Sino (Lucas 2026-12-25): the edge pin with a tree, pointing at the end of the forest
 * road. The road's mouth around the middle of its door (world px): the pin shows once none of it is on the screen.
 */
export const FOREST_PIN = {
  icon: 'bioma-mata',
  halfWidth: atDensity(24),
  height: atDensity(12),
  /** A tap leaves the road's end this far down the view (share of its height): the road shows, not the black past the map. */
  endDownView: 2 / 3,
} as const
