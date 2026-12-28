import { atDensity, type Biome } from '@ff2/shared'
import { DEPTH } from './depth'

/** The farm a debug run (?debug skips the entry screens) plays on. */
export const DEFAULT_FARM: { name: string; biome: Biome } = { name: 'Sítio do Teste', biome: 'mata' }

/** Crop stage frames in the pieces atlas are `<crop>_<stage>` (atelier preset names). */
export const CROP_FRAME_SEPARATOR = '_'
/** Crops, wetness and the HUD are brought up to date this often (growth is derived from timestamps). */
export const FARM_REFRESH_MS = 1000

/** Soil that dries (wet to drying to dry) fades from its old look over this long, never cuts (#153, critic). */
export const GROUND_FADE = { ms: 250, layerName: 'ground-fade' } as const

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

/**
 * Drawing water: the splash shows above the well's rim on the farmer's side (`splashToward` of the way from the well to
 * the farmer, `rimLift` world px up).
 */
export const WELL_USE = { splashToward: 0.45, rimLift: atDensity(12) } as const
/** The well's splash (critic, PR 63 r2): light drops leap 8-12 art px over the rim and fall back over the stone. */
export const WELL_SPLASH = {
  count: 4,
  rise: atDensity(11),
  spread: atDensity(7),
  fall: atDensity(4),
  ms: 420,
  everyMs: 35,
} as const

/** Tia Lurdinha's seed crate at the gate (#135): its two tabs and what it says. */
export const SEED_CRATE_TEXT = {
  todayTab: 'Hoje',
  alwaysTab: 'Sempre tem',
  empty: 'Sem sementes',
  soldOut: 'Esgotado por hoje',
  restocked: 'Chegaram sementes novas',
} as const

/**
 * With the can in hand (#154), a light outline on every plot that takes water (drying or dry; wet plots have none).
 * The tap outline's diamond drawn inside the cell's edge, half an art px wide, so two outlined neighbours make one
 * art px line on the edge they share (one grid, as in the mockup) and a wet plot never wears their lines. Its colour is the paper's ink
 * lightened most of the way to the tap outline's cream. It fades in and out with the can.
 */
export const WATER_OUTLINE = {
  key: 'water-outline-cell',
  depth: DEPTH.waterOutlines,
  /** How much of the cell's inside is painted with the line's colour. */
  fill: 0,
  /** Rows of line inside the cell's edge. */
  line: atDensity(0.5),
  /** How far the ink is lightened towards the cream (0 = the ink, 1 = the cream). */
  inkLightened: 0.9,
  fadeMs: 150,
} as const satisfies CellOutlineLook

/** How a set of outlined cells looks (farm/WaterOutlines). */
export interface CellOutlineLook {
  key: string
  depth: number
  fill: number
  line: number
  inkLightened: number
  fadeMs: number
}

/** The places a tree seed can go on the Morro: seen through the crowns, so the line is thicker and the cell tinted. */
export const FOREST_PLACE_OUTLINE = {
  ...WATER_OUTLINE,
  key: 'forest-place-cell',
  depth: DEPTH.forestPlaces,
  fill: 0.3,
  line: atDensity(1),
} as const satisfies CellOutlineLook
