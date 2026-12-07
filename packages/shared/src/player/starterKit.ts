import { STARTER_SEEDS } from '../constants/player'
import { addItem } from '../inventory/inventory'
import type { PlayerDoc } from './PlayerDoc'

/** Tio Cedinho's bag for a new farmer (the starter seeds). Given once, when the farm is created, online or offline. */
export function giveStarterKit(doc: PlayerDoc): void {
  for (const [seedId, qty] of Object.entries(STARTER_SEEDS)) addItem(doc.inventory, seedId, qty)
}
