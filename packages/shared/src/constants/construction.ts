import { MATERIAL_ID } from '../items/materials'
import { WORKBENCH_BUILD, WORKBENCH_FRAME } from './machines'
import { BARN_BUILDS, BARN_FRAME } from './barn'
import { COOP_BUILDS, COOP_FRAME } from './coop'
import { BUILD_ID } from './builds'

/** Tio's buildings that the player places in the farm editor. */
export const SECOND_GARDEN_SIZE = { cols: 3, rows: 3 } as const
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
export const PREVIOUS_BUILD: Readonly<Partial<Record<PlacedBuildId, PlacedBuildId>>> = {
  [BUILD_ID.coop8]: BUILD_ID.coop4,
  [BUILD_ID.coop12]: BUILD_ID.coop8,
  [BUILD_ID.barn8]: BUILD_ID.barn4,
  [BUILD_ID.barn12]: BUILD_ID.barn8,
}
export function isPlacedBuildId(value: unknown): value is PlacedBuildId {
  return typeof value === 'string' && Object.hasOwn(PLACED_BUILDS, value)
}
export function isBuildingFrame(frame: string) {
  return Object.values<string>(BUILD_FRAME).includes(frame)
}
