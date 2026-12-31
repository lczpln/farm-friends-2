import { FARM_PIECE } from '@ff2/shared'
import type Phaser from 'phaser'
import { ACTION } from '../../constants/interaction'
import { WET_SWEEP_MS } from '../../constants/weather'
import { fixtureNamed } from '../../scenes/base/fixture'
import { CropLayer } from '../CropLayer'
import { FarmPlots } from '../FarmPlots'
import { VisitorPlots } from '../VisitorPlots'
import { WaterOutlines } from '../WaterOutlines'
import type { FarmMap } from './FarmMap'
import type { FarmSections } from './FarmSections'

/** The farm's plots and what grows on them. It lies before anybody walks on the farm. */
export class FarmField {
  readonly crops: CropLayer
  /** The owner's plots; a visitor's doc is of their own farm, so there the room's plots draw this one. */
  readonly plots: FarmPlots | undefined
  readonly visitorPlots: VisitorPlots | undefined
  /** The well's piece, which squashes when the can is filled. */
  readonly well: Phaser.GameObjects.Image | undefined

  constructor(
    private readonly scene: FarmMap,
    private readonly farm: FarmSections,
  ) {
    const { session, ground, groundLayer } = scene
    this.well = fixtureNamed(scene, FARM_PIECE.well)?.image
    this.crops = new CropLayer(scene)
    if (session.canWork)
      this.plots = new FarmPlots(session, groundLayer, this.crops, new WaterOutlines(scene), () =>
        farm.clearing?.sync(),
      )
    else
      this.visitorPlots = new VisitorPlots(scene.room!, ground, groundLayer, this.crops, (cell) =>
        scene.remote.deeds.holdsCell(cell),
      )
    session.on('cellsChanged', (cells, byWeather) => {
      // Rain reaching the farm darkens the plots one by one (#304); everything else is redrawn at once.
      if (byWeather) groundLayer.sweep(cells, WET_SWEEP_MS)
      else for (const { u, v } of cells) groundLayer.refresh(u, v)
      this.plots?.refresh()
      farm.clearing?.sync()
    })
  }

  refresh(): void {
    this.visitorPlots?.refresh()
    this.plots?.refresh()
  }

  update(): void {
    const { x, y } = this.scene.player.sprite
    this.crops.update(this.scene.time.now, x, y)
    this.crops.sway()
    const { painter } = this.farm.hand
    this.plots?.holdCan(painter.isHolding && painter.action === ACTION.water)
  }
}
