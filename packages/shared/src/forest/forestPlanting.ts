import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import type { Ground } from '../ground/Ground'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { tileKey } from '../player/PlayerDoc'
import { cellOf, cellsOfPiece, type Cell } from '../wilds/growthGround'
import { areTreesTooClose, TreeRoom } from '../wilds/treeRoom'
import { pieceAt } from '../wilds/wildCollision'
import { FreeGrass } from '../wilds/wildGrowth'
import { TREE_SEED_TREE } from '../wilds/wildSheets'
import { wildSpotsOf, type WildSpots } from '../wilds/wildSpots'

/** A tree planted on the Morro's open grass, by its foot (tiles). */
export interface PlantedPlace {
  id: number
  u: number
  v: number
}

/** The hill's room for tree seeds at one moment. */
export interface ForestRoomForTrees {
  /** Why a seed cannot go in the cell, or null. */
  refusal: (cell: Cell) => FarmRefusal | null
  /** Every cell a seed can go in. */
  cells: readonly Cell[]
}

/**
 * Where a tree seed can go on the Morro (#320, Lucas 2026-12-25: open grass too): the farm's own rule (TreeRoom),
 * and the hill's own places whose tree is gone, which that rule might refuse.
 */
export class ForestGround {
  readonly spots: WildSpots
  private readonly template: MapPiece
  private readonly roots: { id: number; foot: Cell; cells: Cell[] }[]

  constructor(
    map: GameMap,
    private readonly ground: Ground,
  ) {
    this.spots = wildSpotsOf(map)
    const template = this.spots.templateOf(TREE_SEED_TREE)
    if (!template) throw new Error('The Morro has no small tree to take a footprint from')
    this.template = template
    this.roots = map.pieces
      .filter((piece) => this.spots.get(piece.id))
      .map((piece) => ({
        id: piece.id,
        foot: cellOf(piece.position.x, piece.position.y),
        cells: cellsOfPiece(piece),
      }))
  }

  /** A planted tree as a map piece, with a grown tree's footprint from the day the seed goes in (as the hill's own). */
  pieceOf(tree: PlantedPlace, frame: string = TREE_SEED_TREE): MapPiece {
    return { ...pieceAt(this.template, tree), id: tree.id, piece: frame }
  }

  /** Whether a tree planted beside this empty place of the hill took its room. */
  isCrowded(rootId: number, planted: readonly PlantedPlace[]): boolean {
    const root = this.roots.find(({ id }) => id === rootId)
    return root !== undefined && planted.some((tree) => areTreesTooClose(cellOf(tree.u, tree.v), root.foot))
  }

  /** Whether the map still leaves this planted tree its grass: a new version of the map may have put something there. */
  hasGrassFor(tree: PlantedPlace): boolean {
    const { growth } = this.spots
    if (!growth) return false
    const grass = new FreeGrass(growth, this.ground, [])
    for (const { cells } of this.roots) grass.takeOnly(cells)
    return cellsOfPiece(this.pieceOf(tree)).every(({ u, v }) => grass.isFree(u, v))
  }

  /**
   * Where a seed can go now. `isEmpty` says which of the hill's own places have no tree, stump or seed; an empty one
   * still counts as standing when a way would close, as birds sow it again.
   */
  room(isEmpty: (rootId: number) => boolean, planted: readonly PlantedPlace[]): ForestRoomForTrees {
    const { growth } = this.spots
    if (!growth) return { refusal: () => FARM_REFUSAL.noRoomForTree, cells: [] }
    const grass = new FreeGrass(growth, this.ground, [])
    const trees = planted.map((tree) => cellOf(tree.u, tree.v))
    const solid = planted.flatMap((tree) => cellsOfPiece(this.pieceOf(tree)))
    const places = new Set<string>()
    for (const { id, foot, cells } of this.roots) {
      solid.push(...cells)
      if (!isEmpty(id)) trees.push(foot)
      else if (!this.isCrowded(id, planted)) places.add(tileKey(foot.u, foot.v))
      grass.takeOnly(cells)
    }
    grass.takeOnly(solid)
    const room = new TreeRoom({ grass, trees, solid, template: this.template })
    const refusal = (cell: Cell) => (places.has(tileKey(cell.u, cell.v)) ? null : room.refusal(cell))
    const cells: Cell[] = []
    for (let v = 0; v < growth.height; v++)
      for (let u = 0; u < growth.width; u++) if (!refusal({ u, v })) cells.push({ u, v })
    return { refusal, cells }
  }
}
