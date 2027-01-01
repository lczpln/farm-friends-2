/**
 * The player document: everything about one player's game, kept in memory on the server (the truth) and stored
 * as one JSONB value in Postgres (`player_docs.doc`), flushed every few seconds. The client keeps the same shape
 * for prediction only (the game is online only: the browser saves nothing).
 *
 * Format rules:
 * - Times are epoch milliseconds (cheap to compare, no timezone in JSON).
 * - Plain JSON only (no Map, Set, Date, undefined): the doc must survive JSON round trips unchanged.
 * - Any change of shape bumps PLAYER_DOC_VERSION and adds a step in upgradePlayerDoc.ts.
 * - Fields marked "provisional" follow design that is still open; their shape may change through a migration.
 */
import type { CausoId } from '../causoMemories'
import type { Biome, CharacterLook } from '../account'
import type { BarnAnimalKind, BarnSize } from '../constants/barn'
import type { DishId } from '../constants/dishes'
import type { OvenProduct } from '../constants/oven'
import type { StoveProduct } from '../constants/stove'
import type { MachineId } from '../constants/machines'
import type { PlannedBuildId } from '../constants/construction'
import type { BuildId } from '../constants/builds'
import type { RepairId } from '../constants/repairs'
import type { ForgeTool } from '../constants/tools'
import type { HorseId } from '../constants/horses'
import type { Facing } from '../iso/facing'
import type { Vec2 } from '../iso/vector'
import type { GrowthHour } from '../seasons/weatherGrowth'
import type { InteriorId, MapId } from '../maps/mapIds'
import type { TourStep } from '../tour/firstDayTour'
import type { ChampionshipNews, PendingChampionshipLetter } from '../mail/championshipLetter'
import type { LetterKind, UnlockId } from '../mail/letters'
import type { TheftScene } from '../village/theftLetters'
import type { VillageNpcId } from '../village/villageNpcs'

export const PLAYER_DOC_VERSION = 50

/** Epoch milliseconds. */
export type EpochMs = number
/** A player's id is their auth user id. */
export type PlayerId = string
/** Harvest quality tier, 0 (plain) to QUALITY_TIERS - 1. */
export type Quality = number

