import { isBuildingFrame } from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECE_LIGHTS } from '../constants/lighting'
import type { WorldLighting } from '../world/WorldLighting'

/** The lit windows of the buildings Tio Cedinho puts up: only a finished one shines, never its scaffold. */
export class BuildingLights {
  /** What puts out each lit building's windows. */
  private readonly lit = new Map<Phaser.GameObjects.Image, () => void>()

  constructor(private readonly lighting: Pick<WorldLighting, 'carryLights'>) {}

  /** Follows the farm's pieces after its layout or the work under way changed. */
  sync(images: readonly Phaser.GameObjects.Image[]): void {
    // A building keeps its name while its picture is the scaffold's.
    const finished = new Set(images.filter(({ name, frame }) => isBuildingFrame(name) && frame.name === name))
    for (const [image, putOut] of this.lit) {
      if (finished.has(image)) continue
      putOut()
      this.lit.delete(image)
    }
    for (const image of finished) {
      const lights = PIECE_LIGHTS[image.name]
      if (lights && !this.lit.has(image)) this.lit.set(image, this.lighting.carryLights(image, lights))
    }
  }
}
