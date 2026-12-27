import {
  canSeeReflection,
  fountainInView,
  fountainNight,
  towerRestored,
  nextCausoBeat,
  FOUNTAIN,
  MAP_ID,
  VILLAGE_MSG,
  VISIBLE_RAIN_MM,
  type MapPiece,
  type Vec2,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { RESTORATION } from '../constants/donation'
import { LIGHT_MAP_DEPTH } from '../constants/lighting'
import { BIOME_SIGN } from '../constants/trail'
import { viewOf } from '../world/viewWindow'
import { FOUNTAIN_JETS } from '../constants/water'
import { UI_DEPTH } from '../constants/ui'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import { prefersReducedMotion } from '../ui/kit/feel'
import type { WorldWalker } from '../world/WorldWalker'
import { MIRROR, fade, reflectionPainter } from './fountainReflection'

const KEY = 'fountain-reflection'

interface Parts {
  scene: Phaser.Scene
  room: Room
  audio: GameAudio
  store: PlayerStore
  walker: WorldWalker
  piece: MapPiece
  image: Phaser.GameObjects.Image
  band: () => { top: number; bottom: number } | undefined
}

export class FountainStory {
  private ripple?: Phaser.GameObjects.Graphics
  private nearby = false
  private listenFrom = Infinity
  private listeningUntil = 0
  private soundedAt?: number
  private checkAt = 0
  private waitingUntil = 0
  private film?: (dt: number) => void
  private ready = false

  constructor(private readonly parts: Parts) {
    parts.scene.events.once('shutdown', () => {
      if (parts.scene.textures.exists(KEY)) parts.scene.textures.remove(KEY)
    })
  }

  arrive() {
    this.listenFrom = this.parts.scene.time.now + BIOME_SIGN.totalMs + 1000
  }

  /** Only a confirmed sighting while the player is here gets a ring. A restored save never replays it. */
  private listen(t: number, feet: Vec2) {
    const { scene, room, piece, image, band, store, audio } = this.parts
    if (this.listeningUntil) {
      if (store.doc.story.seen.includes(FOUNTAIN.heard)) {
        this.listeningUntil = 0
        this.soundedAt = t
        audio.play(RESTORATION.bell, -9, 0.62)
      } else if (t > this.listeningUntil) this.listeningUntil = 0
      else return
    }
    if (this.soundedAt !== undefined) {
      const age = t - this.soundedAt
      if (age > 2600) {
        this.ripple?.destroy()
        this.ripple = undefined
        this.soundedAt = undefined
        this.listenFrom = Infinity
        return
      }
      const g = (this.ripple ??= scene.add.graphics().setDepth(LIGHT_MAP_DEPTH + 1))
      g.clear()
      bellSpray(g, image, age)
      return
    }
    if (t < this.listenFrom || t < this.checkAt) return
    this.checkAt = t + 200
    if (nextCausoBeat(store.doc.story.seen, 'sino') !== FOUNTAIN.heard) {
      this.listenFrom = Infinity
      return
    }
    if (document.hidden || !image.visible || !towerRestored((room.state as { donated?: number }).donated ?? 0)) return
    if (Math.hypot(feet.x - piece.position.x, feet.y - piece.position.y) > FOUNTAIN.reach) return
    const night = fountainNight(store.doc.id, store.now())
    if (night === undefined) return
    const visible = band()
    if (!visible || !scene.cache.audio.exists(RESTORATION.bell)) return
    const cam = scene.cameras.main
    const { x, y, width } = viewOf(cam)
    const view = { left: x, right: x + width, top: y + visible.top / cam.zoom, bottom: y + visible.bottom / cam.zoom }
    if (!fountainInView(image, view)) return
    if (sendIfOpen(room, VILLAGE_MSG.heardFountain, { night, view })) this.listeningUntil = t + 4500
  }

  get showing() {
    return !!this.film
  }

  update(dt: number, minute: number, rainMm: number, feet: Vec2) {
    if (this.film) {
      this.film(dt)
      return
    }
    const { scene, room, store, image, piece } = this.parts
    const t = scene.time.now
    if (this.waitingUntil) {
      if (store.doc.story.seen.includes(FOUNTAIN.reflection)) {
        this.waitingUntil = 0
        this.ripple?.clear()
        this.play()
        return
      }
      if (t > this.waitingUntil) this.waitingUntil = 0
    }
    if (!this.ready && !store.doc.story.seen.includes(FOUNTAIN.clue)) {
      this.listen(t, feet)
      return
    }
    this.ready = canSeeReflection(store.doc, (room.state as { donated?: number }).donated ?? 0, {
      map: MAP_ID.village,
      minute,
      raining: rainMm >= VISIBLE_RAIN_MM,
    })
    if (!this.ready) {
      this.ripple?.destroy()
      this.ripple = undefined
      this.nearby = false
      return
    }
    const near = Math.hypot(feet.x - piece.position.x, feet.y - piece.position.y) <= FOUNTAIN.reach
    if (near && !this.nearby) this.parts.audio.play(RESTORATION.bell, -9, 0.48)
    this.nearby = near
    const g = (this.ripple ??= scene.add.graphics().setDepth(LIGHT_MAP_DEPTH + 1))
    g.clear()
    const x = image.x - 17,
      y = image.y - 11
    for (let i = 0; i < 2; i++) {
      const phase = (t / 2250 + i / 2) % 1
      g.lineStyle(1, 0x9ce9ff, (1 - phase) * 0.9).strokeEllipse(x, y, 5 + 26 * phase, 2 + 12 * phase, 18)
    }
    const glow = 0.6 + 0.35 * Math.sin(t / 238)
    g.fillStyle(0x9febff, glow * 0.3)
      .fillCircle(x, y, 5)
      .fillStyle(0xfce9a3, glow)
      .fillRect(x - 3, y, 7, 1)
      .fillRect(x, y - 4, 1, 9)
  }

  tap(x: number, y: number, walk: (piece: MapPiece, arrive: () => void) => void) {
    const { image, piece, scene, room } = this.parts
    if (!this.ready || !image.getBounds().contains(x, y)) return false
    if (!this.waitingUntil)
      walk(piece, () => {
        if (this.ready && sendIfOpen(room, VILLAGE_MSG.inspectFountain)) this.waitingUntil = scene.time.now + 4500
      })
    return true
  }

  private play() {
    const { scene, walker, image, audio } = this.parts
    const camera = scene.cameras.main
    const texture = scene.textures.createCanvas(KEY, MIRROR.width, MIRROR.height)!
    const draw = reflectionPainter(scene, texture.getContext())
    const dim = scene.add
      .rectangle(0, 0, 1, 1, 0x030c20)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH - 3)
    const picture = scene.add
      .image(0, 0, KEY)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH - 2)
    const still = prefersReducedMotion()
    walker.lookAt(image.x, image.y - 12, still ? 0 : 840)
    this.ready = false
    let time = 0,
      lastFrame = -1
    this.film = (dt) => {
      const prev = time
      time += dt / 1000
      if (prev < 2.2 && time >= 2.2) audio.play(RESTORATION.bell, -5, 0.76)
      if (prev < 4.4 && time >= 4.4) audio.play(RESTORATION.bell, -7, 0.62)
      if (prev < 8.95 && time >= 8.95) audio.play(SOUND.drawWater, 3, 0.68)
      const open = fade(time, 0.32, 1.9) * (1 - fade(time, 9.5, MIRROR.duration))
      const frame = Math.floor(time * 20)
      if (frame !== lastFrame) {
        draw(time)
        texture.refresh()
        lastFrame = frame
      }
      const { width, height } = camera
      const base = Math.min((width * 0.91) / MIRROR.width, (height * 0.78) / MIRROR.height, 3)
      dim.setDisplaySize(width, height).setAlpha(0.82 * open)
      picture
        .setPosition(width / 2, height / 2)
        .setScale(still ? base : 0.32 + (base - 0.32) * open)
        .setAlpha(fade(time, 0.4, 0.95) * (1 - fade(time, 9.65, 10.7)))
      if (time >= MIRROR.duration) {
        picture.destroy()
        dim.destroy()
        scene.textures.remove(KEY)
        walker.recentre()
        this.film = undefined
      }
    }
    this.film(0)
  }
}

