/**
 * The title screen's picture: the game's upright title scene on phones (sky drifting under two hill layers) or the
 * wide panorama, drawn at a whole scale and placed so the house stays in view, with the hen in front.
 */
import {
  CSS_VAR,
  LANDSCAPE_RATIO,
  LOGO,
  HEN_MARGIN_ABOVE_INVITE,
  SCENE_COVER_TOLERANCE,
  SELECTOR,
  SKY_LOOP_SECONDS,
  TITLE_SCENE,
  artFile,
  type TitleSceneSpec,
} from './constants'
import { loadImage } from './bitmapText'
import { Hen } from './hen'
import { wholeScale } from './pixelScale'

type SceneKind = keyof typeof TITLE_SCENE

/** Which scene to draw: left out, the one that fits the window (the home page); the wiki header always shows the wide panorama. */
export interface TitleSceneOptions {
  only?: SceneKind
}

export class TitleScene {
  private readonly screen = document.querySelector<HTMLElement>(SELECTOR.screen)!
  private readonly scene = document.querySelector<HTMLElement>(SELECTOR.scene)!
  private readonly invite = document.querySelector<HTMLElement>(SELECTOR.invite)!
  private readonly logo = document.querySelector<HTMLImageElement>(SELECTOR.logo)!
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  private kind: SceneKind | null = null
  private scale = 1
  private offsetY = 0
  private hen: Hen | null = null
  private building: Promise<void> | null = null

  constructor(private readonly options: TitleSceneOptions = {}) {}

  /** Builds the scene for the current window and lays it out; call again on resize. */
  async layout(): Promise<void> {
    const kind: SceneKind = this.options.only ?? (innerWidth > innerHeight * LANDSCAPE_RATIO ? 'wide' : 'upright')
    if (kind !== this.kind) {
      this.building ??= this.build(kind).finally(() => (this.building = null))
      await this.building
    }
    this.place()
  }

  private async build(kind: SceneKind): Promise<void> {
    const spec = TITLE_SCENE[kind]
    const base = await loadImage(artFile(spec.picture))
    const layers: HTMLElement[] = [base]
    if (spec.sky) {
      const sky = document.createElement('div')
      sky.className = 'ceu'
      sky.style.backgroundImage = `url(${artFile(spec.sky.file)})`
      sky.style.setProperty('--ceu-dur', `${SKY_LOOP_SECONDS}s`)
      layers.push(sky)
    }
    for (const hill of spec.hills) layers.push(await loadImage(artFile(hill)))
    this.scene.replaceChildren(...layers)
    this.kind = kind
    this.hen?.remove()
    this.hen = new Hen(this.scene, spec.henArea, () => this.scale, this.reducedMotion)
  }

  private place(): void {
    if (!this.kind) return
    const spec: TitleSceneSpec = TITLE_SCENE[this.kind]
    const width = this.screen.clientWidth
    const height = this.screen.clientHeight
    // Whole scale that covers the screen; a sliver of grass below is allowed before stepping up.
    this.scale = Math.max(1, Math.ceil(Math.max(width / spec.width, height / spec.height) - SCENE_COVER_TOLERANCE))
    document.documentElement.style.setProperty(CSS_VAR.sceneScale, String(this.scale))
    const k = this.scale
    for (const layer of this.scene.children) {
      if (layer instanceof HTMLImageElement) {
        layer.style.width = `${layer.naturalWidth * k}px`
        layer.style.height = `${layer.naturalHeight * k}px`
      }
    }
    const sky = this.scene.querySelector<HTMLElement>('.ceu')
    if (sky && spec.sky) {
      sky.style.width = `${spec.width * k}px`
      sky.style.height = `${spec.sky.height * k}px`
      sky.style.backgroundSize = `${spec.width * k}px ${spec.sky.height * k}px`
      sky.style.setProperty('--ceu-w', String(spec.width * k))
    }
    const sceneWidth = spec.width * k
    const sceneHeight = spec.height * k
    const x = Math.round(Math.min(0, Math.max(width - sceneWidth, width / 2 - spec.focus.x * k)))
    this.offsetY =
      sceneHeight > height
        ? Math.round(Math.min(0, Math.max(height - sceneHeight, height * 0.5 - spec.focus.y * k)))
        : 0
    this.scene.style.transform = `translate(${x}px, ${this.offsetY}px)`
    this.sizeLogo(width, height)
    this.hen?.limit(Math.floor((this.invite.offsetTop - this.offsetY) / k) - HEN_MARGIN_ABOVE_INVITE)
  }

  private sizeLogo(width: number, height: number): void {
    const scale = Math.min(
      LOGO.maxScale,
      wholeScale(Math.min(width * LOGO.widthShare, LOGO.maxWidth), LOGO.width, LOGO.maxScale),
      wholeScale(height * LOGO.heightShare, LOGO.height, LOGO.maxScale),
    )
    this.logo.style.width = `${LOGO.width * scale}px`
    this.logo.style.height = `${LOGO.height * scale}px`
  }
}