export interface PlayerDoc {
  v: typeof PLAYER_DOC_VERSION
  id: PlayerId
  createdAt: EpochMs
  /** Body, skin and worn outfit (paperdoll layers). */
  look: CharacterLook
  farm: FarmInfo
  /** Where the character was when they left; sleeping in bed is in `energy.sleep`. */
  location: Location
  /** Time of entry is saved so a flood during a disconnect cannot be skipped at the next low tide. */
  brejoEnteredAt?: EpochMs
  /** Personal respawn times by permanent node id. */
  brejoGathered?: Record<number, EpochMs>
  /** A v43 receipt without pending has already been paid at the flood. */
  rescue?: { charge: number; fromRiver?: boolean; pending?: true }
  /** The Brasília day (`brazilDay`) of the last acupuncture session (#880); absent before the first one. */
  acupunctureDay?: number
  progress: LevelProgress
  wallet: Wallet
  energy: EnergyState
  /** When the belly is empty again: how full it is now comes from the time left (`satietyAt`). */
  satisfiedUntil: EpochMs
  /** What to show beside the energy bar until the belly is empty. */
  lastMeal: DishId | null
  /** REPUTATION_MIN (Malandro) to REPUTATION_MAX (Gente Boa) as of `reputationDay`; read it with `reputationOf`. */
  reputation: number
  /** The Brasília day (`brazilDay`) `reputation` was last written (version 35, #646): the drift counts from it. */
  reputationDay: number
  /** The Bolsa: at most `INVENTORY.bagSlots` slots of up to `INVENTORY.stackMax` units (#410, inventory/bag.ts). */
  inventory: ItemStack[]
  /** The Baú beside the farmhouse door (version 21, #410): the Bolsa's rules, `chestSlotsOf` slots. */
  chest: ItemStack[]
  /** How many of the Baú's steps (`CHEST_STEPS`) were paid (version 37, #409). */
  chestLevel: number
  /** The shipping box on the farm: collected and paid at every Brazil midnight (Lucas, 2026-12-06). */
  shipping: ShippingBox
  /** Tool tiers and the watering can's water (economy-balance.md: no durability, tiers). */
  tools: ToolsState
  /** The fenced garden's current size inside the field (starts 4x4, grows via paid steps every 5 levels). */
  garden: GardenSize
  /** Farm tiles the player changed, keyed by tileKey(x, y); untouched tiles come from the map. */
  tiles: Record<string, FarmTile>
  /** Interior coordinates, separate from the outdoor garden. Empty until the first plot is worked. */
  estufa?: Record<string, FarmTile>
  /**
   * The farm's wild things the player cut (weeds, trees, stumps), keyed by the map piece id; a piece with no entry
   * stands as the map has it (version 3, wilds/wilds.ts).
   */
  wilds: Record<string, WildState>
  /** Brasília evening of the last werewolf crossing granted by the server, or null before the first. */
  werewolfSeen: number | null
  /** Rocks and weeds that grow by themselves on free grass (version 6, #147): the hours drawn so far. */
  wildGrowth: WildGrowth
  /** Where rocks broke in the last day (version 38): the ground still shows it, wilds/rockMarks.ts. */
  rockMarks: RockMark[]
  /** The level reached of each repair of the uncle's farm (version 24, #271); absent = still broken. */
  repairs: Partial<Record<RepairId, number>>
  /** Absent until the owner names the dog. Travels with its house. */
  dogName?: string
  /** Tio Cedinho's jobs under way (version 23, #242): done by the clock, never by a timer. One at a time. */
  builds: Build[]
  /** Finished sites awaiting their owner on the farm, oldest first. */
  buildDeliveries?: Build[]
  /** Unused since a work's place is chosen from the village, where it is paid; kept so older docs need no upgrade. */
  buildPlan: PlannedBuildId | null
  /** Permanent recipes learned from Dona Cida. A finished craft stays on the bench until collected. */
  recipes: MachineId[]
  /** The yard's oven and the kitchen's stove (version 49): each cooks its dishes one after the other. */
  cooking: { oven: CookingQueue<OvenProduct>; stove: CookingQueue<StoveProduct> }
  /** Absent on older farms and whenever a workshop is empty. */
  mill?: { quality: number; startedAt: EpochMs; readyAt: EpochMs }
  nursery?: { sapling: string; startedAt: EpochMs; readyAt: EpochMs }
  bench: { machine: MachineId; startedAt: EpochMs; readyAt: EpochMs } | null
  /** Unused since every farm is on the trail (#671); kept so older docs need no upgrade (version 25, #337). */
  trail: TrailSuggestions
  steal: StealLedger
  /** The good luck powder thrown and received (version 47, #359). */
  luck: LuckLedger
  story: StoryProgress
  /** Players whose voice this player muted for themselves (version 34, #662), oldest first. */
  voiceMutes: PlayerId[]
  /** NPC letters, oldest first. Read letters stay here until all attachments are claimed. */
  mailbox: Letter[]
  /** What NPCs have to tell, waiting for Danilo's next midnight round (version 13, #289; queued by #290). */
  pendingLetters: PendingLetter[]
  /** The line in the water and the fisher's album (version 2). */
  fishing: FishingState
  /** The mine rocks this player hit today (version 7, #179): each player breaks each rock once a day. */
  mine: MineDayState
  /**
   * When the player first read Dona Cida's letter that opens the mine (version 27, #184); null until then. The mouth in
   * the village stays boarded while it is null, and it stays open once set, even after the letter leaves the mailbox.
   */
  mineOpenedAt: EpochMs | null
  /** Tia Lurdinha's seed crate at the gate (version 8, #135): the seeds of the day and what is left of each. */
  seedCrate: SeedCrateState
  /** Tio Cedinho's first-day tour (version 9, #137): the step on show, or `fim` once done or skipped. */
  tour: TourState
  /** The chicken coop (version 10, #228): its hens, their feeders and nests, and the silo. */
  coop: CoopState
  /** The barn (version 11, #241): its cows and goats, their troughs and milk. */
  barn: BarnState
  /**
   * The Brasília day (`brazilDay`) of the last night meal settled for every animal, coop and barn alike (version 11,
   * moved from the coop); 0 until a built coop or barn is first seen.
   */
  mealDay: number
  /** The next weather history row (a game hour, `weatherHourOf`) the plots' water has not felt yet (version 22, #302); 0 = never settled. */
  soilHour: number
  /** The weather the plots' crops grow in now, from the last row felt until the next (`farmGrowth`); missing = the biome's table. */
  growthHour?: GrowthHour
  /** Most recent 05:00 Brasília processed by the bica. */
  bicaWateredAt?: EpochMs
  /** Where the owner put the farm's pieces (version 12, #257): moved map pieces and pieces the map does not have. */
  layout: FarmLayout
  /** Réis this player gave at the chapel's donation box, all time (version 13, #174); the Livro de Ouro reads it. */
  donated: number
  /** How many shared landmarks this farmer has already been told about. */
  villageRestorationsSeen: number
  /** Gifts this player sent to friends (version 15, #195): today's count, for the daily cap. */
  gifts: GiftLedger
  /** Tools ordered on the board at Dona Cida's forge door (version 16, #171) and ore left to smelt: paid, waiting for 05:00. */
  forge: ForgeOrders
  /** Today's orders on the village board (version 17, #194): drawn when first read after 05:00 Brasília. */
  orders: OrderBoard
  /** The stall before the farm's gate on the trail, and what this player bought at others' (version 39, #756). */
  stall: StallState
  /** The horses bought from Guilherme and where the one out of his stable is (version 45, #888). */
  horses: HorsesState
}

