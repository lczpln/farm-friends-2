import type Phaser from 'phaser'
import { FALLING_LEAVES, LEAF_TREES, type PICKED_LEAVES, SHAKEN_LEAVES } from '../constants/ambient'
import { EFFECT } from '../constants/effects'
import { addStripAnimation, LOOP_FOREVER } from '../entities/asepriteSheet'
import { FULLEST_AIR } from '../constants/graphics'
import { graphics } from '../graphics/Graphics'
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
  /** How it swings and falls: the idle drift, or a leaf a blow shook loose. */
  look: LeafLook
}

type LeafLook = Parameters<typeof leafPath>[2]

/** How leaves come loose at once: off a blow, or as the fruit is picked. */
export type ShakenLook = typeof SHAKEN_LEAVES | typeof PICKED_LEAVES

/**
 * Now and then a dry leaf lets go of a broadleaf tree in view (beauty pass step 3): it tumbles face to edge
 * (atelier effect folha-solta, looped), swings down like a pendulum, lies flat on the ground a moment and fades.
 */
export class FallingLeaves {
  private readonly trees: Phaser.GameObjects.Image[]
  private readonly leaves: Leaf[] = []
  private tumbleFrames = 1
  private greenFrames = 1
  /** Blows so far, so every few a dry leaf falls among the green ones. */
  private blows = 0
  /** How many times as often leaves fall in the wind (#304); 1 in calm air. */
  wind = 1

  constructor(
    private readonly scene: Phaser.Scene,
    pieces: readonly Phaser.GameObjects.Image[],
  ) {
    this.trees = pieces.filter((piece) => LEAF_TREES.has(pieceNameOf(piece)))
    const tumble = addStripAnimation(scene, EFFECT.leafTumble.key, LOOP_FOREVER)
    if (!tumble) return
    this.tumbleFrames = tumble.frames
    this.greenFrames = addStripAnimation(scene, EFFECT.leafGreen.key, LOOP_FOREVER)?.frames ?? 1
    for (let n = 0; n < FALLING_LEAVES.pool * FULLEST_AIR + SHAKEN_LEAVES.pool; n++) {
      const sprite = scene.add
        .sprite(0, 0, EFFECT.leafTumble.key)
        .setOrigin(...EFFECT.leafTumble.origin)
        .setVisible(false)
      this.leaves.push({ sprite, x: 0, y: 0, bornMs: 0, fallMs: 0, phase: 0, look: FALLING_LEAVES })
    }
    if (this.trees.length > 0) this.schedule()
  }

  /** A blow on a trunk shakes a few leaves loose from its crown at once (Lucas 2026-12-11). */
  shakeLoose(tree: Phaser.GameObjects.Image, look: ShakenLook = SHAKEN_LEAVES): void {
    this.blows += 1
    const dryOne = this.blows % look.dryEveryBlows === 0
    for (let n = 0; n < look.count; n++) {
      const leaf = this.leaves.find(({ sprite }) => !sprite.visible)
      if (!leaf) return
      const height = between(look.crownHeight) * tree.displayHeight
      // All the way down to the ground round the trunk's foot.
      this.letGo(
        leaf,
        tree,
        height,
        look.crownSpread,
        height + between(look.landBelowFoot),
        'paces' in look ? { ...look, fallSpeed: look.fallSpeed * between(look.paces) } : look,
        dryOne && n === 0 ? EFFECT.leafTumble.key : EFFECT.leafGreen.key,
      )
    }
  }

  update(): void {
    const ms = this.scene.time.now
    for (const leaf of this.leaves) {
      if (!leaf.sprite.visible) continue
      const age = ms - leaf.bornMs
      const path = leafPath(Math.min(age, leaf.fallMs), leaf.phase, leaf.look)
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
    this.scene.time.delayedCall(between(FALLING_LEAVES.everyMs) / (this.wind * graphics.look.air), () => {
      this.drop()
      this.schedule()
    })
  }

  private framesOf(strip: string): number {
    return strip === EFFECT.leafGreen.key ? this.greenFrames : this.tumbleFrames
  }

  /** One leaf from a tree in view, if any is and one of the idle leaves is free (blows keep the rest). */
  private drop(): void {
    const view = this.scene.cameras.main.worldView
    const inView = this.trees.filter((tree) => view.contains(tree.x, tree.y - tree.displayHeight / 2))
    const falling = this.leaves.filter(({ sprite }) => sprite.visible).length
    const leaf = this.leaves.find(({ sprite }) => !sprite.visible)
    if (inView.length === 0 || !leaf || falling >= FALLING_LEAVES.pool * graphics.look.air) return
    const tree = inView[Math.floor(Math.random() * inView.length)]!
    const height = between(FALLING_LEAVES.crownHeight) * tree.displayHeight
    this.letGo(leaf, tree, height, FALLING_LEAVES.crownSpread, between(FALLING_LEAVES.fall), FALLING_LEAVES)
  }

  /** Sends a free leaf off `height` world px up the tree, `spread` of its half width aside, to fall `fall` px. */
  private letGo(
    leaf: Leaf,
    tree: Phaser.GameObjects.Image,
    height: number,
    spread: number,
    fall: number,
    look: LeafLook,
    strip: string = EFFECT.leafTumble.key,
  ): void {
    leaf.x = tree.x + (Math.random() * 2 - 1) * spread * (tree.displayWidth / 2)
    leaf.y = tree.y - height
    leaf.phase = Math.random()
    leaf.look = look
    leaf.bornMs = this.scene.time.now
    leaf.fallMs = (fall / look.fallSpeed) * 1000
    leaf.sprite
      .setPosition(Math.round(leaf.x), Math.round(leaf.y))
      .setFlipX(Math.random() < 0.5)
      .setDepth(tree.depth + OVER_TREE)
      .setAlpha(1)
      .setVisible(true)
      .play({ key: strip, startFrame: Math.floor(Math.random() * this.framesOf(strip)) })
  }
}
