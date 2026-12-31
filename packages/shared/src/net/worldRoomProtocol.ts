import type { MachineId } from '../constants/machines'
import type { FishingGearRefusal } from '../fishing/gear'
import type { EatCommand } from '../commands/farmCommand'
import type { XpGain } from '../commands/runFarmCommand'
import type { PlaceRefusal } from '../commands/placeRules'
import type { DonationAmount } from '../constants/donation'
import type { DecorationId, DecorationRefusal } from '../decoration'
import type { PlannedBuildId } from '../constants/construction'
import type { RepairId } from '../constants/repairs'
import type { ForgeTool } from '../constants/tools'
import type { FarmRefusal } from '../farming/plots'
import type { Vec2 } from '../iso/vector'
import type { MapId } from '../maps/mapIds'
import type { FORGE_LINES } from '../mine/forgeEcho'
import type { AnimalKind, AnimalRefusal, HenRefusal, SpotBuyer } from '../village/stall'
import type { ItemStack, PlayerDoc } from '../player/PlayerDoc'
import type { OrderRefusal } from '../village/orders'
import type { ForgeRefusal } from '../village/forge'
import type { REPAIR_REFUSAL, RepairRefusal } from '../repairs/repairs'
import type { SmeltPlace, SmeltRefusal } from '../village/smelt'

/**
 * Moving between maps (M4): the farm gate leads to Vila do Sino and back. The server decides: the client asks to go
 * through a door, the room checks the player stands at it, writes where they arrive into their doc, and answers.
 * Only then does the client leave one room and join the other.
 */

/** The village's room type; one village for everyone, split into copies of at most PLAYER_GROUP_MAX. */
export const VILLAGE_ROOM_NAME = 'village'
/** HTTP route that hands out a seat in a copy of the village with room (the session cookie says who). */
export const VILLAGE_ROOM_JOIN_PATH = '/api/rooms/village'

/** Local area changes stay in the farm room. A recovered seat has coordinates but no new spawn. */
export interface EnterReply {
  arrivals?: { kind: 'vaca' | 'cabra'; stall: number }[]
  spawn?: string
  area: string
  x: number
  y: number
  refused: boolean
}
export interface Knocked {
  door: string
  sessionId: string
  visitor: string
  owner: string
}
export const TRAVEL_MSG = {
  knock: 'knock',
  knocked: 'knocked',
  /** client -> server: use a local door without changing rooms. */
  enter: 'enter',
  entered: 'entered',
  /** client -> server: let me go through this door. */
  travel: 'travel',
  /** server -> client: the answer; when allowed, the doc already says the player is on the other map. */
  traveled: 'traveled',
} as const

export interface TravelRequest {
  door: string
}

export interface TravelReply {
  door: string
  /** The map the player is now on, or null when refused (not at the door). */
  mapId: MapId | null
  /** A friend's gate on the trail (#337): the farm to visit, whose seat the client asks for next. */
  visit?: string
  /** A gate on the trail whose owner is no friend, so only a friend request (Lucas 2026-12-18). */
  notFriend?: true
}

/**
 * A room join route answers this instead of a seat when the player's doc says they are on another map (they left
 * the game in the village, say): the client opens that map instead. A normal answer, not an error.
 */
export interface OnOtherMapReply {
  onMap: MapId
}

export function isOnOtherMapReply(value: unknown): value is OnOtherMapReply {
  return typeof value === 'object' && value !== null && 'onMap' in value && typeof value.onMap === 'string'
}