/** Read and change it through `horses/horses.ts`. */
export interface HorsesState {
  /** In the order they were bought. */
  owned: HorseId[]
  /** The one horse out of the stable: `at` is where it waits, null while the player rides it. */
  out: { horse: HorseId; at: HorsePlace | null } | null
}

/** Where a horse waits, kept as a farmer's own place is. */
export interface HorsePlace extends Omit<Location, 'spawn'> {
  facing: Facing
  /** Its owner's name, which the doc has nowhere else: whoever walks by reads whose horse it is. */
  owner: string
  /** It was called here and came by itself: when, and whether out of the stable. Who sees it then sees it running up. */
  came?: { at: EpochMs; fromStable: boolean }
}

/** Read it through `commands/cookingQueue.ts`. */
export interface CookingQueue<Product extends DishId> {
  /** How many of its steps (`COOKING_STEPS`) were paid. */
  level: number
  /** In the order they went in; a finished one keeps its place until taken. */
  dishes: CookingDish<Product>[]
}

/** A dish on the fire, waiting for it with its times already known, or done and waiting to be taken. */
export interface CookingDish<Product extends DishId> {
  product: Product
  quality: Quality
  startedAt: EpochMs
  readyAt: EpochMs
}

/** A stall (stall/stall.ts). */
export interface StallState {
  /** One entry per slot, always `STALL.slots` of them, so an item keeps its place; null = free. */
  slots: (StallSlot | null)[]
  /** Réis earned today over Danilo's prices, for the seller's daily cap (the count is réis). */
  profitToday: DailyCount
  /** Units this player bought today at every stall. */
  boughtToday: DailyCount
  /** The same per stall, by its farm's name, which is how the trail names a stall. */
  boughtFrom: Record<string, DailyCount>
}

/** One stack for sale; what sold of it waits here as réis until the owner collects them. */
export interface StallSlot {
  itemId: string
  quality: Quality
  /** Units still for sale; 0 = sold out, waiting to be collected. */
  qty: number
  /** Réis asked for one. */
  price: number
  /** Units sold and not collected yet: `sold * price` réis wait. */
  sold: number
}

/** Orders at the forge, waiting for the mail of the next 05:00: tools from the board (#171), smelting (#173) and crafts. */
export interface ForgeOrders {
  /** One open order per tool, paid when placed. */
  orders: ForgeOrder[]
  /** Ore left with Dona Cida to smelt (version 18, #173): bars waiting for the next 05:00 Brasília. */
  smelts: SmeltOrder[]
  /** What Dona Cida makes besides tools (`FORGE_CRAFTS`), paid when ordered. */
  crafts: CraftOrder[]
}

