import {
  atDensity,
  closestPointOfPolygon,
  DEFAULT_SPAWN,
  isDecorationId,
  isWildFrame,
  vec2,
  worldToTile,
  ZONE_KIND,
  type GameMap,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY, SHADOW_FRAME_SUFFIX } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { SHADOW_ALPHA } from '../constants/shadow'
import { depthOfFoot } from '../world/depth'
import { fadeToward } from '../world/OcclusionFade'
import { openLane, porchThickets, thicketsOffCamera, type Thicket } from './werewolfLane'
import type { FarmWilds } from './FarmWilds'
import type { Plant } from './WerewolfRun'

const BUSH = 'arbusto'
const FADED = 0.15
type Scenery = Plant & { shadow: Phaser.GameObjects.Image; occupied: boolean }

/** Additional visual cover near the porch. It never enters map pieces, collisions or input.
 * Whether the night was drawn is deliberately unknown here. */
export class MoonlitBushes {
  readonly plants: Scenery[] = []
  private readonly sites: Thicket[]

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: GameMap,
    private readonly pieces: readonly Phaser.GameObjects.Image[],
    private readonly wilds: FarmWilds,
  ) {
    const spawn = map.spawns.get(DEFAULT_SPAWN)
    this.sites = spawn ? porchThickets(spawn) : []
  }

  private occupied({ x, y }: Vec2) {
    const tile = worldToTile(x, y, vec2())
    if (
      this.map.zones.some(
        (z) => z.kind === ZONE_KIND.plot && closestPointOfPolygon(tile.x, tile.y, z.area, vec2()) < 0.8,
      )
    )
      return true
    const near = (image: Vec2) => Math.abs(x - image.x) < atDensity(28) && Math.abs(y - image.y) < atDensity(23)
    for (const image of this.wilds.grownImages()) if (near(image)) return true
    return this.pieces.some(
      (image, index) =>
        image.visible &&
        near(image) &&
        (this.map.pieces[index]?.footprint.length || isWildFrame(image.name) || isDecorationId(image.name)),
    )
  }

  /** Enter at night behind the loading screen, or wait for the porch to leave the camera at dusk and dawn. */
  refresh(night: boolean, loading = false) {
    const [left, right] = this.sites
    if (!left || !right || (!night && !this.plants.length)) return
    for (const plant of this.plants) plant.occupied = this.occupied(plant)
    if (!loading && !thicketsOffCamera(this.sites, this.scene.cameras.main.worldView)) return
    if (!night || this.plants.some((p) => p.occupied)) {
      for (const plant of this.plants.splice(0)) {
        plant.image.destroy()
        plant.shadow.destroy()
      }
      return
    }
    if (this.plants.length || this.sites.some((p) => this.occupied(p)) || !openLane(this.map.collision, left, right))
      return
    for (const point of this.sites) {
      const { x, y } = point
      const shadow = this.scene.add
        .image(x, y, PIECES_ATLAS_KEY, BUSH + SHADOW_FRAME_SUFFIX)
        .setDepth(DEPTH.shadows)
        .setAlpha(SHADOW_ALPHA)
      const image = this.scene.add.image(x, y, PIECES_ATLAS_KEY, BUSH).setDepth(depthOfFoot(y))
      this.plants.push({ ...point, image, shadow, occupied: false })
    }
  }

  /** Let people, new furniture and planting take precedence, including during an edit. */
  update(feet: readonly Vec2[], deltaMs: number, editing: boolean) {
    for (const plant of this.plants) {
      const overlap =
        editing ||
        plant.occupied ||
        feet.some((p) => Math.abs(p.x - plant.x) < atDensity(24) && Math.abs(p.y - plant.y) < atDensity(24))
      const alpha = fadeToward(plant.image.alpha, overlap ? FADED : 1, deltaMs, FADED)
      if (plant.image.alpha !== alpha) {
        plant.image.alpha = alpha
        plant.shadow.alpha = alpha * SHADOW_ALPHA
      }
    }
  }
}
