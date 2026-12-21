import { BARN_SIZES, MILK_PER_MILKING, type BarnAnimalKind, type BarnSize } from '../constants/barn'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { addItem } from '../inventory/inventory'
import { fitsInBag } from '../inventory/bag'
import { MILK_ITEM_OF } from '../items/barn'
import type { BarnAnimal, BarnState, PlayerDoc } from '../player/PlayerDoc'

/** A barn that is not built yet. */
export function emptyBarn(): BarnState {
  return { size: 0, animals: [] }
}

/** A new cow or goat in a stall, with an empty trough and no milk. */
export function newBarnAnimal(id: number, kind: BarnAnimalKind, stall: number): BarnAnimal {
  return { id, kind, stall, slot: 0, streak: 0, milk: null }
}

/**
 * First owner visit inside the barn (#245): return the sounds with their stall positions once.
 * Read from the saved animals so a reload between the purchase and the visit loses no arrivals.
 */
export function takeBarnArrivalCalls(barn: BarnState): Pick<BarnAnimal, 'kind' | 'stall'>[] {
  const calls: Pick<BarnAnimal, 'kind' | 'stall'>[] = []
  for (const animal of barn.animals) {
    if (!animal.arrivalCall) continue
    calls.push({ kind: animal.kind, stall: animal.stall })
    delete animal.arrivalCall
  }
  return calls
}

/** Whether a size is one the barn can have (0 = not built). */
export function barnSizeValid(size: number): size is BarnSize {
  return size === 0 || (BARN_SIZES as readonly number[]).includes(size)
}

// Milk is rolled when produced. The same unchanged bucket goes to an owner or a thief.
export function milkYield(animal: BarnAnimal) {
  return animal.milk === null
    ? null
    : { itemId: MILK_ITEM_OF[animal.kind], qty: MILK_PER_MILKING, quality: animal.milk }
}

/** Moves an animal's milk to the bag as her kind's milk bucket, with its tier. */
export function milkAnimal(doc: PlayerDoc, animalId: number): FarmRefusal | null {
  const animal = doc.barn.animals.find((each) => each.id === animalId)
  if (!animal) return FARM_REFUSAL.noAnimal
  const milk = milkYield(animal)
  if (!milk) return FARM_REFUSAL.noMilk
  if (!fitsInBag(doc, [milk])) return FARM_REFUSAL.bagFull
  addItem(doc.inventory, milk.itemId, milk.qty, milk.quality)
  animal.milk = null
  return null
}
