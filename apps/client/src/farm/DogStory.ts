import type Phaser from 'phaser'
import {
  dogStoryStage,
  FARM_MSG,
  GUARD_DOG_SPOT,
  findPath,
  tileToWorld,
  worldToTile,
  vec2,
  type CollisionGrid,
  type Vec2,
} from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { PLAQUE_FONT_KEY } from '../constants/entry'
import { ENTRY_SCENE } from '../constants/entryArt'
import { sendIfOpen, type SendableRoom } from '../net/sendIfOpen'
import { addIcon } from '../ui/icons'
import type { PlayerStore } from '../state/PlayerStore'
import type { WorldWalker } from '../world/WorldWalker'
import { DogPlaque, PORCH_PLAQUE } from './DogPlaque'

type Image = Phaser.GameObjects.Image
type Sprite = Phaser.GameObjects.Sprite

export interface DogStoryParts {
  home: Image | undefined
  store: PlayerStore
  collision: () => CollisionGrid
  walker: () => WorldWalker
  room: SendableRoom
  owner: boolean
}

function woodenBoard(scene: Phaser.Scene) {
  const wood = scene.add.image(0, 0, ENTRY_SCENE.button).setDisplaySize(80, 32)
  const paw = addIcon(scene, 0, 0, 'pegada-lobo').setDisplaySize(26, 26).setTint(0x582918)
  const group = scene.add.container(0, 0, [wood, paw]).setDepth(DEPTH.bubbles + 3)
  return { group, paw }
}

/** Only a live, acknowledged interaction starts a sequence. On reconnect just restore the saved props. */
export class DogStory {
  private waitUntil = 0
  private pending?: 'dig' | 'turn'
  private playing = false
  private board?: ReturnType<typeof woodenBoard>
  private sign?: DogPlaque
  private name?: string
  private origin?: Vec2
  private lift = false
  private unwatch?: () => void

  constructor(
    private scene: Phaser.Scene,
    private kennel: Image,
    private ground: () => Vec2 | undefined,
    private audio: GameAudio,
    private parts: DogStoryParts,
  ) {
    if (parts.owner) {
      this.lift = dogStoryStage(parts.store.doc) === 'lift'
      this.unwatch = parts.store.watch(dogStoryStage, (stage) => {
        this.lift = stage === 'lift'
      })
    }
  }

  get busy() {
    return this.playing || !!this.pending
  }

  confirm(name?: string) {
    this.name = name
  }

  pet() {
    if (
      !this.busy &&
      this.parts.owner &&
      dogStoryStage(this.parts.store.doc) === 'pet' &&
      sendIfOpen(this.parts.room, FARM_MSG.petDog)
    ) {
      this.pending = 'dig'
      this.waitUntil = this.scene.time.now + 3000
    }
  }

  uncover(id: number, x: number, y: number) {
    if (this.busy || !this.ground() || !this.board || !this.parts.owner || !this.parts.home || !this.lift) return false
    const tap = this.scene.cameras.main.getWorldPoint(x, y)
    const { group } = this.board
    if (Math.abs(tap.x - group.x) > 28 || Math.abs(tap.y - group.y) > 21) return false
    if (!sendIfOpen(this.parts.room, FARM_MSG.uncoverPlaque, id)) return false
    this.waitUntil = this.scene.time.now + 3000
    this.pending = 'turn'
    return true
  }

  update(dog: Sprite, shadow: Phaser.GameObjects.Ellipse) {
    if (this.playing) {
      shadow.setPosition(dog.x, dog.y - 2)
      return true
    }
    const { home, owner } = this.parts
    if (this.pending === 'turn' && this.name && home && this.board) {
      // Give the house and its rider time to land, including on a local server.
      if (this.ground()) return false
      dog.setPosition(this.kennel.x + GUARD_DOG_SPOT.x, this.kennel.y + GUARD_DOG_SPOT.y).setDepth(DEPTH.handedItems)
      shadow.setDepth(DEPTH.shadows)
      this.pending = undefined
      this.playing = true
      this.reveal(dog, home, this.board, this.name)
      return true
    }
    if (this.scene.time.now > this.waitUntil) this.pending = undefined
    if (this.name && home) {
      if (!this.sign) {
        this.sign = new DogPlaque(this.scene, true)
        this.sign.write(this.name)
      }
      this.sign.follow(home, true)
      this.board?.group.destroy()
      this.board = undefined
      return false
    }
    if (!owner) return false
    const lift = this.lift
    if (this.pending === 'dig' && lift) {
      this.pending = undefined
      this.playing = true
      this.dig(dog)
      return true
    }
    if (lift && !this.pending) {
      // The find stays where the house was, even while the preview is dragged away.
      const lifted = !!this.ground()
      this.origin ??= vec2(this.kennel.x, this.kennel.y)
      if (!lifted) {
        this.origin.x = this.kennel.x
        this.origin.y = this.kennel.y
      }
      const { group } = (this.board ??= woodenBoard(this.scene))
      const pulse = Math.sin(this.scene.time.now / 220)
      group
        .setPosition(this.origin.x + (lifted ? 0 : 9), this.origin.y + (lifted ? 7 : 16) + pulse)
        .setAngle(lifted ? -6 : 21)
        .setScale(lifted ? 0.54 + pulse * 0.03 : 0.24)
        .setVisible(this.kennel.visible)
        .setDepth(lifted ? DEPTH.bubbles + 3 : this.kennel.depth + 0.15)
    }
    return false
  }

