import type { GameMap } from '../maps/GameMap'
import { gardenOrigin } from '../layout/gardenLayout'
import type { SiteOccupant } from '../layout/placementFarm'
import { fishingGearLocked } from '../fishing/gear'
import { ENERGY_COST, hasEnergy, spendEnergy } from '../energy/energy'
import { GROUND_TERRAIN, SOIL_WATER } from '../ground/constants'
import type { Biome } from '../account/biomes'
import type { SpotId } from '../fishing/catalogue'
import type { Ground } from '../ground/Ground'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { fitsInBag, fitsInBagAtAnyQuality } from '../inventory/bag'
import { cropById, cropOfSeed, isSellableItem, itemInfo } from '../items/catalogue'
import type { CropSheet } from '../items/types'
import { LUCK } from '../constants/luck'
import { WATERING_CAN_CHARGES } from '../constants/tools'
import { awardXp } from '../progress/awardXp'
import { restedLeft } from '../progress/rested'
import { priceAtQuality } from '../quality/quality'
import { careOf, rollQuality, seasonStarCap } from '../quality/harvestQuality'
import { tileKey, type CropState, type EpochMs, type FarmTile, type PlayerDoc } from '../player/PlayerDoc'
import {
  canRewater,
  grownMsAt,
  isRipe,
  NORMAL_GROWTH,
  settleGrowth,
  soilWaterOf,
  wetMsOf,
  type GrowthSpeed,
} from './growth'
import { GARDEN_START, isCellInGarden, type FieldOrigin } from './garden'
import { canTill, till } from './soil'
import { fillPlot } from './soilWater'
import { isWildStandingIn, type WildSpots } from '../wilds/wildSpots'

/**
 * Farm actions on the player doc, as synchronous rules: `check*` validates (null = allowed, else why not) and the
 * action applies it. They run on the server (the authority) and on the client only to predict what the server will say.
 * Where an action may happen (the plot zone, collisions) is the caller's: it knows the map.
 */
export interface FarmContext {
  interior?: GameMap
  occupants?: Iterable<SiteOccupant>
  doc: PlayerDoc
  /** The farm's ground, kept in step with `doc.tiles` (see applyTilesToGround). */
  ground: Ground
  /** Interior plot dimensions. The one-cell walkway is never worked. */
  estufaSide?: number
  now: EpochMs
  /** The current rain fill for newly tilled cells (#524). */
  rainAt?: EpochMs
  /** The farm's growth speed (its biome's seasons); normal speed when missing. */
  growth?: GrowthSpeed
  /** Dice for harvest quality and what cutting gives (tests pass a fixed one). */
  random?: () => number
  /** The farm map's wild pieces (weeds, trees, stumps); a farm without them has nothing to cut. */
  wilds?: WildSpots
  /** Back-left corner of the map's field zone: when set, tilling outside the fenced garden is refused. */
  fieldOrigin?: FieldOrigin
  /** The biome of the farm whose water is fished: a visited friend's (#405); the doc's own farm when missing. */
  waterBiome?: Biome
  /** A public fishing spot the farmer stands at, off any farm (the Rio da estrada, #275): it wins over the farm's water. */
  spot?: SpotId
}

