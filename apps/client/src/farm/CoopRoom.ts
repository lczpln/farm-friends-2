import { coopStations, tileToWorld, vec2, type BuiltCoop, type GameMap, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { CoopHen } from '../entities/CoopHen'
import { HEN_CLUCK_MIN_GAP_MS, HEN_DAY_START_HOUR, HEN_DAY_END_HOUR } from '../constants/coop'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { addPieceImage } from '../world/PieceLayer'

export type Station = { kind: 'animal' | 'nest' | 'feeder'; tile: Vec2; index: number; image: Phaser.GameObjects.Image }
type HenStatus = { fed: boolean; egg: number }
export class CoopRoom {
  private fixtures: Phaser.GameObjects.Image[] = []
  private hens: CoopHen[] = []
  private stations: Station[] = []
  private lastCluck = -Infinity
  readonly sill: Phaser.GameObjects.Image
  constructor(
    private scene: Phaser.Scene,
    readonly map: GameMap,
    readonly size: BuiltCoop,
    depth: number,
    private state: (i: number) => HenStatus | undefined,
    play: (id: string) => void,
  ) {
    this.fixtures = map.pieces.map((piece) =>
      addPieceImage(scene, piece).setDepth(depth + (piece.piece === 'galinheiro-soleira' ? 3 : 2)),
    )
    this.sill = this.fixtures.find((i) => i.name === 'galinheiro-soleira')!
    const sound = (id: string) => {
      if (id !== 'bicar') {
        if (scene.time.now - this.lastCluck < HEN_CLUCK_MIN_GAP_MS) return
        this.lastCluck = scene.time.now
      }
      play(id)
    }
    coopStations(size).forEach(({ nest, feeder }, index) => {
      for (const kind of ['nest', 'feeder'] as const) {
        const tile = kind === 'nest' ? nest : feeder
        const foot = tileToWorld(tile.x, tile.y, vec2())
        const image = scene.add
          .image(0, 0, PIECES_ATLAS_KEY, kind === 'nest' ? 'ninho_empty' : 'comedouro_empty')
          .setDepth(depth + 10 + foot.y)
        this.stations.push({ kind, tile, index, image })
      }
      if (state(index)) this.hens.push(new CoopHen(scene, nest, feeder, map, depth + 10, sound))
    })
  }
  hasEgg(index: number) {
    return (this.state(index)?.egg ?? -1) >= 0
  }
  fit(scale: number) {
    const place = (image: Phaser.GameObjects.Image, tile: Vec2, s: number) => {
      const at = tileToWorld(tile.x, tile.y, vec2())
      image.setScale(scale * s).setPosition(scale * at.x, scale * at.y)
    }
    this.fixtures.forEach((image, i) => place(image, this.map.pieces[i]!.position, 1))
    for (const { tile, image, kind } of this.stations)
      place(
        image,
        tile,
        this.size === 4 ? 1 : kind === 'nest' ? (this.size === 8 ? 0.73 : 0.58) : this.size === 8 ? 0.94 : 0.8,
      )
  }
  hit(x: number, y: number, scale: number) {
    let best: Station | undefined,
      d = Infinity
    for (const s of this.stations) {
      const delta = Math.hypot(s.image.x - x, s.image.y - y - 5 * scale)
      if (delta < d && delta < Math.max(14, 19 * scale)) {
        d = delta
        best = s
      }
    }
    return best
  }
  /** Where a nest or a feeder is drawn (world px). */
  placeOf(index: number, kind: 'nest' | 'feeder'): { x: number; y: number } | undefined {
    return this.stations.find((station) => station.kind === kind && station.index === index)?.image
  }
  feed(index: number) {
    this.hens[index]?.feed()
  }
  update(minute: number, scale: number) {
    const day = minute >= 60 * HEN_DAY_START_HOUR && minute < 60 * HEN_DAY_END_HOUR
    for (const hen of this.hens) hen.update(this.scene.game.loop.delta, day, scale)
    for (const { kind, index, image } of this.stations) {
      const state = this.state(index)
      const frame =
        kind === 'nest'
          ? state && state.egg >= 0
            ? 'ninho_egg'
            : 'ninho_empty'
          : state?.fed
            ? 'comedouro_full'
            : 'comedouro_empty'
      if (image.frame.name !== frame) image.setFrame(frame)
    }
  }
  destroy() {
    for (const image of this.fixtures) image.destroy()
    for (const s of this.stations) s.image.destroy()
    for (const hen of this.hens) hen.destroy()
  }
}