export interface CraftOrder {
  itemId: string
  qty: number
  /** The `parcelDay` it was ordered. */
  day: number
}

/** Bars of one kind smelting at the forge (#173). */
export interface SmeltOrder {
  /** The bar's item id. */
  itemId: string
  qty: number
  /** The `parcelDay` the ore was left: the bars come in the mailbox when it turns. */
  day: number
}

export interface ForgeOrder {
  tool: ForgeTool
  /** The tier the tool comes up to. */
  tier: number
  /** The `parcelDay` it was ordered: it comes in the mailbox when it turns. */
  day: number
}

/** Gifts sent (#195). */
export interface WaitingGift {
  id: string
  fromId: PlayerId
  fromName: string
  itemId: string
  quality: number
  qty: number
  sentAt: EpochMs
  toldAt: EpochMs | null
}

export interface GiftLedger {
  waiting: WaitingGift[]
  sentToday: DailyCount
  /** Friends whose gift already gave reputation on that Brasília day (version 35, #646). */
  creditedToday: { day: number; ids: PlayerId[] }
}

/** The player's orders of one board day (#194, village/orders.ts). */
export interface OrderBoard {
  /** The board day they were drawn on (`orderDay`); 0 before the first draw. */
  day: number
  list: VillageOrder[]
}

/** One NPC's order: how many of one item, what it pays, and whether it was delivered. */
export interface VillageOrder {
  /** The OrderNpc asking. */
  npc: string
  itemId: string
  qty: number
  /** Réis paid on delivery. */
  pay: number
  done: boolean
  /** A rare seed's item id given on delivery besides the pay (#196: wood, stone, ore and fish orders), or null. */
  extra: string | null
}

export type GardenId = 'first' | 'second'

/**
 * The farm's layout (#257, edit mode #209). A map piece with no `moved` entry stands where the map puts it. Read
 * positions only through `layout/` (piecePosition, withLayout), never from the map alone.
 */
export interface FarmLayout {
  /** The decoration fence the owner laid; absent when there is none. */
  fence?: FenceRun[]
  /** The original garden stays in its legacy slots. Absence means the second was never ordered. */
  secondGarden?: { u: number; v: number; size?: GardenSize; bica: number; bicaWateredAt?: EpochMs; building?: boolean }
  /** Biome edge object ids omitted to preserve the previous layout (#588). */
  hiddenScenery?: number[]
  /** The foot (tiles) of each map piece the owner moved, by its Tiled object id. */
  moved: Record<number, Vec2>
  /** Pieces that are not in the map: buildings Tio Cedinho builds and machines (#242, #244, #260). */
  placed: PlacedPiece[]
  /** The id the next placed piece takes (`PLACED_PIECE_FIRST_ID` and up, never reused). */
  nextPlacedId: number
}

/** A run of the decoration fence: one tile along `dir` from the cell corner (u, v). Read it through `layout/fences`. */
export interface FenceRun {
  u: number
  v: number
  dir: 'u' | 'v'
  /** The gate, which opens for whoever comes. */
  gate?: true
}

/** What a machine of `PROCESSORS` is at: the item that went in and its stars (version 50, #955). */
export interface MachineBatch {
  itemId: string
  tier: Quality
  startedAt: EpochMs
  readyAt: EpochMs
}

/** A piece the map does not have, standing where the owner put it. */
export interface PlacedPiece {
  /** Processing belongs to this placement, not the workbench that crafted the machine. */
  batch?: MachineBatch | null
  grind?: { readyAt: EpochMs } | null
  /** `PLACED_PIECE_FIRST_ID` and up: apart from Tiled ids and from things that grew (#147). */
  id: number
  /** Its frame in the pieces atlas (its footprint comes from the pieces tileset). */
  frame: string
  /** The map it stands on (a farm, or an interior once those exist). */
  map: MapId
  /** Its foot, in tiles. */
  position: Vec2
}

/** The chicken coop (#228); size 0 = not built yet. */
export interface CoopState {
  size: 0 | 4 | 8 | 12
  hens: Hen[]
  silo: { built: boolean; portions: number }
}

