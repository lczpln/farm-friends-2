import { MATERIAL_ID } from '../items/materials'
import { WORKBENCH_BUILD, WORKBENCH_FRAME } from './machines'
import { BARN_BUILDS, BARN_FRAME } from './barn'
import { COOP_BUILDS, COOP_FRAME } from './coop'
import { BUILD_ID } from './builds'
import { REPAIR_ID } from './repairs'

/** Tio's buildings that the player places in the farm editor. */
export const PLACED_BUILDS = {
  [BUILD_ID.secondGarden]: {
    nivel: 42,
    reis: 360_000,
    materials: { [MATERIAL_ID.lenha]: 120, [MATERIAL_ID.pedra]: 80 },
    from: null,
  } as const,
  ...COOP_BUILDS,
  ...BARN_BUILDS,
  [BUILD_ID.workbench]: WORKBENCH_BUILD,
}
export const BUILD_FRAME = {
  [BUILD_ID.secondGarden]: 'garden',
  ...COOP_FRAME,
  ...BARN_FRAME,
  [BUILD_ID.workbench]: WORKBENCH_FRAME,
}
export type PlacedBuildId = keyof typeof PLACED_BUILDS
/**
 * What the owner orders beside Tio and then shows him a place for on the farm, where it is paid: every placed building,
 * and the first weather station. The station is a repair with a piece on the map, so only its place is chosen.
 */
export type PlannedBuildId = PlacedBuildId | typeof REPAIR_ID.estacao
export const PREVIOUS_BUILD: Readonly<Partial<Record<PlacedBuildId, PlacedBuildId>>> = {
  [BUILD_ID.coop8]: BUILD_ID.coop4,
  [BUILD_ID.coop12]: BUILD_ID.coop8,
  [BUILD_ID.barn8]: BUILD_ID.barn4,
  [BUILD_ID.barn12]: BUILD_ID.barn8,
}
export function isPlacedBuildId(value: unknown): value is PlacedBuildId {
  return typeof value === 'string' && Object.hasOwn(PLACED_BUILDS, value)
}
export function isPlannedBuildId(value: unknown): value is PlannedBuildId {
  return value === REPAIR_ID.estacao || isPlacedBuildId(value)
}
export function isBuildingFrame(frame: string) {
  return Object.values<string>(BUILD_FRAME).includes(frame)
}
