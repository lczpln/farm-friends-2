import { milkYield } from '../barn/barn'
import { nestYield } from '../coop/coop'
import { REPAIR_ID } from '../constants/repairs'
import { REPUTATION_POINTS } from '../constants/reputation'
import { THEFT } from '../constants/theft'
import { addItem } from '../inventory/inventory'
import { fitsInBag, fitsInBagAtAnyQuality, pendingLoot } from '../inventory/bag'
import { cropById } from '../items/catalogue'
import { treeForFrame } from '../items/treeSapling'
import { checkRipe, FARM_REFUSAL, takeRipeCrop, tileOf, unitsLeft, type FarmContext } from '../farming/plots'
import { GARDEN_START } from '../farming/garden'
import { estufaSideOf, repairLevelOf } from '../repairs/repairs'
import type { CropState, EpochMs, PlayerDoc, PlayerId } from '../player/PlayerDoc'
import { DAY_MS } from '../constants/time'
import { countToday, countToward } from './dailyCount'
import { addReputation } from './reputation'
import { BRAZIL_UTC_OFFSET_MS, brazilDay, isBrazilNight } from '../time/brazilTime'
import { THEFT_SCENE, type TheftScene } from '../village/theftLetters'
import { isGrownWildId } from '../wilds/wildIds'
import { ripeFruitTree, takeFruit } from '../wilds/wilds'

/**
 * A visitor takes the whole harvest, with the owner's quality roll but no XP. Each plot counts once against
 * both daily caps. The owner's client replays robPlot and the thief's visit reserves the yield until the gate.
 */

/** Why a theft cannot happen: farm refusals, since the owner's side runs as a farm command. */
export const THEFT_REFUSAL = {
  notRipe: FARM_REFUSAL.notRipe,
  noMilk: FARM_REFUSAL.noMilk,
  emptyNest: FARM_REFUSAL.nestEmpty,
  nothingToSpare: FARM_REFUSAL.theftNothingToSpare,
  ownerLevel: FARM_REFUSAL.theftOwnerLevel,
  visitorLevel: FARM_REFUSAL.theftVisitorLevel,
  victimLimit: FARM_REFUSAL.theftVictimLimit,
  thiefLimit: FARM_REFUSAL.theftThiefLimit,
  farmLimit: FARM_REFUSAL.theftFarmLimit,
  busy: FARM_REFUSAL.theftBusy,
  caught: FARM_REFUSAL.theftCaught,
  /** The thief's Bolsa has no room for the harvest (#410): the owner's plot is not touched. */
  bagFull: FARM_REFUSAL.bagFull,
} as const
export type TheftRefusal = (typeof THEFT_REFUSAL)[keyof typeof THEFT_REFUSAL]

export interface TheftOutlook {
  left: number
  block: TheftRefusal | null
}

/** What a theft took: the whole harvest at the stars its owner would have got. */
export interface StolenUnit {
  itemId: string
  qty: number
  quality: number
}

export function theftLevelRefusal(owner: PlayerDoc, visitor?: PlayerDoc): TheftRefusal | null {
  if (owner.progress.level < THEFT.minLevel) return THEFT_REFUSAL.ownerLevel
  if (visitor && visitor.progress.level < THEFT.minLevel) return THEFT_REFUSAL.visitorLevel
  return null
}

/**
 * The independently stealable sources of a farm (#651): every plantable cell of the garden and the repaired estufa,
 * every hen, every milk animal and every planted fruit tree, whatever they hold now. A new source of something stealable belongs here.
 */
export function theftCapacity(doc: PlayerDoc): number {
  const { cols, rows } = doc.garden ?? GARDEN_START
  const estufa = estufaSideOf(doc)
  const second = doc.layout.secondGarden
  const size = second?.size ?? GARDEN_START
  const extra = second && !second.building ? size.cols * size.rows : 0
  const animals = doc.coop.hens.length + doc.barn.animals.length
  return cols * rows + extra + estufa * estufa + animals + plantedFruitTrees(doc)
}

function plantedFruitTrees({ wilds }: PlayerDoc): number {
  return Object.entries(wilds).filter(([id, { stage }]) => isGrownWildId(Number(id)) && stage && treeForFrame(stage))
    .length
}

/** Thefts this farm may suffer in a day, from everyone together. */
export function victimDayLimit(owner: PlayerDoc): number {
  return Math.floor(theftCapacity(owner) * THEFT.victimShare)
}

