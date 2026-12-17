import { GROUND_TERRAIN, type Ground, type PlotView } from '@ff2/shared'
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
  ) {}

  refresh(): void {
    const plots = (this.room.state as { plots?: PlotMap }).plots
    if (!plots) return
    plots.forEach((plot, key) => {
      const [u, v] = key.split(',').map(Number) as [number, number]
      let touched = false
      if (plot.tilled && this.ground.terrainOf(u, v) !== GROUND_TERRAIN.tilled) {
        touched = this.ground.setCell(u, v, GROUND_TERRAIN.tilled)
      }
      if (this.ground.waterAt(u, v) !== plot.water) touched = this.ground.setWater(u, v, plot.water) || touched
      if (touched) this.groundLayer.refresh(u, v)
    })
    this.crops.syncViews(plots)
  }
}
