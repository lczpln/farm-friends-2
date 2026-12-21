import { BUILD_ID } from '../constants/builds'
import { WORKBENCH_FRAME, MACHINES, isMachineId, type MachineId } from '../constants/machines'
import { HOUR_MS } from '../constants/time'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { MAP_ID } from '../maps/mapIds'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { FORGE_REFUSAL, isForgeOpenAt, type ForgeRefusal } from '../village/forge'

export function buyRecipe(doc: PlayerDoc, machine: MachineId, now: EpochMs, atPost: boolean): ForgeRefusal | null {
  if (!atPost || !isForgeOpenAt(now)) return FORGE_REFUSAL.closed
  if (!isMachineId(machine) || doc.progress.level < MACHINES[machine].nivel) return FORGE_REFUSAL.level
  if (doc.recipes.includes(machine)) return FORGE_REFUSAL.maxed
  const price = MACHINES[machine].reis
  if (doc.wallet.reis < price) return FORGE_REFUSAL.notEnoughReis
  doc.wallet.reis -= price
  doc.recipes.push(machine)
  return null
}

export function hasWorkbench(doc: PlayerDoc) {
  return (
    doc.layout.placed.some((p) => p.map === MAP_ID.farm && p.frame === WORKBENCH_FRAME) &&
    !doc.builds.some((b) => b.what === BUILD_ID.workbench)
  )
}

export function craftMachine(doc: PlayerDoc, machine: MachineId, now: EpochMs): FarmRefusal | null {
  if (!isMachineId(machine) || !doc.recipes.includes(machine) || !hasWorkbench(doc)) return FARM_REFUSAL.locked
  if (doc.bench) return FARM_REFUSAL.workBusy
  const { materials, hours } = MACHINES[machine]
  const costs = Object.entries(materials)
  if (costs.some(([id, qty]) => countOf(doc.inventory, id) < qty)) return FARM_REFUSAL.notEnoughItems
  for (const [id, qty] of costs) removeItem(doc.inventory, id, qty)
  doc.bench = { machine, startedAt: now, readyAt: now + hours * HOUR_MS }
  return null
}

export function collectMachine(doc: PlayerDoc, now: EpochMs): FarmRefusal | null {
  if (!doc.bench || !hasWorkbench(doc)) return FARM_REFUSAL.locked
  if (now < doc.bench.readyAt) return FARM_REFUSAL.tooSoon
  const itemId = doc.bench.machine
  if (!fitsInBag(doc, [{ itemId, qty: 1 }])) return FARM_REFUSAL.bagFull
  addItem(doc.inventory, itemId, 1)
  doc.bench = null
  return null
}
