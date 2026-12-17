/** The hen of the title screen: walks, idles and pecks on the grass in front of the house; a tap makes her run. */
import { HEN, HEN_ACTION, HEN_IMAGE, HEN_INFO, type TitleSceneSpec } from './constants'
import { drawText, loadImage } from './bitmapText'

interface SheetFrame {
  frame: { x: number; y: number; w: number; h: number }
  spriteSourceSize: { x: number; y: number }
  duration: number
}
interface HenSheet {
  frames: Record<string, SheetFrame>
  meta: { pivot: { x: number; y: number }; frameTags: { name: string; from: number; to: number }[] }
}
interface Loaded {
  sheet: HenSheet
  image: HTMLImageElement
  frameNames: string[]
}

let loaded: Promise<Loaded> | null = null
function loadSheet(): Promise<Loaded> {
  loaded ??= Promise.all([fetch(HEN_INFO).then((r) => r.json() as Promise<HenSheet>), loadImage(HEN_IMAGE)]).then(
    ([sheet, image]) => ({ sheet, image, frameNames: Object.keys(sheet.frames) }),
  )
  return loaded
}

type Direction = 'left' | 'right' | 'up' | 'down'
const randomIn = (range: { min: number; spread: number }): number => range.min + Math.random() * range.spread

export class Hen {
  private readonly canvas = document.createElement('canvas')
  private readonly context: CanvasRenderingContext2D
  private x: number
  private y: number
  private floorY: number
  private topY: number
  private side: 'left' | 'right' = 'right'
  private tag = `${HEN_ACTION.idle}-down`
  private frame = 0
  private frameMs = 0
  private target: { x: number; y: number } | null = null
  private waitMs: number = HEN.pauseMs.min
  private running = false
  private alive = true
  private last = 0

  constructor(
    private readonly scene: HTMLElement,
    private readonly area: TitleSceneSpec['henArea'],
    private readonly scale: () => number,
    private readonly reducedMotion: boolean,
  ) {
    const context = this.canvas.getContext('2d')
    if (!context) throw new Error('no 2d canvas')
    this.context = context
    this.canvas.width = HEN.width
    this.canvas.height = HEN.height
    this.canvas.className = 'galinha'
    this.canvas.setAttribute('role', 'img')
    this.canvas.setAttribute('aria-label', 'Galinha')
    context.imageSmoothingEnabled = false
    this.x = (area.x0 + area.x1) / 2
    this.floorY = area.y1
    this.topY = area.y0
    this.y = this.floorY - 10
    this.canvas.addEventListener('pointerdown', (event) => {
      event.stopPropagation()
      this.fright()
    })
    scene.append(this.canvas)
    void loadSheet().then(() => {
      this.last = performance.now()
      requestAnimationFrame((now) => this.step(now))
    })
  }

  /** Keeps her feet above `maxY` (image px), so she never walks behind the invite panel. */
  limit(maxY: number): void {
    this.floorY = Math.min(this.area.y1, maxY)
    this.topY = Math.min(this.area.y0, this.floorY - 30)
    this.y = Math.min(this.y, this.floorY)
  }

  remove(): void {
    this.alive = false
    this.canvas.remove()
  }

  private pickGoal(): void {
    if (Math.random() < HEN.restShare) {
      this.target = null
      this.waitMs = randomIn(HEN.pauseMs)
      this.setTag(`${HEN_ACTION.peck}-${this.side}`)
      return
    }
    this.target = this.randomSpot()
  }

  private randomSpot(): { x: number; y: number } {
    return {
      x: this.area.x0 + Math.random() * (this.area.x1 - this.area.x0),
      y: this.topY + Math.random() * (this.floorY - this.topY),
    }
  }

  private fright(): void {
    this.running = true
    const farSide = this.x < (this.area.x0 + this.area.x1) / 2 ? this.area.x1 : this.area.x0
    this.target = { x: farSide, y: this.randomSpot().y }
    void this.bubble()
  }

  private async bubble(): Promise<void> {
    const k = this.scale()
    const text = await drawText('hud', HEN.frightLine, k)
    text.className = 'balao'
    text.style.transform = `translate(${Math.round(this.x * k - (text.width * k) / 2)}px, ${Math.round((this.y - 34) * k)}px)`
    this.scene.append(text)
    text.animate(
      [
        { translate: '0 0', opacity: 1 },
        { translate: `0 ${-HEN.frightRisePx * k}px`, opacity: 0 },
      ],
      {
        duration: HEN.frightMs,
        easing: 'steps(6)',
      },
    )
    setTimeout(() => text.remove(), HEN.frightMs)
  }

  private setTag(tag: string): void {
    if (tag === this.tag) return
    this.tag = tag
    this.frame = 0
    this.frameMs = 0
  }

  private move(deltaMs: number): void {
    if (this.target) {
      const dx = this.target.x - this.x
      const dy = this.target.y - this.y
      const distance = Math.hypot(dx, dy)
      const reach = ((this.running ? HEN.runSpeed : HEN.walkSpeed) * deltaMs) / 1000
      if (distance <= reach) {
        this.x = this.target.x
        this.y = this.target.y
        this.target = null
        this.running = false
        this.waitMs = randomIn(HEN.arriveMs)
        this.setTag(`${HEN_ACTION.idle}-${this.side}`)
        return
      }
      this.x += (dx / distance) * reach
      this.y += (dy / distance) * reach
      const direction: Direction =
        Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'
      if (direction === 'left' || direction === 'right') this.side = direction
      this.setTag(`${this.running ? HEN_ACTION.run : HEN_ACTION.walk}-${direction}`)
      return
    }
    this.waitMs -= deltaMs
    if (this.waitMs <= 0) this.pickGoal()
  }

  private step(now: number): void {
    if (!this.alive) return
    const deltaMs = Math.min(HEN.stepMaxMs, now - this.last)
    this.last = now
    void loadSheet().then(({ sheet, image, frameNames }) => {
      if (!this.alive) return
      requestAnimationFrame((time) => this.step(time))
      if (!this.reducedMotion) this.move(deltaMs)
      const tag = sheet.meta.frameTags.find((candidate) => candidate.name === this.tag)
      if (!tag) return
      const entry = sheet.frames[frameNames[tag.from + this.frame] ?? '']
      if (!entry) return
      this.frameMs += deltaMs
      if (this.frameMs >= entry.duration) {
        this.frameMs = 0
        this.frame = (this.frame + 1) % (tag.to - tag.from + 1)
        if (this.tag.startsWith(HEN_ACTION.peck) && this.frame === 0 && !this.target && this.waitMs <= 0)
          this.setTag(`${HEN_ACTION.idle}-${this.side}`)
      }
      this.context.clearRect(0, 0, HEN.width, HEN.height)
      const { frame, spriteSourceSize } = entry
      this.context.drawImage(
        image,
        frame.x,
        frame.y,
        frame.w,
        frame.h,
        spriteSourceSize.x,
        spriteSourceSize.y,
        frame.w,
        frame.h,
      )
      const k = this.scale()
      this.canvas.style.width = `${HEN.width * k}px`
      this.canvas.style.height = `${HEN.height * k}px`
      this.canvas.style.transform = `translate(${Math.round(this.x - sheet.meta.pivot.x) * k}px, ${Math.round(this.y - sheet.meta.pivot.y) * k}px)`
    })
  }
}
