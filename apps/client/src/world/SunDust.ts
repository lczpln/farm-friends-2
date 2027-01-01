import Phaser from 'phaser'
import { AMBIENT_TEXTURE, SUN_DUST } from '../constants/ambient'
import { LIGHT_MAP_DEPTH, NIGHT_EFFECT_OVER_MAP } from '../constants/lighting'
import { FOLIAGE_PIECES, OCCLUDER_MIN_HEIGHT_PX } from '../constants/render'
import { FULLEST_AIR } from '../constants/graphics'
import { graphics } from '../graphics/Graphics'
import { between } from './ambientRandom'
import { dustBandShare, fireflyShape, goldenShare } from './ambientShapes'
import { shapeTexture } from './glowTexture'
import { pieceNameOf } from './pieceName'

/** A mote: a one-art-pixel heart with a faint cross, so it still reads over sunlit grass. */
const MOTE_SIZE = 6
/** Tries to find a mote a place in a band of light before giving up this frame. */
const PLACE_TRIES = 8
const MS_PER_SECOND = 1000

interface Mote {
  sprite: Phaser.GameObjects.Image
  bornMs: number
  lifeMs: number
  x: number
  y: number
}

/**
 * Warm dust in the low sun (beauty pass step 3): a few motes rising slowly in the golden hours, gathered in slanting
 * bands of light from the sun in the upper left and round the edges of tree crowns, never over a building or the
 * HUD's strip. Light added over the light map.
 */
export class SunDust {
  private readonly motes: Mote[] = []
  private readonly crowns: Phaser.Geom.Rectangle[]
  private readonly visibleCrowns: Phaser.Geom.Rectangle[] = []
  private readonly buildings: Phaser.Geom.Rectangle[]

  constructor(
    private readonly scene: Phaser.Scene,
    pieces: readonly Phaser.GameObjects.Image[],
  ) {
    const tall = pieces.filter((piece) => piece.displayHeight >= OCCLUDER_MIN_HEIGHT_PX)
    this.crowns = tall.filter((piece) => FOLIAGE_PIECES.has(pieceNameOf(piece))).map((piece) => piece.getBounds())
    this.buildings = tall.filter((piece) => !FOLIAGE_PIECES.has(pieceNameOf(piece))).map((piece) => piece.getBounds())
    shapeTexture(scene, AMBIENT_TEXTURE.dust, MOTE_SIZE, MOTE_SIZE, (x, y) => fireflyShape(x, y, MOTE_SIZE))
    for (let n = 0; n < SUN_DUST.count * FULLEST_AIR; n++) {
      const sprite = scene.add
        .image(0, 0, AMBIENT_TEXTURE.dust)
        .setDepth(LIGHT_MAP_DEPTH + NIGHT_EFFECT_OVER_MAP)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(SUN_DUST.colour)
        .setVisible(false)
      this.motes.push({ sprite, bornMs: -Infinity, lifeMs: 0, x: 0, y: 0 })
    }
  }

  /** How open the air is (clearAirOf): motes only glint in sunbeams. */
  clearAir = 1

  update(minute: number): void {
    const golden = goldenShare(minute, SUN_DUST.windows) * this.clearAir
    const ms = this.scene.time.now
    const count = SUN_DUST.count * graphics.look.air
    for (let i = 0; i < this.motes.length; i++) {
      const mote = this.motes[i]!
      if (ms - mote.bornMs >= mote.lifeMs && !(golden > 0 && i < count && this.respawn(mote, ms))) {
        mote.sprite.setVisible(false)
        continue
      }
      const age = ms - mote.bornMs
      const seconds = age / MS_PER_SECOND
      mote.sprite
        .setVisible(true)
        .setPosition(
          Math.round(mote.x + SUN_DUST.velocity.x * seconds),
          Math.round(mote.y + SUN_DUST.velocity.y * seconds),
        )
        .setAlpha(SUN_DUST.alpha * golden * Math.sin((age / mote.lifeMs) * Math.PI))
    }
  }

  /** A new life somewhere in a band of light; false when no place was found this frame. */
  private respawn(mote: Mote, ms: number): boolean {
    if (!this.findPlace(mote)) return false
    const lifeMs = between(SUN_DUST.lifeMs)
    // The first motes start part-way through their lives, so they never all rise and fade together.
    const head = mote.bornMs === -Infinity ? Math.random() * lifeMs : 0
    mote.bornMs = ms - head
    mote.lifeMs = lifeMs
    return true
  }

  private findPlace(mote: Mote): boolean {
    const camera = this.scene.cameras.main
    const view = camera.worldView
    const hudBottom = view.y + SUN_DUST.hudTop / camera.zoom
    let count = 0
    for (let i = 0; i < this.crowns.length; i++) {
      const crown = this.crowns[i]!
      if (Phaser.Geom.Rectangle.Overlaps(crown, view)) this.visibleCrowns[count++] = crown
    }
    for (let n = 0; n < PLACE_TRIES; n++) {
      const crown = count > 0 && Math.random() < SUN_DUST.nearTrees ? this.visibleCrowns[n % count] : undefined
      const x = crown ? crown.x + Math.random() * crown.width : view.x + Math.random() * view.width
      const y = crown ? crown.y + Math.random() * crown.height * 0.7 : view.y + Math.random() * view.height
      if (y < hudBottom || this.overBuilding(x, y)) continue
      // Thicker toward the sun in the upper left (critic r2): from full there to half in the far corner.
      const fromSun = ((x - view.x) / view.width + (y - view.y) / view.height) / 2
      const share = dustBandShare(x, y, SUN_DUST.bandSpacing) * (1 - fromSun / 2)
      if (crown || Math.random() < share) {
        mote.x = x
        mote.y = y
        return true
      }
    }
    return false
  }

  private overBuilding(x: number, y: number): boolean {
    for (let i = 0; i < this.buildings.length; i++) if (this.buildings[i]!.contains(x, y)) return true
    return false
  }
}
