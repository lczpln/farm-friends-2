import { atDensity, type Biome } from '@ff2/shared'

/** The farm a debug run (?debug skips the entry screens) plays on. */
export const DEFAULT_FARM: { name: string; biome: Biome } = { name: 'Sítio do Teste', biome: 'mata' }

/** Crop stage frames in the pieces atlas are `<crop>_<stage>` (atelier preset names). */
export const CROP_FRAME_SEPARATOR = '_'
/** Crops, wetness and the HUD are brought up to date this often (growth is derived from timestamps). */
export const FARM_REFRESH_MS = 1000

/**
 * A thirsty crop (audit 01, 4.1a: its dry plot pauses its growth) shows the `sede` drop over it, bobbing, and leans
 * to a drier tone. The drop's bottom sits `gap` art px over the plant's top; it bobs `bob` px every `bobMs`.
 */
export const THIRST = {
  icon: 'sede',
  /** Where the drop's bottom is in its 32 px icon cell (a share of its height). */
  iconBottom: 22 / 32,
  gap: atDensity(2),
  bob: atDensity(1),
  bobMs: 900,
  /** Hidden this close to the farmer (tiles), so it never sits on him while he works there (critic r2). */
  hideNearTiles: 1.3,
  /** Hidden around a harvest's pop, so it never competes with the stars (critic r2). */
  quietAfterHarvestMs: 1500,
  /** Multiplies a grown plant's colours (not a seed's): a little straw, a little less green. */
  tint: 0xeedcb4,
} as const
