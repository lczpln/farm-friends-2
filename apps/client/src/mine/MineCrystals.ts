import { crystalOf, type CrystalKind, type GameMap, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { CRYSTAL_RING, ORE_GLINT, ORE_GLINT_TINT, WALL_ECHO } from '../constants/mine'
import { EFFECT } from '../constants/effects'
import type { WorkEffects } from '../farm/WorkEffects'
import { addIcon } from '../ui/icons'
import { prefersReducedMotion } from '../ui/kit/feel'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { crystalNotes } from './crystalNote'
import { glintTexture } from './OreGlint'

interface Crystal {
  kind: CrystalKind
  image: Phaser.GameObjects.Image
  /** Where it stands across the screen, to come back to after a shiver. */
  restX: number
  semitones: number
  /** When it last rang (scene ms). */
  rungAt: number
  /** The stars on its points now: a new ring starts them over, never a second set on top. */
  stars: Phaser.GameObjects.Image[]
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
  private hintTimer?: Phaser.Time.TimerEvent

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
      this.byId.set(piece.id, {
        kind,
        image,
        restX: image.x,
        semitones: notes.get(piece.id)!,
        rungAt: -Infinity,
        stars: [],
      })
    })
  }

  /** The thin points are hard to hit with a finger: the whole box over the foot hears the tap, never the floor before it. */
  private takeTaps(image: Phaser.GameObjects.Image): void {
    const box = new Phaser.Geom.Rectangle(0, 0, image.width, image.displayOriginY)
    image.setInteractive(box, (area: Phaser.Geom.Rectangle, x: number, y: number) => area.contains(x, y))
  }

  /** The crystal drawn under the finger (world px), with nothing in front of it. */
  drawnAt({ x, y }: Vec2, over: readonly Phaser.GameObjects.GameObject[]): number | undefined {
    const image = over[0]
    const id = image && this.idOfImage.get(image)
    return id !== undefined && pieceCoversPoint(this.byId.get(id)!.image, x, y) ? id : undefined
  }

  /** The crystal the finger only came near: for a tap that nothing else takes, neither a rock nor the floor. */
  near(over: readonly Phaser.GameObjects.GameObject[]): number | undefined {
    for (const image of over) {
      const id = this.idOfImage.get(image)
      if (id !== undefined) return id
    }
    return undefined
  }

  /** This player's finger rings one, and the others on the floor hear it. */
  tap(pieceId: number): void {
    if (this.ring(pieceId, 1)) this.hooks.rung(pieceId)
  }

  /** A private, silent example. Glints never ring, claim a cooldown or count as a tap. */
  hint(): void {
    if (!this.byId.size) return
    this.hintTimer = this.scene.time.addEvent({
      delay: WALL_ECHO.hintEveryMs,
      startAt: WALL_ECHO.hintEveryMs - WALL_ECHO.firstHintMs,
      loop: true,
      callback: () => {
        const view = this.scene.cameras.main.worldView
        const visible = [...this.byId.values()].filter(({ image }) => view.contains(image.x, image.getTopCenter().y))
        visible.sort((a, b) => Math.abs(a.restX - view.centerX) - Math.abs(b.restX - view.centerX))
        const tall = visible.find((crystal) => crystal.kind.isTall)
        const low = visible.find((crystal) => !crystal.kind.isTall)
        if (!tall || !low) return
        const beats = [tall, tall, low]
        beats.forEach((crystal, i) => {
          this.scene.time.delayedCall(i * WALL_ECHO.beatMs, () => {
            if (this.hintTimer && this.scene.time.now - crystal.rungAt > WALL_ECHO.beatMs) this.sparkle(crystal)
          })
        })
      },
    })
  }

  /** Only this miner's own three taps can elicit the fourth knock. */
  answer(pieceId: number, effects: WorkEffects): void {
    const crystal = this.byId.get(pieceId)
    if (!crystal) return
    this.hintTimer?.remove()
    this.hintTimer = undefined
    const { beatMs, revealMs, showMs, fadeMs, aboveTips, handprints } = WALL_ECHO
    const x = crystal.restX
    const y = Math.round(crystal.image.getTopCenter().y - aboveTips)
    this.scene.time.delayedCall(beatMs, () => {
      this.hooks.play(SOUND.anvil, -9, 0.8)
      const depth = ORE_GLINT.depth
      if (!this.still) {
        effects.burst(EFFECT.dust, { x, y }, { depth: depth + 1, fromFrame: 0, flipX: false })
        this.shiver(crystal)
      }
      this.sparkle(crystal)
      const prints = addIcon(this.scene, x, y, handprints).setDepth(depth).setTint(WALL_ECHO.stoneTint).setAlpha(0)
      this.scene.tweens.chain({
        targets: prints,
        tweens: [
          { alpha: WALL_ECHO.stoneAlpha, duration: revealMs },
          { alpha: 0, delay: showMs, duration: fadeMs },
        ],
        onComplete: () => prints.destroy(),
      })
    })
  }

  /** A crystal rings, by this player's finger or another's (`loudness` 0 only glints); false when it rang just now. */
  ring(pieceId: number, loudness: number): boolean {
    const crystal = this.byId.get(pieceId)
    const { now } = this.scene.time
    if (!crystal || now - crystal.rungAt < CRYSTAL_RING.restMs) return false
    crystal.rungAt = now
    const { kind, semitones } = crystal
    if (loudness > 0) this.hooks.play(kind.isTall ? SOUND.crystalTall : SOUND.crystalLow, semitones, loudness)
    this.sparkle(crystal)
    if (!this.still) this.shiver(crystal)
    return true
  }

  private sparkle(crystal: Crystal): void {
    this.clearStars(crystal)
    const tips = crystal.kind.isTall ? CRYSTAL_RING.tallTips : CRYSTAL_RING.lowTips
    tips.forEach(([x, y], i) => this.glint(crystal, x, y, i * CRYSTAL_RING.staggerMs))
  }

  private clearStars(crystal: Crystal): void {
    for (const star of crystal.stars) {
      this.scene.tweens.killTweensOf(star)
      star.destroy()
    }
    crystal.stars = []
  }

  /** A star swells on a point and fades, drawn over the light map as the ore rocks' glint. */
  private glint({ kind, image, stars }: Crystal, xShare: number, yShare: number, delay: number): void {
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
    stars.push(star)
    this.scene.tweens.chain({
      targets: star,
      tweens: [
        { delay, alpha: 1, scale: 1, duration: growMs, ease: 'Quad.easeOut' },
        { alpha: 0, duration: fadeMs, ease: 'Sine.easeIn' },
      ],
      onComplete: () => star.setVisible(false),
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