/** The village's people (stage 4): talking to one and trading at Tia Lurdinha's stall. */
export const VILLAGE_MSG = {
  heardFountain: 'heard-fountain',
  inspectFountain: 'inspect-fountain',
  sawBow: 'saw-bandstand-bow',
  landmarksReady: 'landmarks-ready',
  restorations: 'restorations',
  bell: 'bell',
  /** client -> server: talk to this NPC (the player walked up to them). */
  talk: 'npc-talk',
  /** server -> client: what they said, or why not. */
  said: 'npc-said',
  /** client -> server: ask Ana, beside her, how the week's championship goes (#930). */
  askChampionship: 'ask-championship',
  /** server -> client: `ChampionshipReply`, or null when none is on. */
  championship: 'championship',
  /** client -> server: sell stacks on the spot to Tia Lurdinha or Ana (50% of Danilo's price). */
  stallSell: 'stall-sell',
  orderFishingGear: 'order-fishing-gear',
  buyFishingGear: 'buy-fishing-gear',
  buyAnimal: 'comprarAnimal',
  animalResult: 'animal-result',
  /** Hen-only clients still get the original response. */
  buyHen: 'buy-hen',
  henResult: 'hen-result',
  /** client -> server: buy seeds at Tia Lurdinha's stall by day. */
  stallBuy: 'stall-buy',
  /** client -> server: buy ready feed at Patricia’s stall. */
  buyFeed: 'buy-feed',
  /** server -> client: updated doc after a stall sale or purchase, plus any refusal. */
  stallResult: 'stall-result',
  /** client -> server: give réis at the chapel's donation box (#174), any hour. */
  donate: 'donate',
  /** server -> client: the doc after the donation and the village's total, or why not. */
  donated: 'donated',
  /** client -> server: open the chapel's Golden Book (#175), from the donation paper. */
  readGoldenBook: 'read-golden-book',
  /** server -> client: the book's first lines and the player's own place in it. */
  goldenBook: 'golden-book',
  /** client -> server: open the order board on the mural (#194): today's orders, drawn on the first read after 05:00. */
  readOrders: 'read-orders',
  /** client -> server: deliver one of today's orders (`DeliverOrderRequest`), any hour, standing by the mural. */
  deliverOrder: 'deliver-order',
  /** server -> client: the doc with today's orders, after a read or a delivery (`OrdersReply`). */
  orders: 'orders',
  /** client -> server: take a tool up one tier at Dona Cida's forge by day (#170). */
  forgeUpgrade: 'forge-upgrade',
  comprarReceita: 'comprarReceita',
  recipeResult: 'recipe-result',
  /** client -> server: order a tool's next tier on the board at the forge door, any hour (#171); Danilo brings it. */
  forgeOrder: 'forge-order',
  /** server -> client: the doc after the upgrade or the order, or why not. */
  forgeResult: 'forge-result',
  /** client -> server: leave ore to smelt (#173), by day at Dona Cida's anvil or any hour on the board at her door. */
  forgeSmelt: 'forge-smelt',
  /** server -> client: the doc after the ore was left, or why not. */
  smeltResult: 'smelt-result',
  /** client -> server: order something else Dona Cida makes (`FORGE_CRAFTS`), at her anvil by day or on the board. */
  forgeCraft: 'forge-craft',
  /** server -> client: the doc after it was ordered, or why not. */
  craftResult: 'craft-result',
  /** client -> server: buy a piece of decoration from Tio Cedinho at the carpentry (#280). */
  buyDecoration: 'buy-decoration',
  buyFairPiece: 'buy-fair-piece',
  buySapling: 'buy-sapling',
  saplingResult: 'sapling-result',
  fairResult: 'fair-result',
  /** server -> client: the doc after the purchase, or why it was refused. */
  decorationResult: 'decoration-result',
  /** client -> server: order a repair's next level from Tio Cedinho at the carpentry, by day beside him (#273, #446). */
  orderRepair: 'order-repair',
  /** server -> client: the doc after the order (paid, his job started) and his line, or why not. */
  repairResult: 'repair-result',
  /** client -> server: order a work that takes a place on the farm, shown to Tio from the village (Lucas 2026-12-31). */
  orderBuild: 'order-build',
  /** server -> client: as `repairResult`. */
  buildResult: 'build-result',
} as const

export interface NpcTalkRequest {
  npc: string
  /** Only Ana offers a fishing tip instead of conversation. */
  tip?: boolean
  forecast?: boolean
}

export interface NpcSaidReply extends NpcTalkRequest {
  cidaMemory?: keyof typeof FORGE_LINES
  pandoraEnding?: true
  cedinhoRehearsal?: true
  dogClue?: true
  fountain?: 'hint' | 'ending'
  prediction?: string
  primeiraLata?: boolean
  doc?: PlayerDoc
  /** Index into ANA_TIPS for a tip, otherwise NPC_LINES; `asleep` while they are in for the night; `far` when the player is out of reach. */
  line: number | 'asleep' | 'far'
}

export interface StallSellRequest {
  /** Who buys: the player must be beside them. */
  to: SpotBuyer
  items: ItemStack[]
}

export interface BuyFeedRequest {
  qty: number
}

export interface StallBuyRequest {
  seedId: string
  qty: number
}

export interface EquipFishingGearRequest {
  itemId: string
}
export interface BuyFishingGearRequest extends EquipFishingGearRequest {
  qty: number
}
export interface FishingGearReply extends BuyFishingGearRequest {
  action: 'buy' | 'equip' | 'order'
  doc: PlayerDoc
  serverTime: number
  refusal?: FishingGearRefusal
}

export type EatRequest = Omit<EatCommand, 'type'>
export interface EatReply {
  doc: PlayerDoc
  refusal?: FarmRefusal
}

export interface BuyAnimalRequest {
  kind: AnimalKind
}

export interface AnimalResultReply extends BuyAnimalRequest {
  doc: PlayerDoc
  refusal?: AnimalRefusal
}

export interface HenResultReply {
  doc: PlayerDoc
  refusal?: HenRefusal
}

