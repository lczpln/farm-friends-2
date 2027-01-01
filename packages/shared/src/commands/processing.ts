import { PROCESSOR_IDS, PROCESSORS, isProcessorId, type ProcessorId } from '../constants/processors'
import { HOUR_MS } from '../constants/time'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem, removeItem } from '../inventory/inventory'
import type { EpochMs, MachineBatch, PlacedPiece, PlayerDoc, Quality } from '../player/PlayerDoc'

/** The machine an item goes into: each item has one at most. */
export function processorTaking(itemId: unknown): ProcessorId | undefined {
  return PROCESSOR_IDS.find((id) => productOf(id, itemId))
}

/** The machine an item comes out of. */
export function processorMaking(itemId: unknown): ProcessorId | undefined {
  return PROCESSOR_IDS.find((id) => Object.values<unknown>(PROCESSORS[id].makes).includes(itemId))
}

export function isMachineInput(itemId: unknown): itemId is string {
  return processorTaking(itemId) !== undefined
}

/** What a batch of this item comes out as; undefined when no machine takes it. */
export function madeFrom(itemId: unknown): string | undefined {
  const machine = processorTaking(itemId)
  return machine && productOf(machine, itemId)
}

function productOf(machine: ProcessorId, itemId: unknown): string | undefined {
  const makes: Readonly<Record<string, string>> = PROCESSORS[machine].makes
  return typeof itemId === 'string' && Object.hasOwn(makes, itemId) ? makes[itemId] : undefined
}

type PlacedProcessor = PlacedPiece & { frame: ProcessorId }
const isProcessor = (piece: PlacedPiece): piece is PlacedProcessor => isProcessorId(piece.frame)

/** Placement ids are stable across moves. Reach is checked by the room before dispatch. */
export function processorOf(doc: PlayerDoc, id: number): PlacedProcessor | undefined {
  return doc.layout.placed.filter(isProcessor).find((p) => p.id === id && p.map === doc.location.mapId)
}

/** A machine as whoever is on the farm sees it: where it stands and what it is at. */
export interface ProcessorView extends Pick<PlacedPiece, 'id' | 'map'> {
  frame: ProcessorId
  batch: MachineBatch | null
}
export function processorViews(doc: PlayerDoc): ProcessorView[] {
  return doc.layout.placed
    .filter(isProcessor)
    .map(({ id, map, frame, batch }) => ({ id, map, frame, batch: batch ?? null }))
}

/** One unit of something goes into a machine that stands empty. */
export function fillMachine(
  doc: PlayerDoc,
  id: number,
  itemId: string,
  tier: Quality,
  now: EpochMs,
): FarmRefusal | null {
  const piece = processorOf(doc, id)
  if (!piece) return FARM_REFUSAL.locked
  if (piece.batch) return FARM_REFUSAL.machineBusy
  if (!productOf(piece.frame, itemId) || !removeItem(doc.inventory, itemId, 1, tier)) return FARM_REFUSAL.notEnoughItems
  piece.batch = { itemId, tier, startedAt: now, readyAt: now + PROCESSORS[piece.frame].hours * HOUR_MS }
  return null
}

/** What is done comes out with the stars of what went in; with a full Bolsa it waits there. */
export function emptyMachine(doc: PlayerDoc, id: number, now: EpochMs): FarmRefusal | null {
  const piece = processorOf(doc, id)
  if (!piece) return FARM_REFUSAL.locked
  if (!piece.batch) return FARM_REFUSAL.nothingToHarvest
  const { itemId, tier, readyAt } = piece.batch
  if (now < readyAt) return FARM_REFUSAL.tooSoon
  const product = productOf(piece.frame, itemId)!
  if (!fitsInBag(doc, [{ itemId: product, qty: 1, quality: tier }])) return FARM_REFUSAL.bagFull
  addItem(doc.inventory, product, 1, tier)
  piece.batch = null
  return null
}
