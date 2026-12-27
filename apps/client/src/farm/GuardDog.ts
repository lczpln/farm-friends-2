import type Phaser from 'phaser'
import { atDensity, GUARD_DOG_SPOT, parseRepairsView, repairFrame, type Vec2 } from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { DogStory, type DogStoryParts } from './DogStory'
import { DogPlaque } from './DogPlaque'
import type { Player } from '../entities/Player'
import { WILD_SWING } from '../constants/wilds'
import { ACTION } from '../constants/interaction'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { CharacterSheets } from '../entities/characterSheets'
import { addSheetAnimations, type AsepriteSheet } from '../entities/asepriteSheet'

const KEY = 'personagem_cachorro'
const HOME = 'down-right'
const WAG_INTERVAL = 10000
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
  private carried = false
  private repairs?: string
  private plaque?: DogPlaque

  readonly story: DogStory
  constructor(
    private scene: Phaser.Scene,
    private house: Phaser.GameObjects.Image,
    private audio: GameAudio,
    /** The ground under his house while the owner carries it; undefined while it stands. */
    private groundUnderHouse: () => Vec2 | undefined,
    parts: DogStoryParts,
  ) {
    this.story = new DogStory(scene, house, groundUnderHouse, audio, parts)
    scene.events.once('shutdown', () => {
      this.closed = true
      this.sprite?.destroy()
      this.shadow?.destroy()
      this.story.destroy()
      this.plaque?.destroy()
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
      this.sprite = this.scene.add.sprite(0, 0, KEY).setOrigin(pivot.x / frame.w, pivot.y / frame.h)
      this.shadow = this.scene.add.ellipse(0, 0, atDensity(14), atDensity(5), 0x2d1a13, 0.35)
      this.sitByHouse(this.sprite, this.shadow)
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
  update(count: number, repairs?: string) {
    // Read the confirmed farm nameplate for both owner and visitors. No parsing or drawing per frame.
    const changed = this.repairs !== repairs
    const renamed = changed && this.repairs !== undefined && !!this.sprite
    this.repairs = repairs
    let celebrate = false
    if (changed) {
      const { dogName: name, dogPlaque } = parseRepairsView(repairs)
      this.story.confirm(dogPlaque)
      if (name) {
        this.plaque ??= new DogPlaque(this.scene)
        celebrate = this.plaque.write(name) && renamed
      }
    }
    this.plaque?.follow(this.house, this.active)
    const now = this.scene.time.now
    const arrived = count > this.players
    this.players = count
    if (!this.sprite) {
      if (!this.loading && now >= this.retryAt && this.active) void this.load()
      return
    }
    if (this.story.update(this.sprite, this.shadow!)) return
    const landed = this.sitByHouse(this.sprite, this.shadow!)
    if (arrived || landed || celebrate) {
      this.wag()
      this.audio.play(SOUND.dogHappy)
    } else if (now >= this.wagAt) this.wag()
    else if (now >= this.until) this.sprite.play('sentar-' + HOME, true)
  }
  /** Keeps him by his house, up in the air with it while the owner carries it. True as it lands. */
  private sitByHouse(sprite: Phaser.GameObjects.Sprite, shadow: Phaser.GameObjects.Ellipse): boolean {
    const { house } = this
    const ground = this.groundUnderHouse()
    const y = house.y + GUARD_DOG_SPOT.y
    sprite.setPosition(house.x + GUARD_DOG_SPOT.x, y).setDepth(ground ? house.depth + 1 : DEPTH.worldSprites + y)
    const under = ground ?? house
    shadow
      .setPosition(under.x + GUARD_DOG_SPOT.x, under.y + GUARD_DOG_SPOT.y - SHADOW_LIFT)
      .setDepth(ground ? house.depth - 1 : DEPTH.shadows)
    const landed = this.carried && !ground
    this.carried = !!ground
    return landed
  }
  /** A brief empty-handed stoop. Walking away interrupts it as for any work cycle. */
  pet(player: Player) {
    const { cycle, impactMs, durationMs } = WILD_SWING[ACTION.gather]
    if (!this.active || !this.sprite || player.isDoing(cycle)) return
    player.startWork(cycle)
    this.scene.time.delayedCall(impactMs, () => {
      if (!player.isDoing(cycle)) return
      this.story.pet()
      this.wag()
      this.audio.play(SOUND.dogHappy)
    })
    this.scene.time.delayedCall(durationMs, () => {
      if (player.isDoing(cycle)) player.endWork()
    })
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
