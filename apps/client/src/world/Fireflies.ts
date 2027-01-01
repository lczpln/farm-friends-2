import Phaser from 'phaser'
import { AMBIENT_TEXTURE, FIREFLIES } from '../constants/ambient'
import { FOLIAGE_PIECES, OCCLUDER_MIN_HEIGHT_PX } from '../constants/render'
import { LIGHT_MAP_DEPTH, NIGHT_EFFECT_OVER_MAP } from '../constants/lighting'
import { graphics } from '../graphics/Graphics'
import { between } from './ambientRandom'
import { fireflyGlow, fireflyOffset } from './ambientShapes'
import { paintFireflyTextures } from './fireflyTextures'
import { pieceNameOf } from './pieceName'

interface Firefly {
  heart: Phaser.GameObjects.Image
  halo: Phaser.GameObjects.Image
  x: number
  y: number
  phase: number
  blinkMs: number
  /** How far it is out of its shelter from the rain (0..1). */
  out: number
}

type Spot = { x: number; y: number }

/**
 * Fireflies at night (beauty pass step 3): a 2x2 yellow-green heart with a warmer dithered halo that lifts the
 * ground under it a little, wandering low round the bushes and in loose groups over the stream's bank. They light
 * up and go out softly, lit most of the time, so the eye can follow one. Added over the light map: the night never
 * dims them.
 */
export class Fireflies {
  private readonly flies: Firefly[] = []
  private readonly offset: Spot = { x: 0, y: 0 }

  constructor(
    private readonly scene: Phaser.Scene,
    pieces: readonly Phaser.GameObjects.Image[],
    bank: readonly Spot[],
  ) {
    paintFireflyTextures(scene)
    // They light above everything (over the light map), so none may sit where a building stands in front of them.
    const buildings = pieces
      .filter((piece) => piece.displayHeight >= OCCLUDER_MIN_HEIGHT_PX && !FOLIAGE_PIECES.has(pieceNameOf(piece)))
      .map((piece) => piece.getBounds())
    const spots = [...bushSpots(pieces), ...bankSpots(pieces, bank)].filter(
      (spot) => !buildings.some((building) => building.contains(spot.x, spot.y - FIREFLIES.hover.max)),
    )
    for (const spot of spots.slice(0, FIREFLIES.max)) {
      this.flies.push({
        heart: this.addLight(AMBIENT_TEXTURE.firefly, FIREFLIES.colour),
        halo: this.addLight(AMBIENT_TEXTURE.fireflyHalo, FIREFLIES.haloColour),
        x: spot.x,
        y: spot.y - between(FIREFLIES.hover),
        phase: Math.random(),
        blinkMs: between(FIREFLIES.blinkMs),
        out: 0,
      })
    }
  }

  /** How open the air is (clearAirOf): fireflies stay in under fog and rain clouds. */
  clearAir = 1
  /** The share of them out in the rain (firefliesOutIn): the others shelter, each fading by itself. */
  outShare = 1

  /** `lights`: how far the night lights are up (0..1). */
  update(lights: number, deltaMs: number): void {
    const night = lights >= FIREFLIES.fromLights ? lights * this.clearAir : 0
    const ms = this.scene.time.now
    const step = deltaMs / FIREFLIES.shelterMs
    // No more than the bushes' own on a strong device: critic, three or four to a bush.
    const outShare = this.outShare * Math.min(1, graphics.look.air)
    for (let i = 0; i < this.flies.length; i++) {
      const fly = this.flies[i]!
      fly.out = Math.max(0, Math.min(1, fly.out + (fly.phase < outShare ? step : -step)))
      const shown = night > 0 && fly.out > 0
      fly.heart.setVisible(shown)
      fly.halo.setVisible(shown)
      if (!shown) continue
      const offset = fireflyOffset(ms, fly.phase, FIREFLIES.wander, FIREFLIES.wanderMs, this.offset)
      const alpha = night * fly.out * fireflyGlow(ms, fly.phase, fly.blinkMs, FIREFLIES.litShare, FIREFLIES.fadeMs)
      // Whole pixels, so the halo's dither never shimmers.
      const x = Math.round(fly.x + offset.x)
      const y = Math.round(fly.y + offset.y)
      fly.heart.setPosition(x, y).setAlpha(alpha)
      fly.halo.setPosition(x, y).setAlpha(alpha)
    }
  }

  private addLight(texture: string, colour: number): Phaser.GameObjects.Image {
    return this.scene.add
      .image(0, 0, texture)
      .setDepth(LIGHT_MAP_DEPTH + NIGHT_EFFECT_OVER_MAP)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(colour)
      .setVisible(false)
  }
}

const scattered = (at: Spot, reach: number): Spot => ({
  x: at.x + (Math.random() * 2 - 1) * reach,
  y: at.y + (Math.random() * 2 - 1) * reach * 0.5,
})

/** Three or four round each bush. */
function bushSpots(pieces: readonly Phaser.GameObjects.Image[]): Spot[] {
  const spots: Spot[] = []
  for (const bush of pieces.filter((piece) => pieceNameOf(piece) === 'arbusto')) {
    const count = Math.round(between(FIREFLIES.perBush))
    for (let n = 0; n < count; n++) spots.push(scattered(bush, FIREFLIES.groupScatter))
  }
  return spots
}

/**
 * Loose groups of two or three over the bank's grass: round tufts near the stream (else over the stream itself),
 * a few group spots picked across the whole bank.
 */
function bankSpots(pieces: readonly Phaser.GameObjects.Image[], bank: readonly Spot[]): Spot[] {
  const nearWater = pieces.filter(
    (piece) =>
      pieceNameOf(piece).startsWith(FIREFLIES.bankPiece) &&
      bank.some((at) => Math.hypot(at.x - piece.x, at.y - piece.y) < FIREFLIES.bankReach),
  )
  const anchors = nearWater.length > 0 ? nearWater : bank
  if (anchors.length === 0) return []
  const spots: Spot[] = []
  const step = Math.min(anchors.length, FIREFLIES.bankSpotsPerGroup)
  for (let n = Math.random() * step; n < anchors.length; n += step) {
    const anchor = anchors[Math.floor(n)]!
    const count = Math.round(between(FIREFLIES.perBankGroup))
    for (let k = 0; k < count; k++) spots.push(scattered(anchor, FIREFLIES.groupScatter))
  }
  return spots
}
