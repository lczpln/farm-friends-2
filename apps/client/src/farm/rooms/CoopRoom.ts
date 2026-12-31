import { COOP_FILES, coopStations, tileToWorld, vec2, type BuiltCoop, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { CoopHen } from '../../entities/CoopHen'
import { HEN_CLUCK_MIN_GAP_MS, HEN_DAY_START_HOUR, HEN_DAY_END_HOUR, STATION_SIZE } from '../../constants/coop'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { COOP_LOOK, ROOM_LAYER } from '../../constants/interiors'
import { FarmRoom } from './FarmRoom'

export type Station = { kind: 'animal' | 'nest' | 'feeder'; tile: Vec2; index: number; image: Phaser.GameObjects.Image }
type HenStatus = { fed: boolean; egg: number }
export class CoopRoom extends FarmRoom {
  private hens: CoopHen[] = []
  private stations: Station[] = []
  private lastCluck = -Infinity
  constructor(
    scene: Phaser.Scene,
    size: BuiltCoop,
    depth: number,
    private state: (i: number) => HenStatus | undefined,
    play: (id: string) => void,
  ) {
    super(scene, COOP_FILES[size], depth, COOP_LOOK)
    const people = depth + ROOM_LAYER.people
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
          .setDepth(people + foot.y)
        this.pictures.add(image, foot, STATION_SIZE[size][kind])
        this.stations.push({ kind, tile, index, image })
      }
      if (state(index)) this.hens.push(new CoopHen(scene, nest, feeder, this.map, people, sound))
    })
  }
  hasEgg(index: number) {
    return (this.state(index)?.egg ?? -1) >= 0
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
  override update(minute: number) {
    const day = minute >= 60 * HEN_DAY_START_HOUR && minute < 60 * HEN_DAY_END_HOUR
    for (const hen of this.hens) hen.update(this.scene.game.loop.delta, day, this.scale)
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
  override destroy() {
    super.destroy()
    for (const hen of this.hens) hen.destroy()
  }
}
