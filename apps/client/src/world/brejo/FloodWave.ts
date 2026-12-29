import type Phaser from 'phaser'
import type { BrejoTide } from '@ff2/shared'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { prefersReducedMotion } from '../../ui/kit/feel'
import { depthOfFoot } from '../../world/depth'
import { bankLimit, bend, WaveBands, waveHeight, waveSpan } from './waveBands'
import { deckRise } from './land'
import { clamp, crest, ripple, sprite, type Image } from './MarshAtlas'

const sheetKey = 'brejo-onda-cheia'
const frames = Array.from({ length: 6 }, (_, index) => sheetKey + '-' + (index + 1))

/** Each Atelier frame has transparent padding. The filtered sample immediately outside the
 * strip must see its neighbour across the seam, even at fractional zoom. Pack this once. */
function waveSheet(scene: Phaser.Scene) {
  if (scene.textures.exists(sheetKey)) return
  const width = waveSpan + 2
  const sheet = scene.textures.createCanvas(sheetKey, width, waveHeight * frames.length)!
  for (let index = 0; index < frames.length; index++) {
    const { source, cutX, cutY } = scene.textures.getFrame(PIECES_ATLAS_KEY, frames[index]!)
    const art = source.image as CanvasImageSource
    const y = index * waveHeight
    sheet.context.drawImage(art, cutX + waveSpan, cutY, 1, waveHeight, 0, y, 1, waveHeight)
    sheet.context.drawImage(art, cutX + 1, cutY, waveSpan, waveHeight, 1, y, waveSpan, waveHeight)
    sheet.context.drawImage(art, cutX + 1, cutY, 1, waveHeight, waveSpan + 1, y, 1, waveHeight)
    sheet.add(frames[index]!, 0, 0, y, width, waveHeight)
  }
  sheet.refresh()
}

/** Follow the collision front. The line under the moving lip is always hidden by the body of the wave. */
export class FloodWave {
  private readonly slices = new WaveBands()
  private readonly bands: Image[] = []
  private readonly foam: Image[] = []
  private readonly drops: Image[] = []
  private readonly reduced = prefersReducedMotion()
  private showing = false
  constructor(private scene: Phaser.Scene) {
    waveSheet(scene)
  }
  private hide() {
    for (const group of [this.bands, this.foam, this.drops]) for (const image of group) image.setVisible(false)
  }
  update(time: number, tide: BrejoTide, y: number, visible: boolean) {
    if (!visible) {
      if (this.showing) this.hide()
      this.showing = false
      return
    }
    this.showing = true
    const cam = this.scene.cameras.main
    const alpha = clamp((1 - tide.dryFraction) * 35)
    const age = this.reduced ? 0 : time
    const depth = depthOfFoot(y + deckRise)
    const first = cam.worldView.x
    const width = cam.worldView.width
    const frame = frames[Math.floor(age / 115) % frames.length]!
    this.slices.update(first, width, y, age)
    let count = 0
    for (; count < this.slices.count; count++) {
      const run = this.slices.runs[count]!
      const image = (this.bands[count] ??= this.scene.add.image(0, 0, sheetKey, frame).setOrigin(0))
      if (image.frame.name !== frame) image.setFrame(frame)
      const source = run.source + 1
      image
        .setVisible(true)
        .setDepth(depth)
        .setPosition(run.x - source, run.top)
        .setCrop(source, run.start, run.width, run.end - run.start)
        .setAlpha(alpha)
    }
    for (; count < this.bands.length; count++) this.bands[count]!.setVisible(false)
    let i = 0
    for (let x = Math.floor((first - 45) / 57) * 57; x < first + width + 45; x += 57, i++) {
      if (!this.foam[i]) {
        this.foam.push(sprite(this.scene, 'espuma', cam, depth))
        this.drops.push(sprite(this.scene, 'respingo', cam, depth))
      }
      const spray = this.drops[i]!,
        wake = this.foam[i]!
      const phase = age + x * 17 + 50000
      const xw = x + Math.sin(phase / 510) * 7
      const yw = y - 60 + 10 * Math.sin(phase / 780)
      const inside = yw > Math.abs(xw) / 2 + 24 && y + 20 < bankLimit(xw)
      wake.setVisible(inside)
      if (!inside) {
        spray.setVisible(false)
        continue
      }
      crest(wake, xw, yw, phase)
      wake.setDepth(depth + 0.1).setAlpha(alpha * (0.36 + 0.19 * Math.sin(phase / 320)))
      ripple(spray, xw, y + bend(x, age) - 1, this.reduced ? 1 : (phase % 2040) / 760, true)
      spray.setDepth(depth + 0.2).setAlpha(alpha * spray.alpha)
    }
    for (; i < this.foam.length; i++) {
      this.foam[i]!.setVisible(false)
      this.drops[i]!.setVisible(false)
    }
  }
}