/** What this player took from that farm today. */
export function farmTheftsToday(thief: PlayerDoc, ownerId: PlayerId, now: EpochMs): number {
  const count = thief.steal.takenFrom?.[ownerId]
  return count ? countToday(count, now) : 0
}

/** Thefts this player may still do today on that farm, leaving the day's total aside. */
export function farmTheftsLeft(thief: PlayerDoc, ownerId: PlayerId, now: EpochMs): number {
  return Math.max(0, THEFT.perThiefFarmDay - farmTheftsToday(thief, ownerId, now))
}

/** A farm as everyone on it sees how much may still be taken there today. */
export interface RobbedFarm {
  ownerId: PlayerId
  /** Its owner is below the Nível from which a farm may be robbed. */
  isOwnerNew: boolean
  /** Thefts from everyone together today, and the most there may be. */
  suffered: number
  ceiling: number
}

/**
 * What `thief` could still take from the owner's farm today, for the pre-visit hint (#651): the tightest of the three
 * limits, and why it is none. Says nothing about what is ripe there.
 */
export function theftOutlook(owner: PlayerDoc, thief: PlayerDoc, now: EpochMs): TheftOutlook {
  const farm: RobbedFarm = {
    ownerId: owner.id,
    isOwnerNew: theftLevelRefusal(owner) !== null,
    suffered: countToday(owner.steal.lostToday, now),
    ceiling: victimDayLimit(owner),
  }
  return theftOutlookOn(farm, thief, now)
}

/** The same for a thief already on the farm, who sees no more of its owner than this. */
export function theftOutlookOn(farm: RobbedFarm, thief: PlayerDoc, now: EpochMs): TheftOutlook {
  const none = (block: TheftRefusal) => ({ left: 0, block })
  if (farm.isOwnerNew) return none(THEFT_REFUSAL.ownerLevel)
  if (thief.progress.level < THEFT.minLevel) return none(THEFT_REFUSAL.visitorLevel)
  if (wasCaught(thief, farm.ownerId, now)) return none(THEFT_REFUSAL.caught)
  const today = theftsLeft(thief, now)
  if (today === 0) return none(THEFT_REFUSAL.thiefLimit)
  const here = farmTheftsLeft(thief, farm.ownerId, now)
  if (here === 0) return none(THEFT_REFUSAL.farmLimit)
  const spare = farm.ceiling - farm.suffered
  if (spare <= 0) return none(THEFT_REFUSAL.victimLimit)
  return { left: Math.min(today, here, spare), block: null }
}

/** Why nobody may rob this player now (under level, or robbed enough today), or null when they may be. */
export function victimRefusal(owner: PlayerDoc, now: EpochMs): TheftRefusal | null {
  const level = theftLevelRefusal(owner)
  if (level) return level
  if (countToday(owner.steal.lostToday, now) >= victimDayLimit(owner)) return THEFT_REFUSAL.victimLimit
  return null
}

/** Thefts this player may still do today. */
export function theftsLeft(thief: PlayerDoc, now: EpochMs): number {
  return Math.max(0, THEFT.perThiefDay - countToday(thief.steal.takenToday, now))
}

/** Keep legacy partially robbed crops reserved for their owner. Single-unit crops are eligible too. */
export function canSpare(crop: CropState): boolean {
  const sheet = cropById(crop.cropId)
  return sheet !== undefined && (crop.stolen ?? 0) === 0
}

/** What a theft is of when it is not a plot: a hen's nest, an animal's milk, a planted tree's fruit (its `wilds` key). */
export type TheftSource = { hen: number } | { animal: number } | { tree: number }

