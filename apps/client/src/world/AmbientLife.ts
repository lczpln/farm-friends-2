import Phaser from 'phaser'
import { AMBIENT_TEXTURE, FALLING_LEAVES, FIREFLIES, LEAF_TREES, SUN_DUST } from '../constants/ambient'
import { EFFECT } from '../constants/effects'
import { LIGHT_MAP_DEPTH, NIGHT_EFFECT_OVER_MAP } from '../constants/lighting'
import { addStripAnimation, PLAY_ONCE } from '../entities/asepriteSheet'
import { fireflyGlow, fireflyOffset, fireflyShape, goldenShare } from './ambientShapes'
import { shapeTexture } from './glowTexture'
import { pieceNameOf } from './pieceName'

/** Just over the tree it falls from, under anyone standing in front of it. */
const OVER_TREE = 0.5
/** A firefly picture's side (world px, even so its heart is 2x2): heart, cross and halo. */
const FIREFLY_SIZE = 10
/** A sun mote: a one-art-pixel heart with a faint cross, so it still reads over sunlit grass. */
const DUST_SIZE = 6

/** The hour as WorldLighting last saw it. */
export interface AmbientHour {
  minute: number
  /** How far the night lights are up (0 by day, 1 at full night). */
  lights: number
}

interface Firefly {
  sprite: Phaser.GameObjects.Image
  x: number
  y: number
  phase: number
  blinkMs: number
}

interface Mote {
  sprite: Phaser.GameObjects.Image
  bornMs: number
  lifeMs: number
  x: number
  y: number
}

const between = (range: { min: number; max: number }): number => range.min + Math.random() * (range.max - range.min)

/**
 * The air's small life (beauty pass step 3): a leaf now and then from a broadleaf tree in view, warm dust rising in
 * the golden hours, and fireflies blinking over the stream's bank and round the bushes at night. Looks only, from
 * the client's own dice. A few pooled sprites; nothing is made after the start.
 */
export class AmbientLife {
  private readonly trees: Phaser.GameObjects.Image[]
  private readonly leaves: Phaser.GameObjects.Sprite[] = []
  private readonly fireflies: Firefly[] = []
  private readonly motes: Mote[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    pieces: readonly Phaser.GameObjects.Image[],
    bank: readonly { x: number; y: number }[] = [],
  ) {
    this.trees = pieces.filter((piece) => LEAF_TREES.has(pieceNameOf(piece)))
    if (this.trees.length > 0 && addStripAnimation(scene, EFFECT.leafFall.key, PLAY_ONCE)) {
      for (let n = 0; n < FALLING_LEAVES.pool; n++) {
        this.leaves.push(
          scene.add
            .sprite(0, 0, EFFECT.leafFall.key)
            .setOrigin(...EFFECT.leafFall.origin)
            .setVisible(false),
        )
      }
      this.scheduleLeaf()
    }
    shapeTexture(scene, AMBIENT_TEXTURE.firefly, FIREFLY_SIZE, FIREFLY_SIZE, (x, y) => fireflyShape(x, y, FIREFLY_SIZE))
    shapeTexture(scene, AMBIENT_TEXTURE.dust, DUST_SIZE, DUST_SIZE, (x, y) => fireflyShape(x, y, DUST_SIZE))
    this.placeFireflies(pieces, bank)
    for (let n = 0; n < SUN_DUST.count; n++) {
      const sprite = this.addLight(AMBIENT_TEXTURE.dust, SUN_DUST.colour)
      this.motes.push({ sprite, bornMs: -Infinity, lifeMs: 0, x: 0, y: 0 })
    }
  }

  /** Once a frame, after the light: the hour decides whether dust or fireflies are out. */
  update(hour: AmbientHour): void {
    const ms = this.scene.time.now
    const night = hour.lights >= FIREFLIES.fromLights ? hour.lights : 0
    for (const fly of this.fireflies) {
      fly.sprite.setVisible(night > 0)
      if (night === 0) continue
      const offset = fireflyOffset(ms, fly.phase, FIREFLIES.wander, FIREFLIES.wanderMs)
      // Whole pixels, like every light here, so its ring never shimmers.
      fly.sprite
        .setPosition(Math.round(fly.x + offset.x), Math.round(fly.y + offset.y))
        .setAlpha(night * fireflyGlow(ms, fly.phase, fly.blinkMs, FIREFLIES.litShare))
    }
    this.updateDust(goldenShare(hour.minute, SUN_DUST.windows), ms)
  }