/** A hen owns one feeder slot and one nest. */
export interface Hen {
  id: number
  /** Portions in her feeder slot (0 or 1). */
  slot: number
  /** Nights in a row she ate. */
  streak: number
  /** The quality tier of the egg in her nest, or null when empty. */
  nest: Quality | null
}

/** The barn (#241); size 0 = not built yet. The number of stalls caps the animals. */
export interface BarnState {
  size: BarnSize
  animals: BarnAnimal[]
}

/** A cow or goat owns one stall and its trough slot. */
export interface BarnAnimal {
  id: number
  kind: BarnAnimalKind
  /** Bought at Patricia’s stall. Cleared on the owner’s first visit inside the barn (#245). */
  arrivalCall?: true
  /** Her stall (0 to size - 1). */
  stall: number
  /** Portions in her trough slot (0 or 1). */
  slot: number
  /** Nights in a row she ate. */
  streak: number
  /** The quality tier of the milk waiting to be milked, or null when none. */
  milk: Quality | null
}

/** Where the player is in Tio Cedinho's first-day tour (tour/firstDayTour.ts). */
export interface TourState {
  step: TourStep
}

/**
 * The seeds of the day in the crate (#135): drawn at the first settle of each Brasília day (farming/seedCrate.ts); the
 * basic seeds are always there and not kept here.
 */
export interface SeedCrateState {
  /** The Brasília day (`brazilDay`) of the draw; 0 before the first. */
  day: number
  /** Units left of each seed of the day, by seed id. */
  stock: Record<string, number>
}

/**
 * A Lavra's rocks are the same for everyone on a floor; the blows and the ore are each player's own (docs/design/mine.md,
 * decided 2026-12-15): a rock this player broke stays broken for them only, until the rocks are drawn again at 05:00.
 */
export interface MineDayState {
  /** The mine day (`mineDay`) these hits belong to; hits of an older day are gone. */
  day: number
  /** Blows this player gave each rock that day, by `mineRockKey(floor, rockId)`; BROKEN_ROCK_HITS once it broke. */
  hits: Record<string, number>
  /** The floor (1 to 30) the player is on, or was last on, in the mine (version 26, #183): the passage stair takes them down. */
  floor: number
  /** The deepest floor the player ever reached (version 27, #184): the cart stops only at floors up to it. */
  deepest: number
}

export interface FarmInfo {
  name: string
  /** Drawn at random once, never changes. */
  biome: Biome
  /** Fixed in-game world coordinate, inside the biome's block of the world map (never the player's real location). */
  world: WorldPoint
  /**
   * The world layout (`WORLD_VERSION`) the point was placed under; absent = before the drawn world map. A farm of an
   * older layout outside its biome's block is placed again once at boot (#299).
   */
  worldVersion?: number
}

/** The fenced garden's current size inside the field (columns along u+, rows along v+). */
export interface GardenSize {
  cols: number
  rows: number
}

/** Suggested neighbours the trail once showed for a day (#337). Unused since every farm is on it (#671). */
export interface TrailSuggestions {
  /** The Brasília day (`brazilDay`) of the picks; 0 before the first. */
  day: number
  /** The picked farms' owners, best first. */
  ids: PlayerId[]
}

/** A point on the world map (shared `world/`), in km from the grid's north-west corner (x east, y south). */
export interface WorldPoint {
  x: number
  y: number
}

export interface Location {
  mapId: string
  /** Ground position in tile units. */
  x: number
  y: number
  /**
   * A named spawn still to resolve: maps built at run time (the trail, #337) have no fixed spawn points, so a door
   * into one names the spawn and the map's room turns it into x, y when the farmer arrives.
   */
  spawn?: string
  /**
   * On the trail, the gate nearest the farmer and how far along the corridor they stood from it (tiles): new farms
   * move the gates along, and the farmer comes back to the same place among them (#671).
   */
  byGate?: { farm: string; du: number }
}

export interface LevelProgress {
  /** Farm Nível, 1-40+. */
  level: number
  /** XP inside the current level. */
  xp: number
  /** Rested XP pool filled while away (crops-balance.md, decided by Lucas 2026-12-06): doubles harvest XP. */
  restedXp: number
  /** When the game last saw the player playing, their farmer awake (rested XP counts the time away from it). */
  seenAt?: EpochMs
  /** The jar on the porch (version 36, #206): time away that has not joined the pool yet. */
  jar: RestedJar
}

