import type Phaser from 'phaser'
import { atDensity, repairFrame } from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { CharacterSheets } from '../entities/characterSheets'
import { addSheetAnimations, type AsepriteSheet } from '../entities/asepriteSheet'

const KEY = 'personagem_cachorro'
const HOME = 'down-right'
const WAG_INTERVAL = 10000
/** Where he sits, from the doghouse's foot: before its corner, clear of the door and of the water bowl beside it. */
const SPOT = { x: atDensity(-3), y: atDensity(15) }
/** His shadow lies under the sitting body, a little behind the foot point. */
const SHADOW_LIFT = atDensity(1)

/** The repaired frame is the reveal cue on both the owner's and the visitor's screen. */
export class GuardDog {
  private sprite?: Phaser.GameObjects.Sprite
  private shadow?: Phaser.GameObjects.Ellipse
  private release?: () => void
  private loading = false
  private closed = false
  private retryAt = 0
  private players = 0
  private until = 0
  private wagAt = 0

  constructor(
    private scene: Phaser.Scene,
    private house: Phaser.GameObjects.Image,
    private audio: GameAudio,
  ) {
    scene.events.once('shutdown', () => {
      this.closed = true
      this.sprite?.destroy()
      this.shadow?.destroy()
      this.release?.()
    })
  }
  private async load() {
    this.loading = true
    try {
      const release = await CharacterSheets.of(this.scene).acquire(this.scene, [KEY])
      if (this.closed) {
        release()
        return
      }
      this.release = release
      const sheet = this.scene.cache.json.get(KEY) as AsepriteSheet
      const first = Object.values(sheet.frames)[0]!
      const frame = first.sourceSize ?? first.frame
      const pivot = sheet.meta.pivot!
      const x = this.house.x + SPOT.x,
        y = this.house.y + SPOT.y
      this.sprite = this.scene.add
        .sprite(x, y, KEY)
        .setOrigin(pivot.x / frame.w, pivot.y / frame.h)
        .setDepth(DEPTH.worldSprites + y)
      this.shadow = this.scene.add
        .ellipse(x, y - SHADOW_LIFT, atDensity(14), atDensity(5), 0x2d1a13, 0.35)
        .setDepth(DEPTH.shadows)
      addSheetAnimations(this.sprite, KEY, sheet)
      this.wag()
      this.audio.load([SOUND.dogHappy, SOUND.dogBark], () => {
        if (!this.closed) this.audio.play(SOUND.dogHappy)
      })
    } catch {
      if (!this.closed) this.retryAt = this.scene.time.now + 3000
    } finally {
      this.loading = false
    }
  }
  get active() {
    return this.house.frame.name === repairFrame('casinha', 1)
  }
  update(count: number) {
    const now = this.scene.time.now
    const arrived = count > this.players
    this.players = count
    if (!this.sprite) {
      if (!this.loading && now >= this.retryAt && this.active) void this.load()
      return
    }
    if (arrived) {
      this.wag()
      this.audio.play(SOUND.dogHappy)
    } else if (now >= this.wagAt) this.wag()
    else if (now >= this.until) this.sprite.play('sentar-' + HOME, true)
  }
  private wag() {
    this.sprite?.play('abanar-' + HOME)
    this.until = this.scene.time.now + 1300
    this.wagAt = this.until + WAG_INTERVAL
  }
  warn(at?: { x: number; y: number }) {
    this.audio.play(SOUND.dogBark)
    if (!this.sprite) return
    const dir = !at ? HOME : (at.y < this.sprite.y ? 'up-' : 'down-') + (at.x < this.sprite.x ? 'left' : 'right')
    this.sprite.play('latir-' + dir)
    this.until = this.scene.time.now + 1400
    this.wagAt = this.until + WAG_INTERVAL
  }
}
