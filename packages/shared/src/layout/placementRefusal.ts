import { FARM_REFUSAL } from '../farming/plots'

/** Why a piece may not stand somewhere (#257); the client shows each as its own notice (#258). */
export const PLACEMENT_REFUSAL = {
  /** Something is there already: water, the bank, a wild thing, a piece, tilled soil, the garden, or off the map. */
  occupied: FARM_REFUSAL.spotTaken,
  busy: FARM_REFUSAL.workBusy,
  /** Too near the gate (#209: a visitor waits there, the dog runs up). */
  gate: FARM_REFUSAL.nearGate,
  /** It cuts the walking path from the gate to a door or a thing to use ("Fecha o caminho"). */
  path: FARM_REFUSAL.cutsPath,
  /** It leaves nowhere to stand before a piece used only from its front (USE_SIDES): its own front, or another's. */
  front: FARM_REFUSAL.blocksFront,
  /** It is tied to the gate, and this is not one of the gate's pieces. */
  onlyOnGate: FARM_REFUSAL.onlyOnGate,
} as const
export type PlacementRefusal = (typeof PLACEMENT_REFUSAL)[keyof typeof PLACEMENT_REFUSAL]