export interface RestedJar {
  /** Hours away waiting in it, 0 when empty: one firefly or butterfly each. */
  hours: number
  /** The farm has already told what the jar does: only its first opening says it (Lucas 2026-12-24). */
  told: boolean
}

export interface Wallet {
  /** Currency "réis" (working name). */
  reis: number
}

export interface EnergyState {
  current: number
  max: number
  /** When `current` was last brought up to date; regeneration is derived from elapsed time. */
  updatedAt: EpochMs
  /** Set while lying in bed (online or logged out in bed); regen is multiplied by the bed tier. */
  sleep: SleepState | null
}

export interface SleepState {
  /** Bed tier index into the bed multipliers (economy doc). */
  bedTier: number
  since: EpochMs
}

export interface ShippingBox {
  items: ItemStack[]
  /** Brazil day (brazilDay) the items went in; the next midnight collects them. */
  day: number
  /** The last collection, for Danilo's note; null before the first. */
  lastPayout: Payout | null
}

/** What Danilo took from the box at a midnight and paid for it (Lucas 2026-12-11). */
export interface Payout {
  /** Brazil day of the midnight it was collected. */
  day: number
  reis: number
  /** What was in the box. */
  items: ItemStack[]
  /** Danilo already showed the owner the payment in person. The receipt can still be unread. */
  paidInPerson?: boolean
  /** The owner closed the detailed receipt. */
  seen: boolean
}

/** Hand tools (economy-balance.md): enxada, regador, machado, picareta, vara; foice cuts tall weeds (version 3). */
export type ToolId = 'enxada' | 'regador' | 'machado' | 'picareta' | 'vara' | 'foice'

export interface ToolsState {
  /** Tier per tool: 0 ferro (bambu for the rod), 1 bronze, 2 prata, 3 ouro (Lucas 2026-12-11). */
  tiers: Record<ToolId, number>
  /** Waterings left in the can; refilled at the well. */
  canCharges: number
}

export interface ItemStack {
  itemId: string
  quality: Quality
  qty: number
}

/** A farm tile the player worked. Growth runs only while the tile is wet (dry pauses, decided). */
/** A wild map piece the player has worked on (wilds/wilds.ts reads it with the time and the farm's tiles). */
export interface WildState {
  /** The atelier frame standing there now (a tree's stump), or null when the ground is clear. */
  stage: string | null
  /** Blows already struck on the standing stage. */
  hits: number
  /** When the map's piece grows back (cut weeds, a stump resprouting), or null when it never does. */
  regrowAt: EpochMs | null
  /** Where this thing stands now, the foot in tiles; null means the map's own spot (version 5, #146). */
  at: WildPlace | null
  /** The tree a planted seed or its stump grows into, when it is not the small one (a big tree's seed, 2026-12-27). */
  tree?: string
}

/**
 * The draw of wild things growing by themselves (#147): every Brasília hour the server rolls what grows. A thing that
 * grew has no map piece: its entry in `wilds` (key `nextId` when it grew) carries its frame as the stage and its place.
 */
export interface WildGrowth {
  /** The last whole hour (epoch hours) already drawn; null until the farm is first seen (nothing is owed before). */
  drawnHour: number | null
  /** The key the next thing that grows takes in `wilds` (above every map piece id). */
  nextId: number
}

/** The turned earth a broken rock left, its foot in tiles. */
export interface RockMark {
  /** The rock's `wilds` key. */
  id: number
  u: number
  v: number
  brokenAt: EpochMs
}

/** A place on the farm map, in tiles (a wild thing's foot). */
export interface WildPlace {
  u: number
  v: number
}

export interface FarmTile {
  tilled: boolean
  /** The tile stays wet until this time (watering or rain); 0 when dry. */
  wetUntil: EpochMs
  /** When the plot was last filled by a watering or rain, so the weather never stretches it past 36 h of that (version 22, #302); missing = 24 h before `wetUntil`. */
  filledAt?: EpochMs
  crop: CropState | null
  /** Provisional: soil gauges (design 6b), numbers still open. */
  soil?: SoilGauges
}

