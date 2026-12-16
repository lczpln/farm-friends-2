import Phaser from 'phaser'
import { ENTRY_DEPTH, LOADING_HEN, STRAW_SPECKS } from '../constants/entry'
import { addSheetAnimations, addStripAnimation, type AsepriteSheet, type SheetPoint } from '../entities/asepriteSheet'
import { stepHen } from './henPace'

/** The hen on screen now, for scripted checks: where her feet are (canvas px) and the cycle she plays. */
export interface HenState {
  x: number
  y: number
  cycle: string
}

const shownHens = new Set<LoadingHen>()
let hensShown = 0
export const loadingHenState = (): HenState | null => [...shownHens][0]?.state() ?? null
/** How many loading hens have come on screen since the game started (every load shows one). */
export const loadingHensShown = (): number => hensShown

/** Where the hen walks: from `startX` to the straw's edge, her feet at `footY` (canvas px). */
export interface HenTrack {
  startX: number
  footY: number
  /** The straw's edge now; she follows it. */
  edgeX: () => number
}

/**
 * The loading screen's hen (atelier character `galinha`, loaded by the boot scene): she walks along the loading bar
 * after the straw's edge, runs when far behind, and pecks at it whenever she catches up, specks of straw popping at
 * her beak, so a slow load shows her busy, not frozen.
 */
export class LoadingHen {
  private readonly sprite: Phaser.GameObjects.Sprite
  private readonly sheet: AsepriteSheet
  private readonly frameNames: string[]
  /** The beak's tip on each frame where it hits the straw (frame name -> art px of the frame). */
  private readonly pecks = new Map<string, SheetPoint>()
  private readonly specks: Phaser.GameObjects.Sprite[] = []
  private nextSpeck = 0
  private gone = false
  private onCaughtUp: (() => void) | undefined
  private x: number
  /** How long she has rested at the straw's edge (picks her rest cycle). */
  private restMs = 0
  private readonly track: HenTrack

  constructor(
    private readonly scene: Phaser.Scene,
    track: HenTrack,
    private readonly depth: number = ENTRY_DEPTH.characters,
  ) {
    this.track = track
    this.x = track.startX
    this.sheet = scene.cache.json.get(LOADING_HEN.textureKey) as AsepriteSheet
    this.frameNames = Object.keys(this.sheet.frames)
    this.findPecks()
    const firstFrame = this.sheet.frames[this.frameNames[0]!]!
    const size = firstFrame.sourceSize ?? firstFrame.frame
    const pivot = this.sheet.meta.pivot ?? { x: size.w / 2, y: size.h }
    this.sprite = scene.add
      .sprite(0, 0, LOADING_HEN.textureKey)
      .setDepth(depth)
      .setScrollFactor(0)
      .setOrigin(pivot.x / size.w, pivot.y / size.h)
    addSheetAnimations(this.sprite, LOADING_HEN.textureKey, this.sheet)
    this.sprite.play(LOADING_HEN.peckTag)
    this.sprite.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.onFrame, this)
    this.addSpecks()
    this.place()
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this)
    shownHens.add(this)
    hensShown++
  }

  /** Calls back once she has caught up with the straw's edge (at once if she already has). */
  whenCaughtUp(callback: () => void): void {
    this.onCaughtUp = callback
  }

  /** She leaves with the bar she walks on: fades away, then is gone. */
  fadeOut(durationMs: number): void {
    shownHens.delete(this)
    this.scene.tweens.add({
      targets: [this.sprite, ...this.specks],
      alpha: 0,
      duration: durationMs,
      onComplete: () => this.destroy(),
    })
  }

  state(): HenState {
    return { x: this.sprite.x, y: this.sprite.y, cycle: this.sprite.anims.currentAnim?.key ?? '' }
  }

  destroy(): void {
    if (this.gone) return
    this.gone = true
    shownHens.delete(this)
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this)
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this)
    this.sprite.destroy()
    for (const speck of this.specks) speck.destroy()
  }

  private update(_time: number, deltaMs: number): void {
    // her fade can end earlier in the same update step, after this listener was already queued
    if (this.gone) return
    const target = this.track.edgeX() - LOADING_HEN.behindEdgePx
    const pace = stepHen(this.x, target, deltaMs, LOADING_HEN.gait)
    this.x = pace.x
    if (!pace.walking && this.onCaughtUp) {
      const caughtUp = this.onCaughtUp
      this.onCaughtUp = undefined
      caughtUp()
    }
    const running = pace.walking && pace.hurry >= LOADING_HEN.runFromHurry
    this.restMs = pace.walking ? 0 : this.restMs + deltaMs
    const tag = !pace.walking ? restCycle(this.restMs) : running ? LOADING_HEN.runTag : LOADING_HEN.walkTag
    if (this.sprite.anims.currentAnim?.key !== tag) this.sprite.play(tag)
    this.sprite.anims.timeScale = running ? pace.hurry / LOADING_HEN.runStride : pace.hurry
    this.place()
  }

  /** On whole canvas px: half px would drop the pixel art's columns. */
  private place(): void {
    this.sprite.setPosition(Math.round(this.x), Math.round(this.track.footY))
  }

  private findPecks(): void {
    const beaks = new Map<number, SheetPoint>()
    for (const point of this.sheet.meta.points ?? [])
      if (point.name === LOADING_HEN.beakPoint) beaks.set(point.frame, point)
    for (const event of this.sheet.meta.events ?? []) {
      const beak = beaks.get(event.frame)
      if (event.tag === LOADING_HEN.peckTag && event.name === LOADING_HEN.peckEvent && beak) {
        this.pecks.set(this.frameNames[event.frame]!, beak)
      }
    }
  }

  private addSpecks(): void {
    if (!this.scene.textures.exists(STRAW_SPECKS.key)) return
    addStripAnimation(this.scene, STRAW_SPECKS.key)
    const [width, height] = STRAW_SPECKS.canvas
    const [originX, originY] = STRAW_SPECKS.origin
    for (let i = 0; i < STRAW_SPECKS.pool; i++) {
      const speck = this.scene.add
        .sprite(0, 0, STRAW_SPECKS.key)
        .setOrigin(originX / width, originY / height)
        .setDepth(this.depth + 1)
        .setScrollFactor(0)
        .setVisible(false)
      speck.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => speck.setVisible(false))
      this.specks.push(speck)
    }
  }

  /** On a frame where the beak hits the straw, specks pop at the beak's tip. */
  private onFrame(_animation: Phaser.Animations.Animation, frame: Phaser.Animations.AnimationFrame): void {
    const beak = this.pecks.get(String(frame.textureFrame))
    const speck = this.specks[this.nextSpeck]
    if (!beak || !speck) return
    this.nextSpeck = (this.nextSpeck + 1) % this.specks.length
    const left = this.sprite.x - this.sprite.displayOriginX
    const top = this.sprite.y - this.sprite.displayOriginY
    speck
      .setPosition(left + beak.x, top + beak.y)
      .setVisible(true)
      .play(STRAW_SPECKS.key)
  }
}

const REST_LOOP_MS = LOADING_HEN.rest.reduce((sum, step) => sum + step.ms, 0)

/** Her rest cycle after resting this long: the rest loop's steps in turn. */
function restCycle(restMs: number): string {
  let into = restMs % REST_LOOP_MS
  for (const step of LOADING_HEN.rest) {
    if (into < step.ms) return step.tag
    into -= step.ms
  }
  return LOADING_HEN.peckTag
}
