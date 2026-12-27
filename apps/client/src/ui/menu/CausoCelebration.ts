import type Phaser from 'phaser'
import { causoMemories, type CausoId } from '@ff2/shared'
import { SOUND } from '../../constants/audio'
import { CAUSO_ALBUM, CAUSO_PAGES } from '../../constants/causoAlbum'
import { NOTICE_SCENE } from '../../constants/entryArt'
import { LABEL_FONT_KEY, TOAST_LAYER, UI_DEPTH } from '../../constants/ui'
import type { PlayerStore } from '../../state/PlayerStore'
import { addIcon } from '../icons'
import { prefersReducedMotion } from '../kit/feel'
import { TOAST_PRESENTED } from '../kit/Toast'
import { drawCausoStamp } from './causoStamp'

export interface CelebrationSource {
  feet(): { x: number; y: number }
  blocked(): boolean
}
interface CelebrationHost extends CelebrationSource {
  top(): number
  play(id: string, pitch?: number, gain?: number): void
  open(id: CausoId): void
}
const depth = UI_DEPTH + TOAST_LAYER.paper

/** Seed from the joining doc, including unread pages. Only live endings should play the fanfare. */
export function watchEndings(store: PlayerStore, notify: (id: CausoId) => void) {
  const known = new Set(causoMemories(store.doc))
  return store.watch(
    (doc) => doc.story.seen.length,
    () => {
      for (const id of causoMemories(store.doc)) {
        if (known.has(id)) continue
        known.add(id)
        if (store.doc.story.unreadCausos?.includes(id)) notify(id)
      }
    },
  )
}

export class CausoCelebration {
  private readonly owned = new WeakSet<Phaser.GameObjects.GameObject>()
  private readonly queue: CausoId[] = []
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly store: PlayerStore,
    private readonly host: CelebrationHost,
  ) {
    const stop = watchEndings(store, (id) => {
      this.queue.push(id)
      if (this.queue.length === 1) this.next()
    })
    scene.events.once('shutdown', stop)
  }
  owns(object: Phaser.GameObjects.GameObject) {
    return this.owned.has(object)
  }

  private next() {
    this.scene.time.delayedCall(120, () => {
      const id = this.queue[0]
      if (!id) return
      if (!this.store.doc.story.unreadCausos?.includes(id)) {
        this.queue.shift()
        this.next()
      } else if (this.host.blocked()) this.next()
      else {
        this.host.play(SOUND.windChime, -2, 0.8)
        if (!prefersReducedMotion()) this.sparkles()
        this.scene.time.delayedCall(390, () => this.show(id))
      }
    })
  }

  private sparkles() {
    const { scene } = this
    const { x, y } = this.host.feet()
    for (let i = 0; i < 19; i++) {
      const angle = i * 2.4
      const radius = 40 + (i % 5) * 14
      const spark = scene.add
        .graphics()
        .setScrollFactor(0)
        .setDepth(depth)
        .setPosition(x, y - 30)
      spark.fillStyle(0xffb422, 0.2).fillCircle(0, 0, 10).fillStyle(0xffad16, 0.35).fillCircle(0, 0, 6)
      spark.fillStyle(0xffbc39).fillRect(-2, -7, 4, 14).fillRect(-7, -2, 14, 4)
      spark.fillStyle(0xfff7b0).fillRect(-1, -5, 2, 10).fillRect(-5, -1, 10, 2)
      spark.setScale(0.55 + (i % 3) * 0.32)
      scene.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * radius,
        y: y - 60 + Math.sin(angle) * radius * 0.76,
        alpha: { value: 0, ease: 'Cubic.easeIn' },
        scale: { value: 0.2, ease: 'Cubic.easeIn' },
        delay: (i % 4) * 75,
        duration: 1200,
        ease: 'Sine.easeOut',
        onComplete: () => spark.destroy(),
      })
    }
  }

  private show(id: CausoId) {
    const { scene, host } = this
    if (host.blocked() || !this.store.doc.story.unreadCausos?.includes(id)) {
      this.queue.shift()
      this.next()
      return
    }
    const scale = Math.min(1, (scene.scale.width - 16) / 332)
    const top = host.top() + 40
    const note = scene.add
      .container(scene.scale.width / 2, top)
      .setDepth(depth + 1)
      .setScrollFactor(0)
      .setScale(scale)
    const title = scene.add.bitmapText(-85, 13, LABEL_FONT_KEY, CAUSO_PAGES[id].title).setOrigin(0, 0.5)
    title.setScale(Math.min(1.22, 200 / title.width))
    const print = scene.add.container(-124, 0).setScale(0.84)
    note.add([
      scene.add.image(0, 0, NOTICE_SCENE.frame).setDisplaySize(332, 80),
      scene.add.image(0, 0, NOTICE_SCENE.paper).setDisplaySize(320, 68),
      print,
      addIcon(scene, -100, -19, CAUSO_ALBUM.star).setDisplaySize(22, 22),
      scene.add.bitmapText(-85, -15, LABEL_FONT_KEY, 'Novo causo no álbum!').setScale(0.87).setOrigin(0, 0.5),
      title,
      addIcon(scene, 135, 0, 'seta-direita').setDisplaySize(24, 24),
    ])
    drawCausoStamp(print, id, 0)
    host.play(SOUND.letter)
    const still = prefersReducedMotion()
    if (!still)
      scene.tweens.add({
        targets: note.setAlpha(0).setY(top - 22),
        y: top,
        alpha: 1,
        duration: 330,
        ease: 'Back.easeOut',
      })
    this.owned.add(note)
    scene.events.emit(TOAST_PRESENTED)
    const close = () => {
      scene.events.off(TOAST_PRESENTED, close)
      timeout.remove()
      scene.tweens.killTweensOf(note)
      note.destroy()
      this.queue.shift()
      if (this.queue.length) this.next()
    }
    const timeout = scene.time.delayedCall(5500, () => {
      note.disableInteractive()
      if (still) close()
      else scene.tweens.add({ targets: note, alpha: 0, duration: 220, onComplete: close })
    })
    scene.events.once(TOAST_PRESENTED, close)
    note
      .setSize(332, 80)
      .setInteractive()
      .on('pointerup', (pointer: Phaser.Input.Pointer) => {
        if (pointer.getDistance() >= 10 || host.blocked()) return
        close()
        host.open(id)
      })
  }
}