  private placeFireflies(pieces: readonly Phaser.GameObjects.Image[], bank: readonly { x: number; y: number }[]): void {
    const spots: { x: number; y: number }[] = []
    for (const bush of pieces.filter((piece) => pieceNameOf(piece) === 'arbusto')) {
      for (let n = 0; n < FIREFLIES.perBush; n++) spots.push({ x: bush.x, y: bush.y })
    }
    // Over the bank's grass, not the water: the tufts near the stream, else the stream itself.
    const nearWater = pieces.filter(
      (piece) =>
        pieceNameOf(piece).startsWith(FIREFLIES.bankPiece) &&
        bank.some((at) => Math.hypot(at.x - piece.x, at.y - piece.y) < FIREFLIES.bankReach),
    )
    const byWater = nearWater.length > 0 ? nearWater : bank
    // Spread over the whole bank rather than the first stretch of it.
    const step = byWater.length / Math.min(byWater.length, FIREFLIES.byWater)
    for (let n = 0; n < byWater.length; n += step) spots.push(byWater[Math.floor(n)]!)
    for (const spot of spots.slice(0, FIREFLIES.max)) {
      this.fireflies.push({
        sprite: this.addLight(AMBIENT_TEXTURE.firefly, FIREFLIES.colour),
        x: spot.x + (Math.random() - 0.5) * FIREFLIES.wander.x * 2,
        y: spot.y - between(FIREFLIES.hover),
        phase: Math.random(),
        blinkMs: between(FIREFLIES.blinkMs),
      })
    }
  }

  /** A light of its own: added over the light map, so the night never dims it. */
  private addLight(texture: string, colour: number): Phaser.GameObjects.Image {
    return this.scene.add
      .image(0, 0, texture)
      .setDepth(LIGHT_MAP_DEPTH + NIGHT_EFFECT_OVER_MAP)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(colour)
      .setVisible(false)
  }

  private updateDust(golden: number, ms: number): void {
    const view = this.scene.cameras.main.worldView
    for (const mote of this.motes) {
      const age = ms - mote.bornMs
      if (age >= mote.lifeMs) {
        if (golden === 0) {
          mote.sprite.setVisible(false)
          continue
        }
        const lifeMs = between(SUN_DUST.lifeMs)
        // The first motes start part-way through their lives, so they never all rise and fade together.
        const head = mote.bornMs === -Infinity ? Math.random() * lifeMs : 0
        Object.assign(mote, {
          bornMs: ms - head,
          lifeMs,
          x: view.x + Math.random() * view.width,
          y: view.y + Math.random() * view.height,
        })
      }
      const seconds = (ms - mote.bornMs) / 1000
      const life = (ms - mote.bornMs) / mote.lifeMs
      mote.sprite
        .setVisible(true)
        .setPosition(
          Math.round(mote.x + SUN_DUST.velocity.x * seconds),
          Math.round(mote.y + SUN_DUST.velocity.y * seconds),
        )
        .setAlpha(SUN_DUST.alpha * golden * Math.sin(life * Math.PI))
    }
  }

  private scheduleLeaf(): void {
    this.scene.time.delayedCall(between(FALLING_LEAVES.everyMs), () => {
      this.dropLeaf()
      this.scheduleLeaf()
    })
  }

  /** One leaf from a tree in view, if any is and a leaf of the pool is free. */
  private dropLeaf(): void {
    const view = this.scene.cameras.main.worldView
    const inView = this.trees.filter((tree) => view.contains(tree.x, tree.y - tree.displayHeight / 2))
    const leaf = this.leaves.find((sprite) => !sprite.visible)
    if (inView.length === 0 || !leaf) return
    const tree = inView[Math.floor(Math.random() * inView.length)]!
    const across = (Math.random() * 2 - 1) * FALLING_LEAVES.crownSpread * (tree.displayWidth / 2)
    const up = between(FALLING_LEAVES.crownHeight) * tree.displayHeight
    leaf
      .setPosition(Math.round(tree.x + across), Math.round(tree.y - up))
      .setFlipX(Math.random() < 0.5)
      .setDepth(tree.depth + OVER_TREE)
      .setVisible(true)
      .play(EFFECT.leafFall.key)
      .once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => leaf.setVisible(false))
  }
}