  private dig(dog: Sprite) {
    const { scene } = this
    dog.play('walk-up-right')
    dog.anims.timeScale = 1.65
    const { x, y } = dog
    scene.tweens.add({
      targets: dog,
      x: x + 5,
      y: y - 7,
      scaleY: 0.84,
      duration: 135,
      yoyo: true,
      repeat: 4,
      onComplete: () => {
        dog.anims.timeScale = 1
        dog.play('abanar-down-right')
        this.playing = false
      },
    })
    for (let i = 0; i < 5; i++)
      scene.time.delayedCall(120 + 270 * i, () => {
        for (let j = 0; j < 4; j++) {
          const chip = scene.add
            .rectangle(x + 9, y - 8, 3 + (j % 2), 3, [0x673b21, 0xaa6e43, 0x815536, 0xc6965a][j])
            .setDepth(dog.depth + 1)
          scene.tweens.add({
            targets: chip,
            x: x - 4 - j * 5,
            y: y - 19 + j * 2,
            angle: 130,
            duration: 140,
            onComplete: () => {
              scene.tweens.add({
                targets: chip,
                y: y + 4 + j,
                alpha: 0,
                duration: 175,
                onComplete: () => chip.destroy(),
              })
            },
          })
        }
      })
  }

  private reveal(dog: Sprite, home: Image, board: ReturnType<typeof woodenBoard>, name: string) {
    const { scene, parts } = this
    const { group, paw } = board
    parts.walker().lookAt(group.x, group.y - 26, 400)
    scene.tweens.add({ targets: group, y: group.y - 68, angle: 0, scale: 1.42, ease: 'Back.easeOut', duration: 540 })
    scene.tweens.add({
      targets: group,
      scaleX: 0,
      delay: 930,
      duration: 180,
      onComplete: () => {
        paw.destroy()
        const label = scene.add.bitmapText(0, 0, PLAQUE_FONT_KEY, name.toLocaleUpperCase('pt-BR')).setOrigin(0.5)
        label.setScale(Math.min(70 / label.width, 20 / label.height), 20 / label.height)
        group.add(label)
        this.audio.play(SOUND.dogHappy)
        scene.tweens.add({ targets: group, scaleX: 1.42, duration: 240, ease: 'Back.easeOut' })
      },
    })
    scene.time.delayedCall(2550, () => {
      scene.tweens.add({
        targets: group,
        x: dog.x + 10,
        y: dog.y - 12,
        angle: -8,
        scale: 0.35,
        duration: 420,
        ease: 'Quad.easeIn',
        onComplete: () => this.deliver(dog, home, group),
      })
    })
  }

  private deliver(dog: Sprite, home: Image, board: Phaser.GameObjects.Container) {
    const { scene, parts } = this
    parts.walker().track(dog)
    dog.setDepth(DEPTH.handedItems)
    // Follow the same ground paths as the farmer, including when either house has moved.
    const start = vec2(dog.x, dog.y)
    const door = vec2(home.x - 108, home.y + 56)
    const path = findPath(
      parts.collision(),
      worldToTile(start.x, start.y, vec2()),
      worldToTile(door.x, door.y, vec2()),
      0.15,
    ).map((p) => tileToWorld(p.x, p.y, vec2()))
    if (!path.length) path.push(door)
    const back = path.slice(0, -1).reverse().concat(start)
    const run = (route: Vec2[], done: () => void, carry = false) => {
      const point = route.shift()
      if (!point) return done()
      const { x, y } = point
      const dx = x - dog.x,
        dy = y - dog.y
      dog.play('walk-' + (dy < 0 ? 'up-' : 'down-') + (dx < 0 ? 'left' : 'right'))
      dog.anims.timeScale = 1.55
      scene.tweens.add({
        targets: dog,
        x,
        y,
        duration: Math.max(90, Math.hypot(dx, dy) * 5),
        onUpdate: () => {
          if (carry) board.setPosition(dog.x + Math.sign(dx) * 10, dog.y - 12 + Math.sin(scene.time.now / 55) * 1.5)
        },
        onComplete: () => {
          dog.anims.timeScale = 1
          run(route, done, carry)
        },
      })
    }
    run(
      path,
      () => {
        dog.play('abanar-up-right')
        scene.tweens.add({
          targets: board,
          x: home.x + PORCH_PLAQUE.x - home.displayOriginX,
          y: home.y + PORCH_PLAQUE.y - home.displayOriginY,
          angle: 26.5,
          scale: 0.48,
          duration: 530,
          ease: 'Quad.easeOut',
          onComplete: () => {
            board.destroy()
            this.board = undefined
            this.sign = new DogPlaque(scene, true)
            this.sign.write(this.name!)
            this.sign.follow(home, true)
            this.audio.play(SOUND.dogHappy)
            dog.play('abanar-down-right')
            scene.time.delayedCall(1280, () => {
              parts.walker().recentre()
              run(back, () => {
                dog.play('abanar-down-right')
                this.playing = false
              })
            })
          },
        })
      },
      true,
    )
  }

  destroy() {
    this.unwatch?.()
    this.sign?.destroy()
    this.board?.group.destroy()
  }
}
