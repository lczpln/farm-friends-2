import {
  barnStations,
  tileToWorld,
  vec2,
  MILK_ITEM_OF,
  type GameMap,
  type BuiltBarn,
  type EnterReply,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import {
  ANIMAL_DAY_START_HOUR,
  ANIMAL_DAY_END_HOUR,
  ANIMAL_CALL_EVERY_MS,
  ANIMAL_CALL_MIN_GAP_MS,
  MILK_MS,
} from '../constants/barn'
import { CharacterSheets } from '../entities/characterSheets'
import { addSheetAnimations, type AsepriteSheet } from '../entities/asepriteSheet'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { ICONS_KEY } from '../constants/entry'
import { iconFrame } from '../ui/icons'
import { addPieceImage } from '../world/PieceLayer'
import type { Station } from './CoopRoom'
type View = { kind: string; fed: boolean; milk: number }
type Image = Phaser.GameObjects.Image
const interval = () => ANIMAL_CALL_EVERY_MS[0] + Math.random() * (ANIMAL_CALL_EVERY_MS[1] - ANIMAL_CALL_EVERY_MS[0])
type Stall = ReturnType<typeof barnStations>[number] & {
  image: Image
  bucket?: Image
  badge?: Phaser.GameObjects.Arc
  animal?: Phaser.GameObjects.Sprite
  call: number
  eat: number
  milk: number
  fed: boolean
}
export class BarnRoom {
  private fixtures: Image[]
  readonly sill: Image
  readonly stalls: Stall[]
  private release?: () => void
  private closed = false
  private lastCall = -Infinity
  private ready = false
  private scale = 1
  constructor(
    private scene: Phaser.Scene,
    readonly map: GameMap,
    size: BuiltBarn,
    private depth: number,
    private state: (i: number) => View | undefined,
    private play: (id: string) => void,
    arrivals?: EnterReply['arrivals'],
  ) {
    this.fixtures = map.pieces.map((p) => addPieceImage(scene, p).setDepth(depth + 2))
    this.sill = this.fixtures.find((i) => i.name === 'galinheiro-soleira_celeiro')!
    this.stalls = barnStations(size).map((s) => ({
      ...s,
      image: scene.add
        .image(0, 0, PIECES_ATLAS_KEY, s.side ? 'baia_side-empty' : 'baia_empty')
        .setOrigin(51 / (s.side ? 107 : 105), 48 / (s.side ? 74 : 75)),
      call: interval(),
      eat: 0,
      milk: 0,
      fed: false,
    }))
    for (const a of arrivals ?? []) {
      const s = this.stalls[a.stall]
      if (s) s.call = 0
    }
    scene.events.once('shutdown', this.destroy, this)
    this.loadAnimals()
  }
  private loadAnimals() {
    const scene = this.scene
    void CharacterSheets.of(scene)
      .acquire(scene, ['personagem_vaca', 'personagem_cabra'])
      .then((release) => {
        if (this.closed) {
          release()
          return
        }
        this.release = release
        this.ready = true
      })
      .catch(() => {
        if (!this.closed)
          this.scene.time.delayedCall(3000, () => {
            if (!this.closed) this.loadAnimals()
          })
      })
  }
  private spawn(stall: Stall, kind: 'vaca' | 'cabra') {
    const key = 'personagem_' + kind,
      sheet = this.scene.cache.json.get(key) as AsepriteSheet
    const first = Object.values(sheet.frames)[0]!,
      frame = first.sourceSize ?? first.frame,
      pivot = sheet.meta.pivot!
    stall.animal = this.scene.add.sprite(0, 0, key).setOrigin(pivot.x / frame.w, pivot.y / frame.h)
    addSheetAnimations(stall.animal, key, sheet)
    stall.badge = this.scene.add.circle(0, 0, 12, 0xffedc9).setStrokeStyle(1.5, 0x572c20)
    stall.bucket = this.scene.add.image(0, 0, ICONS_KEY, iconFrame(this.scene, MILK_ITEM_OF[kind]))
    this.placeStall(stall)
  }
  private placeStall(s: Stall) {
    const at = tileToWorld(s.position.x, s.position.y, vec2()),
      d = this.depth + 10 + at.y,
      x = at.x * this.scale,
      y = at.y * this.scale
    s.image.setScale(this.scale).setPosition(x, y).setDepth(d)
    s.animal
      ?.setScale(this.scale * 0.61)
      .setPosition(x + (s.side ? 11 : -11) * this.scale, y + 7 * this.scale)
      .setDepth(d + 1)
    s.bucket
      ?.setDisplaySize(19 * this.scale, 19 * this.scale)
      .setPosition(x, y - 44 * this.scale)
      .setDepth(this.depth + 501)
    s.badge
      ?.setPosition(x, y - 44 * this.scale)
      .setScale(this.scale)
      .setDepth(this.depth + 500)
  }
  fit(scale: number) {
    this.scale = scale
    this.fixtures.forEach((image, i) => {
      const p = this.map.pieces[i]!.position,
        at = tileToWorld(p.x, p.y, vec2())
      image.setScale(scale).setPosition(at.x * scale, at.y * scale)
    })
    for (const s of this.stalls) this.placeStall(s)
  }
  hit(x: number, y: number, scale: number) {
    let best: Station | undefined,
      d = Infinity
    const test = (image: Image, kind: Station['kind'], index: number, tile: Vec2, dx: number, dy: number) => {
      const r = Math.hypot(x - image.x - dx * scale, y - image.y - dy * scale)
      if (r < d && r < Math.max(14, 20 * scale)) {
        d = r
        best = { image, kind, index, tile }
      }
    }
    this.stalls.forEach((s, i) => {
      if (s.bucket?.visible) test(s.bucket, 'animal', i, s.approach, 0, 0)
      test(s.image, 'feeder', i, s.feeder, s.side ? -20 : 20, -22)
      if (s.animal) test(s.image, 'animal', i, s.approach, s.side ? 14 : -14, -7)
    })
    return best
  }
  trough(index: number) {
    const s = this.stalls[index]!
    return { x: s.image.x + (s.side ? -20 : 20) * this.scale, y: s.image.y - 22 * this.scale }
  }
  feed(index: number) {
    this.stalls[index]!.eat = 1800
  }
  readyMilk(index: number) {
    const view = this.state(index)
    return view && view.milk >= 0 && (view.kind === 'vaca' || view.kind === 'cabra') ? view.kind : undefined
  }
  milk(index: number) {
    this.stalls[index]!.milk = MILK_MS
  }
  update(minute: number) {
    const day = minute >= 60 * ANIMAL_DAY_START_HOUR && minute < 60 * ANIMAL_DAY_END_HOUR,
      dt = this.scene.game.loop.delta
    this.stalls.forEach((s, i) => {
      const view = this.state(i),
        full = !!view?.fed
      if (full !== s.fed) {
        s.fed = full
        s.image.setFrame((s.side ? 'baia_side-' : 'baia_') + (full ? 'full' : 'empty'))
        if (full && day) this.feed(i)
      }
      if (!this.ready || !view || (view.kind !== 'vaca' && view.kind !== 'cabra')) return
      if (!s.animal) this.spawn(s, view.kind)
      s.bucket!.setVisible(view.milk >= 0 && s.milk <= 0)
      s.badge!.setVisible(s.bucket!.visible)
      if (day) s.call -= dt
      if ((day || s.call === 0) && s.call <= 0 && this.scene.time.now - this.lastCall >= ANIMAL_CALL_MIN_GAP_MS) {
        this.play(view.kind)
        this.lastCall = this.scene.time.now
        s.call = interval()
      }
      const activity = s.milk > 0 ? 'ordenhada' : s.eat > 0 ? 'comer' : day ? 'idle' : 'dormir'
      const out = s.side ? 'down-right' : 'down-left',
        towards = s.side ? 'up-left' : 'up-right'
      s.animal!.play(activity + '-' + (activity === 'comer' ? towards : out), true)
      s.milk -= dt
      s.eat -= dt
    })
  }
  destroy() {
    if (this.closed) return
    this.closed = true
    this.scene.events.off('shutdown', this.destroy, this)
    for (const image of this.fixtures) image.destroy()
    for (const s of this.stalls) {
      s.image.destroy()
      s.bucket?.destroy()
      s.badge?.destroy()
      s.animal?.destroy()
    }
    this.release?.()
  }
}