export const FARM_REFUSAL = {
  noEnergy: 'no-energy',
  fullEnergy: 'full-energy',
  satisfied: 'satisfied',
  /** The Bolsa has no room for everything the action would put in it (#410): nothing happened. */
  bagFull: 'bag-full',
  cannotTill: 'cannot-till',
  outsideGarden: 'outside-garden',
  notTilled: 'not-tilled',
  occupied: 'occupied',
  noSeed: 'no-seed',
  locked: 'locked',
  canEmpty: 'can-empty',
  stillWet: 'still-wet',
  nothingToHarvest: 'nothing-to-harvest',
  notRipe: 'not-ripe',
  /** A visitor already took a unit from this legacy crop before thefts switched to whole harvests. */
  theftNothingToSpare: 'theft-nothing-to-spare',
  /** The owner is still in their first days: nobody may take from them (#191). */
  theftOwnerLevel: 'theft-owner-level',
  theftVisitorLevel: 'theft-visitor-level',
  /** The owner has been robbed as often as a day allows (#191). */
  theftVictimLimit: 'theft-victim-limit',
  /** The thief has stolen as often as a day allows (#191). */
  theftThiefLimit: 'theft-thief-limit',
  theftFarmLimit: 'theft-farm-limit',
  /** The thief, or someone else on that plot, is already taking (#191). */
  theftBusy: 'theft-busy',
  theftCaught: 'theft-caught',
  /** The good luck powder (#359) is for a plant still growing, once each, within the day's limits. */
  luckNothingGrows: 'luck-nothing-grows',
  luckRipe: 'luck-ripe',
  luckAlready: 'luck-already',
  luckFriendLimit: 'luck-friend-limit',
  luckFarmLimit: 'luck-farm-limit',
  notSellable: 'not-sellable',
  notEnoughItems: 'not-enough-items',
  notEnoughMoney: 'not-enough-money',
  noWater: 'no-water',
  spotLocked: 'spot-locked',
  noBite: 'no-bite',
  notFishing: 'not-fishing',
  tooSoon: 'too-soon',
  /** Weeds (or a stump) stand in the cell: cut them first (Lucas 2026-12-10). */
  wildInTheWay: 'wild-in-the-way',
  /** A tree seed needs free grass with room around it: nothing beside it and no tree near (#150). */
  noRoomForTree: 'no-room-for-tree',
  fruitTreesTooClose: 'fruit-trees-too-close',
  /** A tree there would shut part of the ground off. */
  closesTheWay: 'closes-the-way',
  notWild: 'not-wild',
  nothingToCut: 'nothing-to-cut',
  toolTooWeak: 'tool-too-weak',
  /** A fruit tree is not cut down with ripe fruit on it: pick it first (Lucas 2026-12-28). */
  fruitOnTree: 'fruit-on-tree',
  stallClosed: 'stall-closed',
  /** The seed crate does not sell this seed today (#135). */
  notInCrate: 'not-in-crate',
  /** The crate has fewer of this seed of the day left than asked (#135). */
  soldOut: 'sold-out',
  /** The garden's next fence step needs a higher Nível (#139). */
  gardenLocked: 'garden-locked',
  /** The garden is already at its largest (#139). */
  gardenFull: 'garden-full',
  /** Something stands where the garden's fence would go (#314). */
  fenceBlocked: 'fence-blocked',
  /** No hen by that id: the coop is not built, or she is not there (#228). */
  noHen: 'no-hen',
  /** The hen's feeder slot already has her portion (#228). */
  slotFull: 'slot-full',
  /** The bag has no racao (#228). */
  noFeed: 'no-feed',
  /** The hen's nest has no egg (#228). */
  nestEmpty: 'nest-empty',
  /** The coop has no silo (#228). */
  noSilo: 'no-silo',
  /** The silo is full (#228). */
  siloFull: 'silo-full',
  /** Only milho and capim go in the grinder (#228). */
  notGrindable: 'not-grindable',
  /** No barn animal by that id (#241). */
  noAnimal: 'no-animal',
  /** The animal has no milk waiting (#241). */
  noMilk: 'no-milk',
  /** The mailbox keeps no letter by that id (#289). */
  noLetter: 'no-letter',
  noGift: 'no-gift',
  /** The Baú or the Bolsa has no stack at that place (#410). */
  noStack: 'sem-pilha',
  /** The Baú has no room for any of the stack (#410). */
  chestFull: 'bau-cheio',
  /** The Baú's next step needs a higher Nível (#409). */
  chestLocked: 'bau-trancado',
  /** The Baú is already at its largest (#409). */
  chestLargest: 'bau-no-maximo',
  /** "Guardar iguais" found no Bolsa stack whose item and stars sit in the Baú (#410). */
  nothingToStore: 'nada-a-guardar',
  /** That piece cannot be moved, or is not there (#257). */
  notMovable: 'nao-movivel',
  /** Placement (#257): something is there already, off the map included. */
  spotTaken: 'ocupado',
  /** Placement (#257): too near the gate. */
  nearGate: 'portao',
  /** Tio Cedinho has a job running: one at a time (#242, "Uma obra de cada vez!"). */
  machineBusy: 'trabalhando',
  workBusy: 'obra-em-andamento',
  /** No job to help with (#242). */
  noBuild: 'sem-obra',
  /** Tio rests from 19:00 to 05:00: no help counts then (#242). */
  workClosed: 'obra-fechada',
  /** This visitor already helped this job (#242). */
  alreadyHelped: 'ja-ajudou',
  /** Placement (#257): it would cut the walking path from the gate to a door or a thing to use. */
  cutsPath: 'caminho',
  /** Placement: no way to stand at the side a piece is used from (USE_SIDES). */
  blocksFront: 'frente',
  /** Placement: it is tied to the farm's gate and goes nowhere else (`isTiedToGate`). */
  onlyOnGate: 'so-na-porteira',
  /** The farm holds as much decoration fence as it can (FENCE_FARM_MAX). */
  fenceFull: 'cerca-demais',
} as const
export type FarmRefusal = (typeof FARM_REFUSAL)[keyof typeof FARM_REFUSAL]

