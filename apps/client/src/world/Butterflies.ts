import type Phaser from 'phaser'
import { AMBIENT_TEXTURE, BUTTERFLIES } from '../constants/ambient'
import { between } from './ambientRandom'
import { fireflyOffset } from './ambientShapes'
import { depthOfFoot } from './depth'

/** Drawn px by px: W wing, S its shaded edge, B body. Open, half closed, closed. */
const WINGS: readonly (readonly string[])[] = [
  ['..WW...WW..', '.WWWW.WWWW.', '.WWWWBWWWW.', '..WWWBWWW..', '..SWWBWWS..', '..SSWBWSS..', '...S.B.S...'],
  ['...W...W...', '..WWW.WWW..', '..WWWBWWW..', '...WWBWW...', '...SWBWS...', '...SSBSS...', '.....B.....'],
  ['.....WW....', '....WWW....', '....WWB....', '....SWB....', '....SSB....', '.....SB....', '......B....'],
]
const WING_COLOURS: Readonly<Record<string, string>> = { W: '#ffffff', S: '#cfc3ae', B: '#4a3328' }
const WING_WIDTH = WINGS[0]![0]!.length
const WING_HEIGHT = WINGS[0]!.length
/** Drawn in front of the plants it visits, never behind a leaf. */
const IN_FRONT = 60

type Flower = Phaser.GameObjects.Image
type Spot = { x: number; y: number }

interface Butterfly {
  image: Phaser.GameObjects.Image
  phase: number
  flower: Flower | undefined
  /** When it flies on to another flower, and when it may look for one again (scene ms). */
  leavesAt: number
  looksAt: number
  /** Where it is over the ground, on its way to its flower or there. */
  at: Spot
  height: number
  alpha: number
}

const flowerHeight = (flower: Flower): number | undefined => {
  for (const [start, height] of Object.entries(BUTTERFLIES.flowers)) {
    if (flower.frame.name.startsWith(start)) return height
  }
  return undefined
}

/** Pieces and crops a butterfly visits. */
export const isFlower = (image: Flower): boolean => flowerHeight(image) !== undefined

/**
 * Butterflies over the flowers in view on open days (Lucas 2026-12-24): each dances round a flower for a while, flies
 * on to one near it, and joins the view again when the player walks away from it. Looks only, a few pooled sprites.
 */
export class Butterflies {
  private readonly flies: Butterfly[] = []
  private readonly offset: Spot = { x: 0, y: 0 }
  /** Plants that may be in flower now (the crops), read when a butterfly looks for its next one. */
  blooms: () => readonly Flower[] = () => []
  /** How open the air is (clearAirOf): they stay hidden in rain and fog. */
  clearAir = 1

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly flowers: readonly Flower[],
  ) {
    for (let n = 0; n < BUTTERFLIES.count; n++) {
      this.flies.push({
        image: scene.add.image(0, 0, wingTexture(scene), 0).setTint(BUTTERFLIES.tints[n]!).setVisible(false),
        phase: n / BUTTERFLIES.count,
        flower: undefined,
        leavesAt: 0,
        looksAt: 0,
        at: { x: 0, y: 0 },
        height: 0,
        alpha: 0,
      })
    }
  }

  update(minute: number, deltaMs: number): void {
    const out = minute >= BUTTERFLIES.from && minute < BUTTERFLIES.to && this.clearAir >= BUTTERFLIES.fromClearAir
    const ms = this.scene.time.now
    for (const fly of this.flies) this.move(fly, out, ms, deltaMs)
  }

  private move(fly: Butterfly, out: boolean, ms: number, deltaMs: number): void {
    const { image, at } = fly
    const here = out && fly.flower !== undefined && fly.flower.visible && this.inView(at)
    const fade = deltaMs / BUTTERFLIES.fadeMs
    fly.alpha = Math.max(0, Math.min(1, fly.alpha + (here ? fade : -fade)))
    image.setVisible(fly.alpha > 0)
    const looking = fly.alpha === 0 ? !here : ms >= fly.leavesAt
    if (out && looking && ms >= fly.looksAt) this.pickFlower(fly, ms)
    if (!fly.flower || fly.alpha === 0) return
    const share = Math.min(1, (BUTTERFLIES.speed * deltaMs) / 1000 / Math.max(1, distance(at, fly.flower)))
    at.x += (fly.flower.x - at.x) * share
    at.y += (fly.flower.y - at.y) * share
    fly.height += ((flowerHeight(fly.flower) ?? fly.height) - fly.height) * share
    const offset = fireflyOffset(ms, fly.phase, BUTTERFLIES.wander, BUTTERFLIES.wanderMs, this.offset)
    const wing = Math.floor(ms / BUTTERFLIES.wingMs + fly.phase * WINGS.length)
    image
      .setPosition(Math.round(at.x + offset.x), Math.round(at.y - fly.height + offset.y))
      .setDepth(depthOfFoot(at.y) + IN_FRONT)
      .setFrame(BUTTERFLIES.wingFrames[wing % BUTTERFLIES.wingFrames.length]!)
      .setAlpha(fly.alpha)
  }

  /** One in view goes on to a flower near it; one out of view (and faded) comes back at any flower in view. */
  private pickFlower(fly: Butterfly, ms: number): void {
    const faded = fly.alpha === 0
    fly.looksAt = ms + BUTTERFLIES.lookMs
    const free = [...this.flowers, ...this.blooms().filter(isFlower)].filter(
      (flower) =>
        flower.visible &&
        this.inView(flower) &&
        (faded || distance(flower, fly.at) < BUTTERFLIES.reach) &&
        !this.flies.some((other) => other.flower === flower),
    )
    const next = free[Math.floor(Math.random() * free.length)]
    if (!next) return
    fly.flower = next
    fly.leavesAt = ms + between(BUTTERFLIES.stayMs)
    if (!faded) return
    fly.at.x = next.x
    fly.at.y = next.y
    fly.height = flowerHeight(next) ?? 0
  }

  private inView({ x, y }: Spot): boolean {
    return this.scene.cameras.main.worldView.contains(x, y)
  }
}

const distance = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y)

/** The three wing positions side by side, painted once per game. */
function wingTexture(scene: Phaser.Scene): string {
  const key = AMBIENT_TEXTURE.butterfly
  if (scene.textures.exists(key)) return key
  const sheet = scene.textures.createCanvas(key, WING_WIDTH * WINGS.length, WING_HEIGHT)!
  WINGS.forEach((rows, frame) => {
    rows.forEach((row, y) => {
      for (let x = 0; x < WING_WIDTH; x++) {
        const colour = WING_COLOURS[row[x]!]
        if (!colour) continue
        sheet.context.fillStyle = colour
        sheet.context.fillRect(frame * WING_WIDTH + x, y, 1, 1)
      }
    })
    sheet.add(frame, 0, frame * WING_WIDTH, 0, WING_WIDTH, WING_HEIGHT)
  })
  sheet.refresh()
  return key
}
