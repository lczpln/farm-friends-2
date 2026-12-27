import { crystalOf, type CrystalKind, type GameMap } from '@ff2/shared'
import Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { CRYSTAL_RING, ORE_GLINT, ORE_GLINT_TINT } from '../constants/mine'
import { prefersReducedMotion } from '../ui/kit/feel'
import { crystalNotes } from './crystalNote'
import { glintTexture } from './OreGlint'

interface Crystal {
  kind: CrystalKind
  image: Phaser.GameObjects.Image
  /** Where it stands across the screen, to come back to after a shiver. */
  restX: number
  semitones: number
  /** When it last rang by this player's finger (scene ms). */
  rungAt: number
}

export interface MineCrystalHooks {
  play: (soundId: string, semitones: number, gain: number) => void
  /** This player rang one: the others on the floor should hear it. */
  rung: (pieceId: number) => void
}

/**
 * The crystals at the foot of the deep floors' walls (floors 16 to 30) ring when tapped (Lucas 2026-12-26), each with a
 * note of its own, and their points glint. A toy: it rings at the finger, from anywhere, opens no bubbles and gives
 * nothing.
 */
export class MineCrystals {
  private readonly byId = new Map<number, Crystal>()
  private readonly idOfImage = new Map<Phaser.GameObjects.GameObject, number>()
  private readonly still = prefersReducedMotion()

  constructor(
    private readonly scene: Phaser.Scene,
    map: GameMap,
    images: readonly Phaser.GameObjects.Image[],
    private readonly hooks: MineCrystalHooks,
  ) {
    const notes = crystalNotes(map.pieces)
    map.pieces.forEach((piece, index) => {
      const kind = crystalOf(piece)
      const image = images[index]
      if (!kind || !image) return
      this.takeTaps(image)
      this.idOfImage.set(image, piece.id)
      this.byId.set(piece.id, { kind, image, restX: image.x, semitones: notes.get(piece.id)!, rungAt: -Infinity })
    })
  }

  /** The thin points are hard to hit with a finger: the whole box over the foot takes the tap, never the floor before it. */
  private takeTaps(image: Phaser.GameObjects.Image): void {
    const box = new Phaser.Geom.Rectangle(0, 0, image.width, image.displayOriginY)
    image.setInteractive(box, (area: Phaser.Geom.Rectangle, x: number, y: number) => area.contains(x, y))
  }

  /** Rings the crystal a tap landed on; false when the frontmost thing under the finger is none. */
  ringUnder(over: readonly Phaser.GameObjects.GameObject[]): boolean {
    const id = over[0] && this.idOfImage.get(over[0])
    if (id === undefined) return false
    const crystal = this.byId.get(id)!
    const { now } = this.scene.time
    if (now - crystal.rungAt < CRYSTAL_RING.restMs) return true
    crystal.rungAt = now
    this.ring(id, 1)
    this.hooks.rung(id)
    return true
  }

  /** A crystal rings, by this player's finger or another's; `loudness` 0 only glints. */
  ring(pieceId: number, loudness: number): void {
    const crystal = this.byId.get(pieceId)
    if (!crystal) return
    const { kind, semitones } = crystal
    if (loudness > 0) this.hooks.play(kind.isTall ? SOUND.crystalTall : SOUND.crystalLow, semitones, loudness)
    const tips = kind.isTall ? CRYSTAL_RING.tallTips : CRYSTAL_RING.lowTips
    tips.forEach(([x, y], i) => this.glint(crystal, x, y, i * CRYSTAL_RING.staggerMs))
    if (!this.still) this.shiver(crystal)
  }

  /** A star swells on a point and fades, drawn over the light map as the ore rocks' glint. */
  private glint({ kind, image }: Crystal, xShare: number, yShare: number, delay: number): void {
    const { growMs, fadeMs, fromScale } = CRYSTAL_RING
    const left = image.x - image.displayOriginX
    const top = image.y - image.displayOriginY
    const star = this.scene.add
      .image(
        Math.round(left + image.width * xShare),
        Math.round(top + image.height * yShare),
        glintTexture(this.scene, ORE_GLINT_TINT[kind.gem]),
      )
      .setDepth(ORE_GLINT.depth)
      .setScale(this.still ? 1 : fromScale)
      .setAlpha(0)
    this.scene.tweens.chain({
      targets: star,
      tweens: [
        { delay, alpha: 1, scale: 1, duration: growMs, ease: 'Quad.easeOut' },
        { alpha: 0, duration: fadeMs, ease: 'Sine.easeIn' },
      ],
      onComplete: () => star.destroy(),
    })
  }

  private shiver({ image, restX }: Crystal): void {
    const { shiverPx, shiverMs, shivers } = CRYSTAL_RING
    this.scene.tweens.killTweensOf(image)
    image.setX(restX - shiverPx)
    this.scene.tweens.add({
      targets: image,
      x: restX + shiverPx,
      duration: shiverMs,
      yoyo: true,
      repeat: shivers - 1,
      ease: 'Linear',
      onComplete: () => image.setX(restX),
    })
  }
}