/** The jet rises out of the carved nozzle, splits, then falls into the existing two pools.
 * A short pulse, not a change to the fountain's looping water or its night lighting. */
function bellSpray(g: Phaser.GameObjects.Graphics, image: Phaser.GameObjects.Image, age: number) {
  const left = Math.round(image.x - image.displayOriginX)
  const top = Math.round(image.y - image.displayOriginY)
  const spout = left + 51
  for (const landing of FOUNTAIN_JETS) {
    const endX = left + landing.x,
      endY = top + landing.y
    const side = Math.sign(endX - spout)
    for (let i = 0; i < 19; i++) {
      const spray = i % 4 === 3
      const flight = 820 + (spray ? (i % 3) * 65 : 0)
      const t = (age - i * 28) / flight
      if (t < 0 || t > 1) continue
      const height = 29 - (spray ? (i % 5) * 3 : 0)
      const x = Math.round(spout + side + (endX - spout + side * (spray ? 9 : 0)) * t)
      const y = Math.round(top + 5 + (landing.y - 5) * t - 4 * height * t * (1 - t))
      const length = spray ? 2 : Math.round(2 + Math.abs(t - 0.35) * 4)
      g.fillStyle(0x499ed5, 0.8).fillRect(x - 1, y, 3, length)
      g.fillStyle(i % 3 === 0 ? 0xe0faff : 0x92dfff, 1).fillRect(x, y, 1, length - 1)
    }
    for (let i = 0; i < 3; i++) {
      const phase = (age - 790 - i * 260) / 1240
      if (phase < 0 || phase > 1) continue
      g.lineStyle(1, 0xbbeaff, (1 - phase) * 0.96).strokeEllipse(endX, endY, 4 + 28 * phase, 2 + 14 * phase, 20)
      if (phase > 0.32) continue
      const p = phase / 0.32
      for (const direction of [-1, 1]) {
        g.fillStyle(0xdaf6ff, 1 - p).fillRect(
          Math.round(endX + direction * p * 8),
          Math.round(endY - 25 * p * (1 - p)),
          2,
          2,
        )
      }
    }
  }
}
