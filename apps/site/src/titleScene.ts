/**
 * The title screen's picture: the game's upright title scene on phones (sky drifting under two hill layers) or the
 * wide panorama, drawn at a whole scale and placed so the house stays in view, on the wiki.
 */
import {
  CSS_VAR,
  LANDSCAPE_RATIO,
  LOGO,
  SCENE_COVER_TOLERANCE,
  SELECTOR,
  SKY_LOOP_SECONDS,
  TITLE_SCENE,
  artFile,
  type TitleSceneSpec,
} from './constants'
import { loadImage } from './bitmapText'

type SceneKind = keyof typeof TITLE_SCENE

export class TitleScene {
  private readonly screen = document.querySelector<HTMLElement>(SELECTOR.screen)!
  private readonly scene = document.querySelector<HTMLElement>(SELECTOR.scene)!
  private readonly logo = document.querySelector<HTMLImageElement>(SELECTOR.logo)!
  private kind: SceneKind | null = null
  private scale = 1
  private building: Promise<void> | null = null

  /** Builds the scene for the current window and lays it out; call again on resize. */
  async layout(): Promise<void> {
    while (this.building || this.kind !== this.sceneKind()) {
      const kind = this.sceneKind()
      this.building ??= this.build(kind).finally(() => (this.building = null))
      await this.building
    }
    this.place()
  }

  private sceneKind(): SceneKind {
    return innerWidth > innerHeight * LANDSCAPE_RATIO ? 'wide' : 'upright'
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
    const titleBottom = this.sizeLogo(width, height) + LOGO.signSpace
    const centered = height * 0.5 - spec.focus.y * k
    const y = Math.round(Math.min(0, Math.max(height - sceneHeight, centered, titleBottom - spec.roofY * k)))
    this.scene.style.transform = `translate(${x}px, ${y}px)`
  }

  private sizeLogo(width: number, height: number): number {
    const fit = Math.min(
      LOGO.maxScale,
      (width * LOGO.widthShare) / LOGO.width,
      (height * LOGO.heightShare) / LOGO.height,
    )
    // Keep enlarged pixels whole, but allow shrinking the sign on short screens.
    const scale = fit < 1 ? fit : Math.floor(fit)
    this.logo.style.width = `${Math.round(LOGO.width * scale)}px`
    return LOGO.height * scale
  }
}
