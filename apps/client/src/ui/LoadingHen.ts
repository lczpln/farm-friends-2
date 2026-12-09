import Phaser from 'phaser'
import { ENTRY_DEPTH, LOADING_HEN } from '../constants/entry'
import { addSheetAnimations, type AsepriteSheet } from '../entities/asepriteSheet'
import { stepHen } from './henPace'

/** The hen on screen now, for scripted checks: where her feet are (canvas px) and the cycle she plays. */
export interface HenState {
  x: number
  y: number
  cycle: string
}

const shownHens = new Set<LoadingHen>()
export const loadingHenState = (): HenState | null => [...shownHens][0]?.state() ?? null

/** Where the hen walks: from `startX` to the straw's edge, her feet at `footY` (canvas px). */
export interface HenTrack {
  startX: number
  footY: number
  /** The straw's edge now; she follows it. */
  edgeX: () => number
}

/**
 * The loading screen's hen (atelier character `galinha`, loaded by the boot scene): she walks along the loading bar
 * after the straw's edge and pecks at it whenever she catches up, so a slow load shows her waiting, not frozen.
 */
export class LoadingHen {
  private readonly sprite: Phaser.GameObjects.Sprite
  private x: number
  private track: HenTrack

  constructor(
    private readonly scene: Phaser.Scene,
    track: HenTrack,
  ) {
    this.track = track
    this.x = track.startX
    const sheet = scene.cache.json.get(LOADING_HEN.textureKey) as AsepriteSheet
    const pivot = sheet.meta.pivot
    const first = Object.values(sheet.frames)[0]!.frame
    this.sprite = scene.add.sprite(0, 0, LOADING_HEN.textureKey).setDepth(ENTRY_DEPTH.characters)
    if (pivot) this.sprite.setOrigin(pivot.x / first.w, pivot.y / first.h)
    addSheetAnimations(this.sprite, LOADING_HEN.textureKey, sheet)
    this.sprite.play(LOADING_HEN.peckTag)
    this.place()
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this)
    shownHens.add(this)
  }

  /** She keeps walking after a new edge (the bar's end once the load is done). */
  follow(track: HenTrack): void {
    this.track = track
  }

  state(): HenState {
    return { x: this.sprite.x, y: this.sprite.y, cycle: this.sprite.anims.currentAnim?.key ?? '' }
  }

  destroy(): void {
    shownHens.delete(this)
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this)
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this)
    this.sprite.destroy()
  }

  private update(_time: number, deltaMs: number): void {
    const target = this.track.edgeX() - LOADING_HEN.behindEdgePx
    const pace = stepHen(this.x, target, deltaMs, LOADING_HEN.gait)
    this.x = pace.x
    const tag = pace.walking ? LOADING_HEN.walkTag : LOADING_HEN.peckTag
    if (this.sprite.anims.currentAnim?.key !== tag) this.sprite.play(tag)
    this.sprite.anims.timeScale = pace.hurry
    this.place()
  }

  /** On whole canvas px: half px would drop the pixel art's columns. */
  private place(): void {
    this.sprite.setPosition(Math.round(this.x), Math.round(this.track.footY))
  }
}
