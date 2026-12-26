import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import type { MapPiece } from '../maps/GameMap'
import { cellsOfPiece, type Cell } from './growthGround'
import { onlyWays } from './openWays'
import { pieceAt } from './wildCollision'
import type { FreeGrass } from './wildGrowth'

/**
 * Steps along the grid (foot to foot) between a planted seed and any other tree, stump or planted seed: never side by
 * side, corner to corner is fine (Lucas 2026-12-25). One setting for the farm and the Morro.
 */
export const TREE_PLANT_SPACING = 2

/** Two orchard crowns need this many cells between their centres along at least one grid axis. */
export const FRUIT_TREE_SPACING = 5

export function fruitTreesTooClose(a: Cell, b: Cell): boolean {
  return Math.max(Math.abs(a.u - b.u), Math.abs(a.v - b.v)) < FRUIT_TREE_SPACING
}

/** A seed goes in the middle of its cell. */
const CELL_MIDDLE = 0.5

/** The foot of a tree planted in a cell. */
export function plantedFootOf({ u, v }: Cell): { u: number; v: number } {
  return { u: u + CELL_MIDDLE, v: v + CELL_MIDDLE }
}

/** Whether two trees (their foot cells) stand closer than TREE_PLANT_SPACING. */
export function areTreesTooClose(a: Cell, b: Cell): boolean {
  return Math.abs(a.u - b.u) + Math.abs(a.v - b.v) < TREE_PLANT_SPACING
}

export interface TreeRoomGround {
  /** The free grass, with trees and loose things taking only their own cells. */
  grass: FreeGrass
  /** The foot cells of every tree, stump and seed in the ground. */
  trees: readonly Cell[]
  /** Everything else one cannot walk through, besides the map's fixed things (rocks, the trees' own cells). */
  solid: readonly Cell[]
  /** The shape of the grown tree's footprint. */
  template?: MapPiece
}

/**
 * Where a tree seed can go: the one rule of the farm (#150) and the Morro (#320, Lucas 2026-12-25: "a config deve ser a
 * mesma"). Free grass under the grown tree, no tree side by side with it, and no part of the ground shut off: trees may
 * touch corner to corner, so a row of them could otherwise wall in the farmer. A seed counts as the tree it will be.
 */
export class TreeRoom {
  private readonly isOnlyWay: (cell: Cell) => boolean
  private readonly isSolid: (cell: Cell) => boolean

  constructor(private readonly at: TreeRoomGround) {
    const { grass, trees, solid } = at
    const { width, height } = grass.map
    const standing = new Set([...trees, ...solid].map(({ u, v }) => v * width + u))
    this.isSolid = ({ u, v }) => grass.map.isTaken(u, v) || standing.has(v * width + u)
    this.isOnlyWay = onlyWays(width, height, this.isSolid)
  }

  /** Why a seed cannot go in the cell, or null. */
  refusal(cell: Cell): FarmRefusal | null {
    const { grass, trees, template } = this.at
    const { u, v } = plantedFootOf(cell)
    const cells = template ? cellsOfPiece(pieceAt(template, { u, v })) : [cell]
    if (!grass.isFree(cell.u, cell.v) || !cells.every((taken) => grass.isFree(taken.u, taken.v)))
      return FARM_REFUSAL.noRoomForTree
    if (trees.some((tree) => areTreesTooClose(tree, cell))) return FARM_REFUSAL.noRoomForTree
    // A trellis can close a two-cell corridor even if neither tile alone is its only way.
    const { width, height } = grass.map
    let closesWay = this.isOnlyWay
    for (const [index, taken] of cells.entries()) {
      if (closesWay(taken)) return FARM_REFUSAL.closesTheWay
      if (index + 1 < cells.length) {
        const blocked = cells.slice(0, index + 1)
        closesWay = onlyWays(width, height, (p) => this.isSolid(p) || blocked.some((b) => b.u === p.u && b.v === p.v))
      }
    }
    return null
  }
}
