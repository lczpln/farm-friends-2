import type { CharacterLook } from '@ff2/shared'
import Phaser from 'phaser'
import { WEAR_PICTURE } from '../../constants/characterPicker'
import { bodyKey, layerKeys, layersInfoKey, type CharacterLayersInfo } from '../../entities/characterLook'
import { CharacterSheets } from '../../entities/characterSheets'

/** What a picture frames. */
export interface PictureShot {
  /** The picture's middle, this far over the character's foot. */
  focus: number
  /** Leaves the body out: only what the look wears. */
  withoutBody?: boolean
  /** The highest row shown, in art px over the foot; the rows over it are left out. */
  top?: number
}

export interface PictureCut extends PictureShot {
  width: number
  height: number
}

interface PictureRequest {
  look: CharacterLook
  cut: PictureCut
  key: string
  wanted: () => boolean
  answer: (key: string | undefined) => void
}

/**
 * Small pictures of the character wearing something, for the picker. Only the one standing frame of each worn layer
 * is stamped, straight into the small texture: baking the whole look, as a Paperdoll does, is far too slow for a grid
 * of them. They are drawn a grid row at a time (WEAR_PICTURE.together), so a phone never holds many layer sheets; the
 * sheets two rows share (the body, the shirt) stay loaded from one to the next.
 */
export class WearPictures {
  private waiting: PictureRequest[] = []
  private drawing = false
  /** Picture textures drawn, the longest unused first. */
  private readonly drawn = new Set<string>()
  /** Keeps the last row's sheets until the next one has taken its own. */
  private releaseLast: () => void = () => undefined
  private closed = false

  constructor(private readonly scene: Phaser.Scene) {
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.close())
  }

  /** The picture's texture key; undefined when it is no longer `wanted` by its turn or could not be drawn. */
  pictureOf(look: CharacterLook, cut: PictureCut, wanted: () => boolean): Promise<string | undefined> {
    const key = `${WEAR_PICTURE.keyPrefix}${cut.width}x${cut.height}@${cut.focus}${cut.withoutBody ? '-' : ''}:${JSON.stringify(look)}`
    if (this.drawn.has(key)) {
      this.markUsed(key)
      return Promise.resolve(key)
    }
    return new Promise((answer) => {
      this.waiting.push({ look, cut, key, wanted, answer })
      if (!this.drawing) void this.drawWaiting()
    })
  }

  private async drawWaiting(): Promise<void> {
    this.drawing = true
    // let the whole panel ask first, so its first row is drawn together
    await Promise.resolve()
    while (this.waiting.length > 0 && !this.closed) {
      const [row, stale] = this.nextRow()
      for (const request of stale) request.answer(undefined)
      try {
        await this.drawRow(row)
      } catch (error) {
        if (!this.closed) console.error('[picker] could not draw the pictures', error)
      }
      for (const { key, answer } of row) answer(!this.closed && this.drawn.has(key) ? key : undefined)
    }
    this.keepSheets(() => undefined)
    this.drawing = false
  }

  /** Takes the next pictures still wanted off the queue, and the ones before them that no longer are. */
  private nextRow(): [row: PictureRequest[], stale: PictureRequest[]] {
    const row: PictureRequest[] = []
    const stale: PictureRequest[] = []
    while (row.length < WEAR_PICTURE.together) {
      const request = this.waiting.shift()
      if (!request) break
      if (request.wanted()) row.push(request)
      else stale.push(request)
    }
    return [row, stale]
  }

  private async drawRow(row: readonly PictureRequest[]): Promise<void> {
    const toDraw = row.filter(({ key }) => !this.drawn.has(key))
    if (toDraw.length === 0) return
    const plans = toDraw.map((request) => ({ ...request, ...this.layersOf(request) }))
    const release = await CharacterSheets.of(this.scene).acquire(
      this.scene,
      plans.flatMap(({ layers }) => layers),
    )
    if (this.closed) return release()
    this.keepSheets(release)
    for (const { key, cut, layers, info } of plans) if (!this.drawn.has(key)) this.stamp(key, cut, layers, info)
    this.dropOldest()
    // The stamps are drawn at the next render: the sheets must still be there then.
    await new Promise<void>((resolve) => this.scene.game.events.once(Phaser.Core.Events.POST_RENDER, () => resolve()))
  }

  private layersOf({ look, cut }: PictureRequest): { layers: string[]; info: CharacterLayersInfo } {
    const info = this.scene.cache.json.get(layersInfoKey(look)) as CharacterLayersInfo | undefined
    if (!info) throw new Error(`no layer info "${layersInfoKey(look)}": run pnpm art:export`)
    const layers = layerKeys(look, info)
    return { layers: cut.withoutBody ? layers.filter((key) => key !== bodyKey(look)) : layers, info }
  }

  private stamp(key: string, cut: PictureCut, layers: readonly string[], info: CharacterLayersInfo): void {
    const texture = this.scene.textures.addDynamicTexture(key, cut.width, cut.height)
    if (!texture) throw new Error(`cannot make texture "${key}"`)
    const { scale } = WEAR_PICTURE
    const x = Math.round(cut.width / 2) - info.pivot[0] * scale
    const y = Math.round(cut.height / 2) + cut.focus - info.pivot[1] * scale
    for (const layer of layers) {
      // an item with nothing on this side has an empty frame
      if (this.scene.textures.get(layer).has(WEAR_PICTURE.frame))
        texture.stamp(layer, WEAR_PICTURE.frame, x, y, { originX: 0, originY: 0, scale })
    }
    if (cut.top !== undefined) {
      const footY = y + info.pivot[1] * scale
      texture.clear(0, 0, cut.width, Math.max(0, footY - cut.top * scale))
    }
    texture.render()
    this.drawn.add(key)
  }

  private markUsed(key: string): void {
    this.drawn.delete(key)
    this.drawn.add(key)
  }

  private keepSheets(release: () => void): void {
    this.releaseLast()
    this.releaseLast = release
  }

  private dropOldest(): void {
    for (const key of this.drawn) {
      if (this.drawn.size <= WEAR_PICTURE.kept) return
      this.drawn.delete(key)
      this.scene.textures.remove(key)
    }
  }

  private close(): void {
    this.closed = true
    this.keepSheets(() => undefined)
    for (const { answer } of this.waiting) answer(undefined)
    this.waiting = []
    // after the scene's own images are gone
    for (const key of this.drawn) this.scene.textures.remove(key)
    this.drawn.clear()
  }
}