export interface CropState {
  cropId: string
  plantedAt: EpochMs
  /** Growth accumulated up to `checkedAt`, in ms of wet time. */
  grownMs: number
  checkedAt: EpochMs
  /** Time spent dry before ripening, up to `checkedAt` (harvest quality: care). Missing in older saves = 0. */
  dryMs?: number
  /** Wet time spent growing up to `checkedAt` (care); missing in older saves = grownMs. */
  wetMs?: number
  /** Growth gained off season (speed under SLOW_GROWTH_BELOW), within `grownMs` (harvest stars). Missing = 0. */
  slowMs?: number
  /** Units friends took from this ripening (#191): one theft per plot per ripening. Missing = 0. */
  stolen?: number
  /** A friend threw good luck powder on it (#359): it is harvested with stars. */
  lucky?: true
}

/** Provisional (design 6b): the three gauges shown to the player, 0-100 each. */
export interface SoilGauges {
  water: number
  food: { folha: number; raiz: number; fruto: number }
  life: number
}

/** What a job builds: one of Tio's buildings, or one level of a repair (#271). */
export type BuildWhat = BuildId | { repair: RepairId; level: number; garden?: GardenId }

/** A build under way: ready once the server's time reaches `readyAt` (counted in working hours, #242). */
export interface Build {
  /** Counts up per farm; never reused while the list is not empty. */
  id: number
  what: BuildWhat
  /** The foot (tiles) of the scaffold, when the build was placed somewhere; null before placing exists (#209). */
  place: Vec2 | null
  startedAt: EpochMs
  readyAt: EpochMs
  /** The visitors who already helped this job once. */
  helpers: PlayerId[]
  helperNames?: string[]
}

/**
 * A visit to a friend's farm, open from coming in until going out through its gate: a player who leaves the game
 * meanwhile comes back where they stood, and what they stole there waits with it.
 */
export interface TheftVisit {
  ownerId: PlayerId
  farm: string
  /** The building the visitor is in, whose ground `x` and `y` are on; absent outside. */
  area?: InteriorId
  x: number
  y: number
  caught: boolean
  /** Thefts of this visit nobody recovered (version 35, #646): each costs reputation once the thief leaves. */
  thefts: number
  /** The farm's owner was already told on their phone of this visit's good luck powder; absent until then. */
  luckTold?: true
  /** The same, by the notice in the game while the owner was out on the farm. */
  luckNoticed?: true
  /** Earlier units stay out of inventory until the server ends this visit. */
  earlier?: ItemStack[]
  /** Only this unit is still recoverable by the owner. */
  last?: ItemStack & { u: number; v: number; reported: boolean }
}

/** Stealing limits (design 6, decided shape; numbers still open). Day = Brazil calendar day index. */
export interface StealLedger {
  visit?: TheftVisit
  /** Last day caught on each farm, in Brasília. */
  caughtOn?: Record<PlayerId, number>
  /** Last visit that stole from each victim, for the ~6 h per-victim wait. */
  lastStoleFrom: Record<PlayerId, EpochMs>
  /** What this player stole today, for the daily cap per thief. */
  takenToday: DailyCount
  /** The same per farm robbed today, by its owner's id, for the per-farm cap (#651); absent until the first theft. */
  takenFrom?: Record<PlayerId, DailyCount>
  /** What was stolen from this player today, for the per-victim cap shared by all thieves. */
  lostToday: DailyCount
  /** Thefts while the player was away, for Danilo's note on their next entry (version 14, #191); emptied once read. */
  robbed: TheftNote[]
}

/** Danilo reports attempts (#192) separately from the crops actually stolen (#191). */
export type TheftNote = { name: string; qty: number } & (
  | { attempt: true }
  /** `scenes`: how it was on the farm as they took it, for what Danilo writes; absent when there is nothing to tell. */
  | { attempt?: false; itemId: string; scenes?: TheftScene[] }
)

