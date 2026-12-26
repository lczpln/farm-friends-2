import { GROUND_TERRAIN, type AreaCell, type Ground, type PlotView } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type { GroundLayer } from '../world/GroundLayer'
import type { CropLayer } from './CropLayer'

type PlotMap = { forEach: (each: (plot: PlotView, key: string) => void) => void }

/**
 * Someone else's farm as a visitor sees it: tilled, watered and planted plots from the room's state (the owner's doc
 * never leaves the server). Laid on the ground and the crop layer on each refresh.
 */
export class VisitorPlots {
  constructor(
    private readonly room: Room,
    private readonly ground: Ground,
    private readonly groundLayer: GroundLayer,
    private readonly crops: CropLayer,
    /** Whether a cell still has to look as it did: the owner's tool is on its way to it. */
    private readonly holds: (cell: AreaCell) => boolean,
  ) {}

  /** The waiting visitor may already have seen the previous patch (including soil from Tiled). */
  relocate() {
    const old = []
    for (let v = 0; v < this.ground.height; v++)
      for (let u = 0; u < this.ground.width; u++) {
        if (this.ground.terrainOf(u, v) === GROUND_TERRAIN.tilled) old.push({ u, v })
      }
    for (const { u, v } of old) this.ground.setCell(u, v, GROUND_TERRAIN.grass)
    for (const { u, v } of old) this.groundLayer.refresh(u, v)
    this.refresh()
  }

  refresh(): void {
    const plots = (this.room.state as { plots?: PlotMap }).plots
    if (!plots) return
    plots.forEach((plot, key) => {
      const [u, v] = key.split(',').map(Number) as [number, number]
      if (this.holds({ u, v })) return
      let touched = false
      if (plot.tilled && this.ground.terrainOf(u, v) !== GROUND_TERRAIN.tilled) {
        touched = this.ground.setCell(u, v, GROUND_TERRAIN.tilled)
      }
      if (this.ground.waterAt(u, v) !== plot.water) touched = this.ground.setWater(u, v, plot.water) || touched
      if (touched) this.groundLayer.refresh(u, v)
    })
    this.crops.syncViews(plots, this.holds)
  }
}