/** Why `thief` may not take from the owner's plot, nest, stall or tree now, or null when they may. */
export function checkTheft(
  owner: FarmContext,
  thief: PlayerDoc,
  u: number,
  v: number,
  target?: TheftSource,
): TheftRefusal | null {
  const level = theftLevelRefusal(owner.doc, thief)
  if (level) return level
  if (wasCaught(thief, owner.doc.id, owner.now)) return THEFT_REFUSAL.caught
  let product: StolenUnit | undefined
  let fits: boolean | undefined
  if (target && 'animal' in target) {
    const animal = owner.doc.barn.animals.find((a) => a.id === target.animal)
    const milk = animal && milkYield(animal)
    if (!milk) return THEFT_REFUSAL.noMilk
    product = milk
  } else if (target && 'tree' in target) {
    const tree = ripeFruitTree(owner.doc, target.tree, owner.now)
    if (!tree) return THEFT_REFUSAL.notRipe
    fits = fitsInBagAtAnyQuality(thief, tree.fruit, tree.units)
  } else if (target) {
    const hen = owner.doc.coop.hens.find((h) => h.id === target.hen)
    const egg = hen && nestYield(hen)
    if (!egg) return THEFT_REFUSAL.emptyNest
    product = egg
  } else {
    if (checkRipe(owner, u, v)) return THEFT_REFUSAL.notRipe
    if (!canSpare(tileOf(owner, u, v).crop!)) return THEFT_REFUSAL.nothingToSpare
  }
  if (theftsLeft(thief, owner.now) === 0) return THEFT_REFUSAL.thiefLimit
  if (farmTheftsLeft(thief, owner.doc.id, owner.now) === 0) return THEFT_REFUSAL.farmLimit
  fits ??= product ? fitsInBag(thief, [product]) : thiefHasRoom(owner, thief, u, v)
  if (!fits) return THEFT_REFUSAL.bagFull
  return victimRefusal(owner.doc, owner.now)
}

/** Whether the full yield of the owner's ripe plot (u, v) fits the thief's Bolsa, whatever its stars. */
export function thiefHasRoom(owner: FarmContext, thief: PlayerDoc, u: number, v: number): boolean {
  const crop = tileOf(owner, u, v).crop
  const sheet = crop && cropById(crop.cropId)
  return !!crop && !!sheet && fitsInBagAtAnyQuality(thief, sheet.id, unitsLeft(crop, sheet))
}

/** Remove the ripe crop and record its full quantity for Danilo when the owner is away. */
export function robPlot(
  owner: FarmContext,
  u: number,
  v: number,
  thiefName: string,
  ownerAway: boolean,
  sky?: readonly TheftScene[],
): StolenUnit | TheftRefusal {
  if (checkRipe(owner, u, v)) return THEFT_REFUSAL.notRipe
  const crop = tileOf(owner, u, v).crop!
  if (!canSpare(crop)) return THEFT_REFUSAL.nothingToSpare
  const refusal = victimRefusal(owner.doc, owner.now)
  if (refusal) return refusal
  const { sheet, qty, quality } = takeRipeCrop(owner, u, v)
  return recordLoss(owner, thiefName, ownerAway ? theftScenes(owner, sky) : null, { itemId: sheet.id, qty, quality })
}

/** The server has checked the visitor's space. Depleting the nest never affects feeding or streaks. */
export function robNest(
  owner: FarmContext,
  henId: number,
  thiefName: string,
  ownerAway: boolean,
  sky?: readonly TheftScene[],
): StolenUnit | TheftRefusal {
  const hen = owner.doc.coop.hens.find((h) => h.id === henId)
  const egg = hen && nestYield(hen)
  if (!hen || !egg) return THEFT_REFUSAL.emptyNest
  const refusal = victimRefusal(owner.doc, owner.now)
  if (refusal) return refusal
  hen.nest = null
  return recordLoss(owner, thiefName, ownerAway ? theftScenes(owner, sky) : null, egg)
}

export function robMilk(
  owner: FarmContext,
  animalId: number,
  thiefName: string,
  ownerAway: boolean,
  sky?: readonly TheftScene[],
): StolenUnit | TheftRefusal {
  const animal = owner.doc.barn.animals.find((a) => a.id === animalId)
  const milk = animal && milkYield(animal)
  if (!animal || !milk) return THEFT_REFUSAL.noMilk
  const refusal = victimRefusal(owner.doc, owner.now)
  if (refusal) return refusal
  animal.milk = null
  return recordLoss(owner, thiefName, ownerAway ? theftScenes(owner, sky) : null, milk)
}

/** All the ripe fruit of a planted tree goes; the tree stays, and grows its next ones as if its owner had picked them. */
export function robTree(
  owner: FarmContext,
  treeId: number,
  thiefName: string,
  ownerAway: boolean,
  sky?: readonly TheftScene[],
): StolenUnit | TheftRefusal {
  const tree = ripeFruitTree(owner.doc, treeId, owner.now)
  if (!tree) return THEFT_REFUSAL.notRipe
  const refusal = victimRefusal(owner.doc, owner.now)
  if (refusal) return refusal
  const fruit = takeFruit(owner, treeId, tree)
  return recordLoss(owner, thiefName, ownerAway ? theftScenes(owner, sky) : null, fruit)
}

