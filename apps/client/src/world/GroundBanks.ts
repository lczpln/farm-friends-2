import { TILE_HALF_HEIGHT, TILE_HALF_WIDTH, type Ground } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import {
  groundBankCells,
  groundBankFrameName,
  type GroundBankCell,
  type GroundBanksData,
  type GroundLedge,
  type SideLedge,
} from './groundBankCells'
import { drawSharp, overlapNeighbours } from './groundSeams'

/**
 * The bank of earth under the map's two front edges (Lucas 2026-12-11: the map reads as a block, not a thin sheet over
 * the void): one frame of atelier's banks per edge cell, chosen by the terrain on that side and its place from the
 * front corner, laid behind the ground. A changed edge cell takes the frame of its new terrain.
 */
export class GroundBanks {
  private readonly images = new Map<string, Phaser.GameObjects.Image>()
  private readonly cells: GroundBankCell[]

  constructor(
    scene: Phaser.Scene,
    private readonly ground: Ground,
    data: GroundBanksData,
    private readonly textureKey: string,
    ledge?: GroundLedge,
    side?: SideLedge,
  ) {
    // The frames lie side by side in the sheet: smoothed, the next one's edge hangs in the void as a thin line.
    const texture = scene.textures.get(textureKey)
    drawSharp(texture)
    for (const frame of data.frames) {
      const name = groundBankFrameName(frame.terrain, frame.face, frame.place, frame.corner)
      if (!texture.has(name)) texture.add(name, 0, frame.x, frame.y, frame.w, frame.h)
    }
    const offsetOf = new Map(data.frames.map((frame) => [frame.face, frame.offset]))
    this.cells = groundBankCells(ground.width, ground.height, data.period, ledge, side)
    for (const cell of this.cells) {
      const [dx, dy] = offsetOf.get(cell.side) ?? [0, 0]
      const x = (cell.u - cell.v) * TILE_HALF_WIDTH - TILE_HALF_WIDTH + dx
      const y = (cell.u + cell.v) * TILE_HALF_HEIGHT + dy
      const image = scene.add.image(x, y, textureKey, this.frameOf(cell)).setOrigin(0, 0).setDepth(DEPTH.groundBanks)
      overlapNeighbours(image)
      this.images.set(keyOf(cell), image)
    }
  }

  /** Every bank's image (a long map keeps only those near the view). */
  get all(): Phaser.GameObjects.Image[] {
    return [...this.images.values()]
  }

  /** Shows a changed cell's banks with its terrain now (cells off the front edges have none). */
  refresh(u: number, v: number): void {
    for (const cell of this.cells) {
      if (cell.u === u && cell.v === v) this.images.get(keyOf(cell))?.setFrame(this.frameOf(cell))
    }
  }

  private frameOf(cell: GroundBankCell): string {
    const terrain = this.ground.sideTerrain(cell.u, cell.v, cell.side)
    return groundBankFrameName(terrain, cell.side, cell.place, cell.corner)
  }
}

const keyOf = (cell: GroundBankCell): string => `${cell.u},${cell.v},${cell.side}`