/** The doc's record of a cell, or what the map gives an untouched cell. Read-only: never stored by this call. */
export function tileOf(ctx: FarmContext, u: number, v: number): FarmTile {
  const tiles = ctx.estufaSide === undefined ? ctx.doc.tiles : ctx.doc.estufa
  return tiles?.[tileKey(u, v)] ?? untouchedTile(ctx.ground, u, v)
}

function untouchedTile(ground: Ground, u: number, v: number): FarmTile {
  return { tilled: ground.terrainOf(u, v) === GROUND_TERRAIN.tilled, wetUntil: 0, crop: null }
}

/** The doc's record of a cell, created (from the map) when the player first changes it. */
function ownTile(ctx: FarmContext, u: number, v: number): FarmTile {
  const key = tileKey(u, v)
  const tiles = ctx.estufaSide === undefined ? ctx.doc.tiles : (ctx.doc.estufa ??= {})
  return (tiles[key] ??= untouchedTile(ctx.ground, u, v))
}

function sheetOf(tile: FarmTile): CropSheet | undefined {
  return tile.crop ? cropById(tile.crop.cropId) : undefined
}

/** Whether weeds or a stump stand in the cell (the map's own tilled cells included). */
function isWildInTheWay(ctx: FarmContext, u: number, v: number): boolean {
  return ctx.wilds !== undefined && isWildStandingIn(ctx.doc, ctx.ground, ctx.wilds, u, v, ctx.now)
}

// --- Till ---------------------------------------------------------------------------------------------------------

export function checkTill(ctx: FarmContext, u: number, v: number): FarmRefusal | null {
  const refusal = tillRefusal(ctx, u, v)
  if (refusal) return refusal
  if (!hasEnergy(ctx.doc.energy, ENERGY_COST.till, ctx.now)) return FARM_REFUSAL.noEnergy
  return null
}

export function isEstufaPlot(side: number, u: number, v: number): boolean {
  return Number.isInteger(u) && Number.isInteger(v) && u >= 1 && v >= 1 && u <= side && v <= side
}

/** Why the hoe cannot work this cell, whatever the bar holds (null = it can); an area's plots are checked by this. */
export function tillRefusal(ctx: FarmContext, u: number, v: number): FarmRefusal | null {
  if (ctx.estufaSide !== undefined && !isEstufaPlot(ctx.estufaSide, u, v)) return FARM_REFUSAL.outsideGarden
  const second = ctx.doc.layout.secondGarden
  if (
    ctx.fieldOrigin &&
    !(second && !second.building && isCellInGarden(u, v, second, second.size ?? GARDEN_START)) &&
    !isCellInGarden(u, v, gardenOrigin(ctx.doc.layout, ctx.fieldOrigin), ctx.doc.garden ?? GARDEN_START)
  ) {
    return FARM_REFUSAL.outsideGarden
  }
  if (!canTill(ctx.ground, u, v)) return FARM_REFUSAL.cannotTill
  if (isWildInTheWay(ctx, u, v)) return FARM_REFUSAL.wildInTheWay
  return null
}