export interface LuckLedger {
  /** Throws on each friend's farm today, by its owner's id. */
  thrown: Record<PlayerId, DailyCount>
  /** Plants of this farm that took it today, from everyone together. */
  received: DailyCount
  /** Who threw it while the player was away or indoors, for Danilo's note as they are next out on the farm (version 48); emptied once read. */
  whileAway: LuckNote[]
}

/** One friend's powder while the owner was away: how many plants, and what Danilo saw of it. */
export interface LuckNote {
  name: string
  qty: number
  scenes?: TheftScene[]
}

export interface DailyCount {
  day: number
  count: number
}

export interface StoryProgress {
  /** Follows a struck player across rooms, reconnects and server restarts. */
  lastLightningAt?: EpochMs
  /** The name the dog carried to the porch, from the owner's seat. */
  dogPlaque?: string
  /** Only newly earned pages wait for a first reading. Pre-album saves start with no badges. */
  unreadCausos?: CausoId[]
  chapter: number
  /** Story beats seen, by id (dialogues, letters, cut scenes). */
  seen: string[]
}

/** A letter in the mailbox (#289); its text is written by the client from `from` and `unlocks` (#290). */
export interface Letter {
  id: string
  /** The NPC who wrote it (their head and name come from the NPC table). */
  from: VillageNpcId
  kind: LetterKind
  /** What was ordered from them on one day (or the trophy won), including what was already claimed. */
  attachments?: Parcel[]
  claimedAt?: EpochMs
  /** Ana's championship letter (#930): what it tells. */
  championship?: ChampionshipNews
  /** What the seal shows, one icon per unlock (up to LETTER_SEAL_MAX_ICONS). */
  unlocks: UnlockId[]
  receivedAt: EpochMs
  readAt: EpochMs | null
}

/** One thing an NPC opened, waiting for the round: everything one NPC queued goes on one letter. */
export interface PendingLetter {
  from: VillageNpcId
  unlock: UnlockId
  queuedAt: EpochMs
}

/** One thing in an NPC's envelope (mail/parcels.ts). */
export interface Parcel {
  /** The item, or the ForgeTool when `tier` is set. */
  itemId: string
  qty: number
  /** The `parcelDay` it was ordered. */
  day: number
  /** Only on a tool from Dona Cida's forge: the tier it comes up to once taken. */
  tier?: number
  claimedAt?: EpochMs
}

export interface FishingOrder {
  itemId: string
  qty: number
  /** The `parcelDay` it was paid at the board: it comes in the mailbox when it turns. */
  day: number
}

export interface FishingState {
  /** Ana's championship letters on their way (#930); absent when none is. */
  championshipMail?: PendingChampionshipLetter[]
  orders: FishingOrder[]
  /** Equipped bait item. Older saves and fishing without bait omit this. */
  bait?: string
  /** The line in the water, or null. The server rolled everything about the bite when it was cast. */
  cast: CastLine | null
  /** The fisher's album: each species seen (caught = 0 until landed), by fish id, with the biggest one (records, fishing-balance.md). */
  album: Record<string, AlbumEntry>
}

export interface CastLine {
  /** Bait used for this roll, paid only if the fish lands. */
  bait?: string
  /** The spot fished (fishing catalogue SpotId). */
  spot: string
  castAt: EpochMs
  /** When the fish bites; the player hooks it with a tap shortly after. */
  biteAt: EpochMs
  fishId: string
  /** Seed of the fight's rhythm (the client plays it, the server replays it). */
  seed: number
  /** Uniform roll for the fish's size, 0-1. */
  sizeRoll: number
  /** Independent quality roll. Casts saved before #399 have only a size roll. */
  qualityRoll?: number
  /** What comes with the fish if it lands (`CATCH_PRIZES`). */
  prize?: string
}

export interface AlbumEntry {
  caught: number
  bestCm: number
  bestQuality: Quality
}

/** The key of a tile in `PlayerDoc.tiles`. */
export function tileKey(x: number, y: number): string {
  return `${x},${y}`
}

/** A deep copy of a doc. Docs are plain JSON (see the format rules above), so a JSON round trip copies them exactly. */
export function cloneDoc<Doc>(doc: Doc): Doc {
  return JSON.parse(JSON.stringify(doc)) as Doc
}
