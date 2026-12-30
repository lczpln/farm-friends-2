import type { ReactionId } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { REACTION_SHEET, reactionTag, STICKER } from '../constants/reactions'
import { addSheetAnimations, LOOP_FOREVER, PLAY_ONCE, type AsepriteSheet } from '../entities/asepriteSheet'
import { CharacterSheets } from '../entities/characterSheets'
import type { NameNeighbour, NameSurroundings } from '../names/PlayerNames'
import { prefersReducedMotion } from '../ui/kit/feel'
import { stepsAside, stickerScale } from './stickerPlace'

/** Whoever shows a sticker, as drawn now (world px). */
export interface StickerOwner {
  readonly foot: Readonly<{ x: number; y: number }>
  /** How high the top of the head is over the foot. */
  readonly head: number
  readonly isShown: boolean
}

interface Sticker {
  sprite: Phaser.GameObjects.Sprite
  owner: () => StickerOwner | undefined
  since: number
}

/** The stickers over everybody on a map: each goes along with its owner, never darkened by the night. */
export class Stickers implements NameNeighbour {
  private readonly shown = new Map<string, Sticker>()
  private isLoaded = false
  private isClosed = false

  constructor(private readonly scene: Phaser.Scene) {
    void this.load()
  }

  private async load(): Promise<void> {
    const release = await CharacterSheets.of(this.scene)
      .acquire(this.scene, [REACTION_SHEET])
      .catch(() => undefined)
    if (this.isClosed) return release?.()
    if (!release) return
    this.isLoaded = true
    this.scene.events.once('shutdown', release)
  }

  /** A new one takes the place of the one on show at once. `id`: whose it is. */
  show(id: string, reaction: ReactionId, owner: () => StickerOwner | undefined): void {
    if (!this.isLoaded) return
    this.drop(id)
    const sheet = this.scene.cache.json.get(REACTION_SHEET) as AsepriteSheet
    const tag = sheet.meta.frameTags.find(({ name }) => name === reactionTag(reaction))
    if (!tag) return
    const sprite = this.scene.add.sprite(0, 0, REACTION_SHEET, `${tag.name} 0`)
    const pivot = sheet.meta.pivot!
    sprite.setOrigin(pivot.x / sprite.width, pivot.y / sprite.height)
    addSheetAnimations(sprite, REACTION_SHEET, sheet)
    sprite.play({ key: tag.name, repeat: tag.repeat ? PLAY_ONCE : LOOP_FOREVER })
    this.shown.set(id, { sprite, owner, since: this.scene.time.now })
    this.update()
  }

  /** Each frame, once everybody stands where they are drawn. */
  update(): void {
    const { now } = this.scene.time
    const isStill = prefersReducedMotion()
    const standing: { sprite: Phaser.GameObjects.Sprite; x: number; y: number; scale: number }[] = []
    for (const [id, { sprite, owner, since }] of this.shown) {
      const scale = stickerScale(now - since)
      const who = owner()
      if (scale === 0 || !who) {
        this.drop(id)
        continue
      }
      sprite.setVisible(who.isShown)
      if (who.isShown) standing.push({ sprite, ...headOf(who), scale: isStill ? 1 : scale })
    }
    const aside = stepsAside(standing)
    standing.forEach(({ sprite, x, y, scale }, i) => {
      sprite.setPosition(Math.round(x + aside[i]!), Math.round(y))
      // Whole pixels at every size.
      sprite.setDisplaySize(Math.round(sprite.width * scale), Math.round(sprite.height * scale))
      sprite.setDepth(DEPTH.stickers + y * DEPTH_PER_PX)
    })
  }

  appendToNames({ boxes }: NameSurroundings): void {
    for (const { sprite, owner } of this.shown.values()) {
      const who = owner()
      if (!who?.isShown) continue
      const { halfWidth, height } = STICKER
      const { x, y } = headOf(who)
      const middle = sprite.x || x
      boxes.push({ left: middle - halfWidth, right: middle + halfWidth, top: y - height, bottom: y })
    }
  }

  /** What is on show now (scripted checks). */
  get tags(): string[] {
    return [...this.shown.values()].map(({ sprite }) => sprite.anims.getName())
  }

  close(): void {
    this.isClosed = true
    for (const id of [...this.shown.keys()]) this.drop(id)
  }

  private drop(id: string): void {
    this.shown.get(id)?.sprite.destroy()
    this.shown.delete(id)
  }
}

/** Who stands nearer lies over who is behind, within the stickers' own depth. */
const DEPTH_PER_PX = 0.1

const headOf = ({ foot, head }: StickerOwner): { x: number; y: number } => ({
  x: foot.x,
  y: foot.y - head - STICKER.overHead,
})