export function tillPlot(ctx: FarmContext, u: number, v: number): FarmRefusal | null {
  const refusal = checkTill(ctx, u, v)
  if (refusal) return refusal
  spendEnergy(ctx.doc.energy, ENERGY_COST.till, ctx.now)
  tillCell(ctx, u, v)
  return null
}

/** Tills a cell its checks allowed, paying nothing (the caller pays: one plot, or a whole area at once). */
export function tillCell(ctx: FarmContext, u: number, v: number): void {
  till(ctx.ground, u, v)
  const tile = ownTile(ctx, u, v)
  tile.tilled = true
  if (ctx.estufaSide === undefined && ctx.rainAt !== undefined) {
    fillPlot(tile, ctx.rainAt)
    ctx.ground.setWater(u, v, SOIL_WATER.wet)
  }
}

// --- Plant --------------------------------------------------------------------------------------------------------

export function checkPlant(ctx: FarmContext, u: number, v: number, seedId: string): FarmRefusal | null {
  const tile = tileOf(ctx, u, v)
  if (!tile.tilled) return FARM_REFUSAL.notTilled
  if (tile.crop) return FARM_REFUSAL.occupied
  if (isWildInTheWay(ctx, u, v)) return FARM_REFUSAL.wildInTheWay
  const sheet = cropOfSeed(seedId)
  if (!sheet || countOf(ctx.doc.inventory, seedId) < 1) return FARM_REFUSAL.noSeed
  if (sheet.unlockLevel > ctx.doc.progress.level) return FARM_REFUSAL.locked
  if (!hasEnergy(ctx.doc.energy, ENERGY_COST.plant, ctx.now)) return FARM_REFUSAL.noEnergy
  return null
}

export function plantSeed(ctx: FarmContext, u: number, v: number, seedId: string): FarmRefusal | null {
  const refusal = checkPlant(ctx, u, v, seedId)
  if (refusal) return refusal
  const sheet = cropOfSeed(seedId)!
  spendEnergy(ctx.doc.energy, ENERGY_COST.plant, ctx.now)
  removeItem(ctx.doc.inventory, seedId, 1)
  ownTile(ctx, u, v).crop = { cropId: sheet.id, plantedAt: ctx.now, grownMs: 0, checkedAt: ctx.now }
  return null
}

// --- Water --------------------------------------------------------------------------------------------------------

export function checkWater(ctx: FarmContext, u: number, v: number): FarmRefusal | null {
  const refusal = waterRefusal(ctx, u, v)
  if (refusal) return refusal
  if (ctx.doc.tools.canCharges < 1) return FARM_REFUSAL.canEmpty
  if (!hasEnergy(ctx.doc.energy, ENERGY_COST.water, ctx.now)) return FARM_REFUSAL.noEnergy
  return null
}

/** Why the can cannot water this plot, whatever the can and the bar hold (null = it can). */
export function waterRefusal(ctx: FarmContext, u: number, v: number): FarmRefusal | null {
  const tile = tileOf(ctx, u, v)
  if (!tile.tilled) return FARM_REFUSAL.notTilled
  if (!canRewater(tile, ctx.now)) return FARM_REFUSAL.stillWet
  return null
}

/**
 * Whether the can would water this plot now: tilled and not still wet, whatever the can or the bar hold (#154: the
 * outline on the plots that take water while the can is in hand).
 */
export function takesWater(ctx: FarmContext, u: number, v: number): boolean {
  const tile = tileOf(ctx, u, v)
  return tile.tilled && canRewater(tile, ctx.now)
}

export function waterPlot(ctx: FarmContext, u: number, v: number): FarmRefusal | null {
  const refusal = checkWater(ctx, u, v)
  if (refusal) return refusal
  spendEnergy(ctx.doc.energy, ENERGY_COST.water, ctx.now)
  waterCell(ctx, u, v)
  return null
}

