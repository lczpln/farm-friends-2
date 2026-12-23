import { COLLISION_CELLS_PER_TILE, tileToWorld, type GameMap } from '@ff2/shared'
import Phaser from 'phaser'
import {
  COLLISION_OVERLAY_ALPHA,
  COLLISION_OVERLAY_COLOUR,
  DEBUG_QUERY_FLAG,
  TOGGLE_OVERLAY_KEY,
} from '../constants/debug'
import { DEPTH } from '../constants/depth'
import { DEBUG_ENABLED, RECEIPT_PREVIEW } from './debugFlags'

/** Whether the overlay shows: on at start with ?debug, then F2's last choice, kept across map changes. */
let shown = new URLSearchParams(window.location.search).has(DEBUG_QUERY_FLAG) && RECEIPT_PREVIEW === null

/** Draws the blocked collision cells on the ground; F2 toggles it (on every map). Shown at start with ?debug. */
export class DebugOverlay {
  private readonly graphics: Phaser.GameObjects.Graphics

  constructor(scene: Phaser.Scene, map: GameMap) {
    this.graphics = scene.add.graphics().setDepth(DEPTH.debugOverlay)
    this.draw(map)
    this.graphics.setVisible(shown)
    if (DEBUG_ENABLED) {
      scene.input.keyboard?.addKey(TOGGLE_OVERLAY_KEY).on('down', () => {
        shown = !shown
        this.graphics.setVisible(shown)
      })
    }
  }

  draw(map: GameMap, scale = 1): void {
    this.graphics.clear().setScale(scale)
    const grid = map.collision
    const cell = 1 / COLLISION_CELLS_PER_TILE
    const corners = [
      new Phaser.Math.Vector2(),
      new Phaser.Math.Vector2(),
      new Phaser.Math.Vector2(),
      new Phaser.Math.Vector2(),
    ]
    this.graphics.fillStyle(COLLISION_OVERLAY_COLOUR, COLLISION_OVERLAY_ALPHA)
    for (let row = 0; row < grid.rows; row++) {
      for (let column = 0; column < grid.columns; column++) {
        if (!grid.isCellBlocked(column, row)) continue
        // Neighbours in a row are one shape: the trail's forest is tens of thousands of cells (#671).
        const u = column * cell
        const v = row * cell
        while (column + 1 < grid.columns && grid.isCellBlocked(column + 1, row)) column++
        const end = (column + 1) * cell
        tileToWorld(u, v, corners[0]!)
        tileToWorld(end, v, corners[1]!)
        tileToWorld(end, v + cell, corners[2]!)
        tileToWorld(u, v + cell, corners[3]!)
        this.graphics.fillPoints(corners, true)
      }
    }
  }
}
