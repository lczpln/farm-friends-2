import {
  BIOMES,
  farmMapFileOf,
  blockLaidOutGround,
  CollisionGrid,
  createPlayerDoc,
  defaultStarterLook,
  type FARM_MAP_FILES,
  MAP_ID,
  withLayout,
  type FarmContext,
  type MapPiece,
} from '@ff2/shared'
import type { FarmWorlds } from './farmWorld'

/** 2026-12-06 12:00 in Brasília. */
export const NOON = Date.UTC(2026, 11, 6, 15)

/** A new farm on a map file, as the rules see it. */
export function newLayoutFarm(
  worlds: FarmWorlds,
  file: (typeof FARM_MAP_FILES)[number],
): FarmContext & { wilds: NonNullable<FarmContext['wilds']> } {
  const world = worlds.byFile(file)
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'S', biome: BIOMES.find((biome) => farmMapFileOf(biome) === file)!, world: { x: 0, y: 0 } },
    spawn: { mapId: MAP_ID.farm, x: 0, y: 0 },
    now: NOON,
  })
  return { doc, ground: world.newGround(), wilds: world.wilds, fieldOrigin: world.fieldOrigin, now: NOON }
}

export function pieceNamed(farm: ReturnType<typeof newLayoutFarm>, frame: string): MapPiece {
  return farm.wilds.map!.pieces.find((piece) => piece.piece === frame)!
}

/** The collision the room blocks for this farm, its pieces where the layout has them. */
export function groundOf(farm: ReturnType<typeof newLayoutFarm>): CollisionGrid {
  const map = farm.wilds.map!
  const grid = new CollisionGrid(map.widthTiles, map.heightTiles)
  blockLaidOutGround(grid, farm, withLayout(map, farm.doc.layout, grid))
  return grid
}
