import type Phaser from 'phaser'
import { FALLING_LEAVES, LEAF_TREES } from '../constants/ambient'
import { EFFECT } from '../constants/effects'
import { addStripAnimation, LOOP_FOREVER } from '../entities/asepriteSheet'
import { between } from './ambientRandom'
import { leafPath } from './ambientShapes'
import { pieceNameOf } from './pieceName'

/** Just over the tree it falls from, under anyone standing in front of it. */
const OVER_TREE = 0.5

interface Leaf {
  sprite: Phaser.GameObjects.Sprite
  /** Where it let go, when, and how long its fall lasts. */
  x: number
  y: number
  bornMs: number
  fallMs: number
  phase: number
}

/**
 * Now and then a dry leaf lets go of a broadleaf tree in view (beauty pass step 3): it tumbles face to edge
 * (atelier effect folha-solta, looped), swings down like a pendulum, lies flat on the ground a moment and fades.
 */
export class FallingLeaves {
  private readonly trees: Phaser.GameObjects.Image[]
  private readonly leaves: Leaf[] = []
  private tumbleFrames = 1

  constructor(
    private readonly scene: Phaser.Scene,
    pieces: readonly Phaser.GameObjects.Image[],
  ) {
    this.trees = pieces.filter((piece) => LEAF_TREES.has(pieceNameOf(piece)))
    const tumble = this.trees.length > 0 ? addStripAnimation(scene, EFFECT.leafTumble.key, LOOP_FOREVER) : undefined
    if (!tumble) return
    this.tumbleFrames = tumble.frames
    for (let n = 0; n < FALLING_LEAVES.pool; n++) {
      const sprite = scene.add
        .sprite(0, 0, EFFECT.leafTumble.key)
        .setOrigin(...EFFECT.leafTumble.origin)
        .setVisible(false)
      this.leaves.push({ sprite, x: 0, y: 0, bornMs: 0, fallMs: 0, phase: 0 })
    }
    this.schedule()
  }

  update(): void {
    const ms = this.scene.time.now
    for (const leaf of this.leaves) {
      if (!leaf.sprite.visible) continue
      const age = ms - leaf.bornMs
      const path = leafPath(Math.min(age, leaf.fallMs), leaf.phase, FALLING_LEAVES)
      leaf.sprite.setPosition(Math.round(leaf.x + path.x), Math.round(leaf.y + path.y))
      const lying = age - leaf.fallMs
      if (lying < 0) continue
      // Landed: flat on its face (the strip's first frame), then gone.
      if (leaf.sprite.anims.isPlaying) leaf.sprite.stop().setFrame(0)
      const fading = lying - FALLING_LEAVES.lieMs
      if (fading >= FALLING_LEAVES.fadeMs) leaf.sprite.setVisible(false)
      else if (fading > 0) leaf.sprite.setAlpha(1 - fading / FALLING_LEAVES.fadeMs)
    }
  }

  private schedule(): void {
    this.scene.time.delayedCall(between(FALLING_LEAVES.everyMs), () => {
      this.drop()
      this.schedule()
    })
  }

  /** One leaf from a tree in view, if any is and a leaf of the pool is free. */
  private drop(): void {
    const view = this.scene.cameras.main.worldView
    const inView = this.trees.filter((tree) => view.contains(tree.x, tree.y - tree.displayHeight / 2))
    const leaf = this.leaves.find(({ sprite }) => !sprite.visible)
    if (inView.length === 0 || !leaf) return
    const tree = inView[Math.floor(Math.random() * inView.length)]!
    leaf.x = tree.x + (Math.random() * 2 - 1) * FALLING_LEAVES.crownSpread * (tree.displayWidth / 2)
    leaf.y = tree.y - between(FALLING_LEAVES.crownHeight) * tree.displayHeight
    leaf.phase = Math.random()
    leaf.bornMs = this.scene.time.now
    leaf.fallMs = (between(FALLING_LEAVES.fall) / FALLING_LEAVES.fallSpeed) * 1000
    leaf.sprite
      .setPosition(Math.round(leaf.x), Math.round(leaf.y))
      .setFlipX(Math.random() < 0.5)
      .setDepth(tree.depth + OVER_TREE)
      .setAlpha(1)
      .setVisible(true)
      .play({ key: EFFECT.leafTumble.key, startFrame: Math.floor(Math.random() * this.tumbleFrames) })
  }
}