/** Waters a plot its checks allowed with one charge of the can, paying no energy (the caller pays). */
export function waterCell(ctx: FarmContext, u: number, v: number): void {
  const tile = ownTile(ctx, u, v)
  const sheet = sheetOf(tile)
  // Growth so far ran on the old water; settle it before the new watering starts counting.
  if (sheet) settleGrowth(tile, sheet, ctx.now, ctx.growth)
  ctx.doc.tools.canCharges -= 1
  fillPlot(tile, ctx.now)
  ctx.ground.setWater(u, v, SOIL_WATER.wet)
}

/** Fills the watering can at the well (free). */
export function refillCan(doc: PlayerDoc): void {
  doc.tools.canCharges = WATERING_CAN_CHARGES[doc.tools.tiers.regador] ?? WATERING_CAN_CHARGES[0]!
}

// --- Harvest ------------------------------------------------------------------------------------------------------

/** What a plot gives when harvested now. */
export interface HarvestYield {
  itemId: string
  qty: number
  quality: number
  /** All the XP it gave, the rested bonus included. */
  xp: number
  /** The part of `xp` that came from the rested pool (0 without a bonus): the harvest shows "x2". */
  restedXp: number
  levelsGained: number
  /** The Nível after this harvest's XP. */
  level: number
}

export function cropGrownMs(ctx: FarmContext, u: number, v: number): number {
  const tile = tileOf(ctx, u, v)
  const sheet = sheetOf(tile)
  if (!tile.crop || !sheet) return 0
  return grownMsAt(tile.crop, tile, sheet, ctx.now, ctx.growth ?? NORMAL_GROWTH)
}

/** Whether the plot holds a ripe crop (anyone's hands: its owner's harvest, a friend's theft). */
export function checkRipe(ctx: FarmContext, u: number, v: number): FarmRefusal | null {
  const tile = tileOf(ctx, u, v)
  const sheet = sheetOf(tile)
  if (!tile.crop || !sheet) return FARM_REFUSAL.nothingToHarvest
  if (!isRipe(cropGrownMs(ctx, u, v), sheet)) return FARM_REFUSAL.notRipe
  return null
}

/** Ripe, and every unit fits the owner's Bolsa whatever its stars (#410: else the crop stays on the plot). */
export function checkHarvest(ctx: FarmContext, u: number, v: number): FarmRefusal | null {
  const refusal = checkRipe(ctx, u, v)
  if (refusal) return refusal
  const crop = tileOf(ctx, u, v).crop!
  const sheet = cropById(crop.cropId)!
  return fitsInBagAtAnyQuality(ctx.doc, sheet.id, unitsLeft(crop, sheet)) ? null : FARM_REFUSAL.bagFull
}

/**
 * Harvests a ripe plot (free, decided): units into the bag at the decided quality, farm XP. The plot stays tilled
 * and keeps its water. `quality` comes from the caller's quality rule (the server's roll from M3).
 */
export function harvestPlot(ctx: FarmContext, u: number, v: number): HarvestYield | FarmRefusal {
  const refusal = checkHarvest(ctx, u, v)
  if (refusal) return refusal
  const { sheet, quality, qty } = takeRipeCrop(ctx, u, v)
  addItem(ctx.doc.inventory, sheet.id, qty, quality)
  const { progress } = ctx.doc
  const restedBefore = restedLeft(progress)
  const levelsGained = awardXp(ctx.doc, sheet.xp, ctx.now, 'harvest')
  const restedXp = restedBefore - restedLeft(progress)
  const xp = sheet.xp + restedXp
  return { itemId: sheet.id, qty, quality, xp, restedXp, levelsGained, level: progress.level }
}

/** Called after verifying ripeness and bag space. Both harvest and theft draw once, keeping the soil and water. */
export function takeRipeCrop(ctx: FarmContext, u: number, v: number) {
  const tile = ownTile(ctx, u, v)
  const sheet = sheetOf(tile)!
  const quality = rollRipeQuality(ctx, tile, sheet)
  const qty = unitsLeft(tile.crop!, sheet)
  tile.crop = null
  return { sheet, quality, qty }
}

/** Crops saved before whole-harvest theft may already be missing a unit. */
export function unitsLeft(crop: CropState, sheet: CropSheet): number {
  return sheet.units - (crop.stolen ?? 0)
}

