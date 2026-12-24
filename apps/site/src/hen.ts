/** The hen of the title screen: walks, idles and pecks on the grass in front of the house; a tap makes her run. */
import { HEN, HEN_ACTION, HEN_IMAGE, HEN_INFO, HOME_PICTURE, REDUCED_MOTION } from './constants'
import { loadImage } from './bitmapText'

interface SheetFrame {
  frame: { x: number; y: number; w: number; h: number }
  spriteSourceSize: { x: number; y: number }
  duration: number
}
interface HenSheet {
  frames: Record<string, SheetFrame>
  meta: { pivot: { x: number; y: number }; frameTags: { name: string; from: number; to: number }[] }
}

type Point = { x: number; y: number }

export async function startHen(button: HTMLButtonElement): Promise<void> {
  const [sheet, image] = await Promise.all([
    fetch(HEN_INFO).then((r) => r.json() as Promise<HenSheet>),
    loadImage(HEN_IMAGE),
  ])
  const canvas = button.querySelector('canvas')!
  const context = canvas.getContext('2d')!
  context.imageSmoothingEnabled = false
  const motion = matchMedia(REDUCED_MOTION)
  const names = Object.keys(sheet.frames)
  const { width, height } = HOME_PICTURE
  const { pivot } = sheet.meta
  // Move the foot pivot in the picture's coordinates. Translating the canvas keeps its pixel grid intact when it scales.
  button.style.width = `${(canvas.width / width) * 100}%`
  button.style.transform = `translate(${((-100 * pivot.x) / canvas.width).toFixed(2)}%,${((-100 * pivot.y) / canvas.height).toFixed(2)}%)`
  const position: Point = { x: HEN.x, y: HEN.y }
  const { x0, x1, y0, y1 } = HEN.area
  let goal: Point | null = null
  let running = false
  let waitMs: number = HEN.startMs
  let last = performance.now()
  let side = 'down'
  let tag = ''
  let frame = 0
  let elapsed = 0

  function advance(dt: number): void {
    if (!goal) {
      waitMs -= dt
      if (waitMs >= 0) return
      goal = { x: x0 + Math.random() * (x1 - x0), y: y0 + Math.random() * (y1 - y0) }
    }
    const dx = goal.x - position.x,
      dy = goal.y - position.y
    const distance = Math.hypot(dx, dy)
    const stride = ((running ? HEN.runSpeed : HEN.walkSpeed) * dt) / 1000
    side = dx > 0 ? 'right' : 'left'
    if (distance <= stride) {
      Object.assign(position, goal)
      goal = null
      running = false
      waitMs = HEN.pauseMs.min + Math.random() * HEN.pauseMs.spread
    } else {
      position.x += (dx * stride) / distance
      position.y += (dy * stride) / distance
    }
  }

  function draw(action: string): void {
    const next = `${action}-${side}`
    if (tag !== next) {
      tag = next
      frame = 0
      elapsed = 0
    }
    const row = sheet.meta.frameTags.find((candidate) => candidate.name === tag)!
    if (elapsed > sheet.frames[names[row.from + frame]!]!.duration) {
      elapsed = 0
      frame = (frame + 1) % (row.to - row.from + 1)
    }
    const { frame: f, spriteSourceSize: r } = sheet.frames[names[row.from + frame]!]!
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, f.x, f.y, f.w, f.h, r.x, r.y, f.w, f.h)
    button.style.left = `${(Math.round(position.x) / width) * 100}%`
    button.style.top = `${(Math.round(position.y) / height) * 100}%`
  }

  function tick(now: number): void {
    const dt = Math.min(HEN.stepMaxMs, now - last)
    last = now
    if (motion.matches) {
      side = 'down'
      draw(HEN_ACTION.idle)
      return
    }
    elapsed += dt
    advance(dt)
    const travel = running ? HEN_ACTION.run : HEN_ACTION.walk
    const rest = waitMs < HEN.peckMs ? HEN_ACTION.peck : HEN_ACTION.idle
    draw(goal ? travel : rest)
    requestAnimationFrame(tick)
  }
  button.addEventListener('click', () => {
    if (!motion.matches) {
      running = true
      goal = { x: position.x > (x0 + x1) / 2 ? x0 : x1, y: HEN.runY.min + Math.random() * HEN.runY.spread }
    }
    button
      .querySelector('b')!
      .animate(
        [
          { opacity: 1 },
          { opacity: 1, offset: 0.6 },
          { opacity: 0, transform: motion.matches ? 'none' : `translateY(-${HEN.frightRisePx}px)` },
        ],
        { duration: HEN.frightMs, easing: 'steps(8)' },
      )
  })
  motion.addEventListener('change', () => {
    if (!motion.matches) requestAnimationFrame(tick)
  })
  requestAnimationFrame(tick)
}