/** What Danilo may tell of a visit now: the hour, the sky and whether a dog was there to see it. */
export function theftScenes({ doc, now }: FarmContext, sky: readonly TheftScene[] = []): TheftScene[] {
  const scenes = [...sky]
  if (isBrazilNight(now)) scenes.push(THEFT_SCENE.night)
  if (repairLevelOf(doc, REPAIR_ID.casinha) > 0) scenes.push(THEFT_SCENE.dog)
  return scenes
}

/** `scenes`: what Danilo saw, null while the owner is home to see it themselves. */
function recordLoss(
  owner: FarmContext,
  thiefName: string,
  scenes: readonly TheftScene[] | null,
  unit: StolenUnit,
): StolenUnit {
  countToward(owner.doc.steal.lostToday, owner.now)
  if (scenes) noteTheft(owner.doc, thiefName, unit, scenes)
  return unit
}

/** The thief leaves: the loot is theirs, and what nobody recovered costs them reputation (#646). */
export function finishTheftVisit(thief: PlayerDoc, now: EpochMs): void {
  for (const held of pendingLoot(thief)) addItem(thief.inventory, held.itemId, held.qty, held.quality)
  const thefts = thief.steal.visit?.thefts ?? 0
  if (thefts > 0) addReputation(thief, thefts * REPUTATION_POINTS.theft, now)
  delete thief.steal.visit
}

/** Only the latest successful theft can be recovered. The quota applies at success, not at the gate. */
export function receiveStolen(
  thief: PlayerDoc,
  unit: StolenUnit,
  now: EpochMs,
  u: number,
  v: number,
  reported: boolean,
): void {
  const visit = thief.steal.visit!
  if (visit.last) visit.earlier = pendingLoot(thief)
  visit.last = { ...unit, u, v, reported }
  visit.caught = false
  visit.thefts++
  countToward(thief.steal.takenToday, now)
  const takenFrom = (thief.steal.takenFrom ??= {})
  for (const [id, count] of Object.entries(takenFrom)) if (countToday(count, now) === 0) delete takenFrom[id]
  countToward((takenFrom[visit.ownerId] ??= { day: brazilDay(now), count: 0 }), now)
}

/** Keep the harvest debited even when caught. Replanting or harvesting during a chase cannot duplicate the harvest. */
export function recoverStolen(owner: PlayerDoc, thief: PlayerDoc, name: string, now: EpochMs) {
  const visit = thief.steal.visit
  const held = visit?.last
  if (!visit || visit.ownerId !== owner.id || visit.caught || !held) return
  blockThefts(thief, owner.id, now)
  if (!fitsInBag(owner, [held])) return { held, recovered: 'full' as const }
  visit.caught = true
  visit.thefts--
  delete visit.last
  const { itemId, quality, qty } = held
  if (held.reported) {
    const lines = owner.steal.robbed
    const index = lines.findIndex((line) => !line.attempt && line.itemId === itemId && line.name === name)
    if (index >= 0) {
      lines[index]!.qty -= qty
      if (lines[index]!.qty <= 0) lines.splice(index, 1)
    }
  }
  addItem(owner.inventory, itemId, qty, quality)
  return { held, recovered: 'bag' as const }
}

export function wasCaught(thief: PlayerDoc, ownerId: string, now: EpochMs): boolean {
  return thief.steal.caughtOn?.[ownerId] === brazilDay(now)
}

export function blockThefts(thief: PlayerDoc, ownerId: string, now: EpochMs): void {
  const caught = (thief.steal.caughtOn ??= {})
  const day = brazilDay(now)
  for (const id of Object.keys(caught)) if (caught[id] !== day) delete caught[id]
  caught[ownerId] = day
}

export function theftWait(now: EpochMs) {
  return (brazilDay(now) + 1) * DAY_MS - BRAZIL_UTC_OFFSET_MS - now
}

/** Danilo's note was read: its theft lines are gone. */
export function readTheftNote(doc: PlayerDoc): void {
  doc.steal.robbed = []
}

/** One line per thief and crop: a second theft of the same adds to its count, and to what Danilo saw of it. */
function noteTheft(doc: PlayerDoc, name: string, { itemId, qty }: StolenUnit, seen: readonly TheftScene[]): void {
  for (const note of doc.steal.robbed) {
    if (note.attempt || note.name !== name || note.itemId !== itemId) continue
    note.qty += qty
    const scenes = new Set([...(note.scenes ?? []), ...seen])
    if (scenes.size > 0) note.scenes = [...scenes]
    return
  }
  doc.steal.robbed.push({ name, itemId, qty, ...(seen.length > 0 && { scenes: [...seen] }) })
}