/**
 * The stars a ripe plot's crop gets if taken now, by its owner or a friend (#191: a stolen unit keeps the stars the
 * owner would get): care, the owner's Nível above the crop's unlock and the season cap, then the dice, and never fewer
 * than a friend's good luck powder promises (#359). Settles the crop's growth first.
 */
export function rollRipeQuality(ctx: FarmContext, tile: FarmTile, sheet: CropSheet): number {
  settleGrowth(tile, sheet, ctx.now, ctx.growth)
  const crop = tile.crop!
  const stars = rollQuality(
    {
      care: careOf(wetMsOf(crop), crop.dryMs ?? 0),
      levelsAbove: ctx.doc.progress.level - sheet.unlockLevel,
      maxStars: seasonStarCap(crop.slowMs ?? 0, crop.grownMs),
    },
    ctx.random ?? Math.random,
  )
  return crop.lucky ? Math.max(LUCK.minStars, stars) : stars
}

// --- Buy and sell -------------------------------------------------------------------------------------------------

export function checkSell(doc: PlayerDoc, itemId: string, qty: number, quality: number): FarmRefusal | null {
  if (!isSellableItem(itemId) || fishingGearLocked(doc, itemId)) return FARM_REFUSAL.notSellable
  if (!Number.isSafeInteger(qty) || qty < 1 || countOf(doc.inventory, itemId, quality) < qty)
    return FARM_REFUSAL.notEnoughItems
  return null
}

/** Sells at the fixed shop price for its quality (design 6f). Returns réis earned, or why not. */
export function sellItem(doc: PlayerDoc, itemId: string, qty: number, quality: number): number | FarmRefusal {
  const refusal = checkSell(doc, itemId, qty, quality)
  if (refusal) return refusal
  const earned = priceAtQuality(itemInfo(itemId)!.sellPrice, quality) * qty
  removeItem(doc.inventory, itemId, qty, quality)
  doc.wallet.reis += earned
  return earned
}

/** `cost` is what this player pays for all of them: the shops pass their reputation's price (#646). */
export function checkBuySeed(
  doc: PlayerDoc,
  seedId: string,
  qty: number,
  cost = (cropOfSeed(seedId)?.seedPrice ?? 0) * qty,
): FarmRefusal | null {
  const sheet = cropOfSeed(seedId)
  if (!sheet || !Number.isSafeInteger(qty) || qty < 1) return FARM_REFUSAL.noSeed
  if (sheet.unlockLevel > doc.progress.level) return FARM_REFUSAL.locked
  if (doc.wallet.reis < cost) return FARM_REFUSAL.notEnoughMoney
  if (!fitsInBag(doc, [{ itemId: seedId, qty }])) return FARM_REFUSAL.bagFull
  return null
}

export function buySeed(
  doc: PlayerDoc,
  seedId: string,
  qty: number,
  cost = (cropOfSeed(seedId)?.seedPrice ?? 0) * qty,
): FarmRefusal | null {
  const refusal = checkBuySeed(doc, seedId, qty, cost)
  if (refusal) return refusal
  doc.wallet.reis -= cost
  addItem(doc.inventory, seedId, qty)
  return null
}

// --- Ground in step with the doc ----------------------------------------------------------------------------------

/**
 * Lays the doc's tiles onto the ground read from the map (tilled cells, their water now). Returns the cells whose
 * look changed, for the caller to redraw.
 */
export function applyTilesToGround(
  ground: Ground,
  doc: Pick<PlayerDoc, 'tiles'>,
  now: EpochMs,
): { u: number; v: number }[] {
  const changed: { u: number; v: number }[] = []
  for (const [key, tile] of Object.entries(doc.tiles)) {
    const [u, v] = key.split(',').map(Number) as [number, number]
    let touched = false
    if (tile.tilled && ground.terrainOf(u, v) !== GROUND_TERRAIN.tilled)
      touched = ground.setCell(u, v, GROUND_TERRAIN.tilled)
    const water = soilWaterOf(tile, now)
    if (ground.waterAt(u, v) !== water) touched = ground.setWater(u, v, water) || touched
    if (touched) changed.push({ u, v })
  }
  return changed
}