export interface StallResultReply {
  action: 'sell' | 'buy'
  doc: PlayerDoc
  serverTime: number
  reis?: number
  itemId?: string
  qty?: number
  refusal?: FarmRefusal
}

export interface DonateRequest {
  amount: DonationAmount
}

export interface DonatedReply {
  amount: DonationAmount
  doc: PlayerDoc
  serverTime: number
  /** Réis the whole village gave, all time (also in the room state's `donated`). */
  villageDonated: number
  /** `too-far` away from the box, or the purse is short. */
  refusal?: FarmRefusal | PlaceRefusal
  /** The Golden Book tier this gift wrote the player's name at (#175); absent when no new tier was reached. */
  goldenTier?: number
}

export interface DeliverOrderRequest {
  /** The order's place on today's board. */
  index: number
}

export interface OrdersReply {
  /** The player's doc, its `orders` settled to today. */
  doc: PlayerDoc
  serverTime: number
  /**
   * A delivery: which order, what it paid, the Nível XP it gave and the NPC's line (an index into ORDER_LINES), or why not. While the
   * village is closed the NPC sleeps, and Tio Cedinho may be at work on the player's farm: `note` is true and the line is a note left on the mural (ORDER_NOTES).
   */
  delivered?: { index: number; reis: number; xpGain: XpGain; line: number; note: boolean }
  refusal?: OrderRefusal | PlaceRefusal
}

/** A line of the Golden Book as read: the name and the tier (#175). */
export interface GoldenBookLine {
  name: string
  tier: number
}

export interface GoldenBookReply {
  /** The book's first lines, highest tier first (GOLDEN_BOOK.shownLines at most). */
  lines: GoldenBookLine[]
  /** Where the reader stands in it (1 = first), or null when their name is not written yet. */
  own: { place: number; tier: number } | null
  /** Lines in the whole book. */
  total: number
}

export interface BuyRecipeRequest {
  machine: MachineId
}
export interface RecipeResultReply extends BuyRecipeRequest {
  doc: PlayerDoc
  serverTime: number
  refusal?: ForgeRefusal
}

/** Sent as both `forgeUpgrade` and `forgeOrder`. */
export interface ForgeUpgradeRequest {
  tool: ForgeTool
}

export type ForgeRequestKind = 'upgrade' | 'order'

export interface ForgeResultReply {
  tool: ForgeTool
  /** What was asked: forged at her anvil, or ordered on the board for midnight (#171). */
  kind: ForgeRequestKind
  /** The tool's tier after the answer. */
  tier: number
  doc: PlayerDoc
  serverTime: number
  refusal?: ForgeRefusal
}

export interface SmeltRequest {
  /** The ore's item id. */
  ore: string
  /** Bars to smelt (2 ores each). */
  bars: number
  /** At Dona Cida's anvil by day, or on the board at her door. */
  at: SmeltPlace['kind']
}

export interface SmeltResultReply extends SmeltRequest {
  doc: PlayerDoc
  serverTime: number
  refusal?: SmeltRefusal
}

export interface CraftRequest {
  itemId: string
  at: SmeltPlace['kind']
}

export interface CraftResultReply extends CraftRequest {
  doc: PlayerDoc
  serverTime: number
  refusal?: ForgeRefusal
}

export interface BuyDecorationRequest {
  id: DecorationId
  /** One piece by default. */
  qty?: number
}

export interface SaplingResultReply {
  id: string
  doc: PlayerDoc
  serverTime: number
  refusal: FarmRefusal | null
}
export interface DecorationResultReply extends BuyDecorationRequest {
  doc: PlayerDoc
  serverTime: number
  refusal?: DecorationRefusal
}

export interface OrderBuildRequest {
  what: PlannedBuildId
  /** Where on the farm (tiles); null for a coop or a barn made bigger where it stands. */
  position: Vec2 | null
}

export interface BuildResultReply {
  what: PlannedBuildId
  doc: PlayerDoc
  serverTime: number
  /** Taken: the index of Tio's line for a job taken (CARPENTRY_LINES.taken), drawn with the server's dice. */
  line?: number
  /** Not taken: why, `away` when the player is not beside Tio by day. */
  refusal?: FarmRefusal | typeof REPAIR_REFUSAL.away
}

export interface OrderRepairRequest {
  repair: RepairId
}

export interface RepairResultReply {
  repair: RepairId
  doc: PlayerDoc
  serverTime: number
  /** Taken: the index of Tio's line for a job taken (CARPENTRY_LINES.taken), drawn with the server's dice. */
  line?: number
  refusal?: RepairRefusal
}

/** An NPC in the village room's state: drawn like a player (same fields), plus whether they are out of doors. */
export interface NpcView {
  name: string
  /** CharacterLook as JSON. */
  look: string
  x: number
  y: number
  facing: string
  moving: boolean
  /** False while they are inside their home (night): not drawn. */
  outside: boolean
}
