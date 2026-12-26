import Phaser from 'phaser'
import { TAP_MAX_TRAVEL_ART_PX } from '../../constants/input'
import { SOUND } from '../../constants/audio'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_LAYER, MEAL_RING, WEATHER_LAYER } from '../../constants/hud'
import { THEFT_DISC } from '../../constants/theft'
import { UI_DEPTH } from '../../constants/ui'
import type { PlayerStore } from '../../state/PlayerStore'
import { DURATION_ICON, waitWords } from '../duration'
import { iconFrame } from '../icons'
import { prefersReducedMotion, pressFeel } from '../kit/feel'
import { ensurePipTexture } from '../kit/Pip'
import { TagNote } from '../kit/TagNote'
import { JAR_NOTE } from '../../constants/porchJar'
import { DropShadow } from './DropShadow'
import { mealClock, paintRing } from './hudMath'

/** The ring counts down outside the last meal, keeping its colours and silhouette clear. */
export class MealTag {
  private readonly canvas: Phaser.Textures.CanvasTexture
  private readonly pixels: ImageData
  private readonly disc: Phaser.GameObjects.Image
  private readonly icon: Phaser.GameObjects.Image
  private readonly hit = new Phaser.Geom.Circle(MEAL_RING.size / 2, MEAL_RING.size / 2, THEFT_DISC.touch / 2)
  private readonly ring: Phaser.GameObjects.Image
  private readonly shadow: DropShadow
  private shown = 0
  private readonly shield: Phaser.GameObjects.Rectangle
  private readonly note: TagNote

  constructor(
    scene: Phaser.Scene,
    private readonly store: PlayerStore,
    beforeOpen: () => boolean,
    private readonly play: (sound: string) => void,
  ) {
    const { key, size, iconSize } = MEAL_RING
    ensurePipTexture(scene, THEFT_DISC)
    if (scene.textures.exists(key)) scene.textures.remove(key)
    this.canvas = scene.textures.createCanvas(key, size, size)!
    this.pixels = this.canvas.context.createImageData(size, size)
    this.disc = scene.add
      .image(0, 0, THEFT_DISC.key)
      .setDepth(UI_DEPTH + HUD_LAYER.base)
      .setScrollFactor(0)
    this.ring = scene.add
      .image(0, 0, key)
      .setDepth(UI_DEPTH + HUD_LAYER.icon)
      .setScrollFactor(0)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, 'forno'))
      .setDisplaySize(iconSize, iconSize)
      .setDepth(UI_DEPTH + HUD_LAYER.number)
      .setScrollFactor(0)
    this.shadow = new DropShadow(scene, this.ring, HUD_LAYER.shadow)
    // As on the porch jar, the next tap dismisses the tag. On the HUD that tap belongs to the tag alone.
    this.shield = scene.add
      .rectangle(0, 0, 1, 1, 0, 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + WEATHER_LAYER.dim)
      .setInteractive()
      .setVisible(false)
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.close())
    this.note = new TagNote(scene, () => this.ring.y + size / 2, {
      ...JAR_NOTE,
      layer: WEATHER_LAYER.content,
      staysOnTap: true,
      onHide: () => this.raise(false),
    })
    const dismiss = () => this.close()
    scene.input.keyboard?.on('keydown-ESC', dismiss)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.keyboard?.off('keydown-ESC', dismiss))
    this.visible(false)
    let down = false
    this.ring
      .setInteractive(this.hit, Phaser.Geom.Circle.Contains)
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        down = true
        if (!prefersReducedMotion()) pressFeel(scene, [this.disc, this.ring])
      })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_MOVE, (p: Phaser.Input.Pointer) => {
        if (Math.hypot(p.x - p.downX, p.y - p.downY) > TAP_MAX_TRAVEL_ART_PX) down = false
      })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
        down = false
      })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        if (!down) return
        down = false
        const clock = mealClock(store.doc, store.now())
        if (!clock) return
        if (this.isOpen) return this.close()
        if (!beforeOpen()) return
        this.read(clock)
        this.play(SOUND.open)
      })
  }

  owns(object: Phaser.GameObjects.GameObject) {
    return object === this.ring || object === this.shield
  }

  get isOpen() {
    return !!this.note.shown
  }

  private read(clock: NonNullable<ReturnType<typeof mealClock>>) {
    const { x, y } = this.ring
    const half = MEAL_RING.size / 2
    this.note.show(
      {
        name: 'Saciedade',
        line: waitWords(clock.remaining),
        lineIcon: DURATION_ICON,
        locked: false,
      },
      { x, y: y - half },
      { x, y: y + half },
    )
    this.raise(true)
  }

  private raise(open: boolean) {
    this.shield.setVisible(open)
    this.disc.setDepth(UI_DEPTH + (open ? WEATHER_LAYER.clock : HUD_LAYER.base))
    this.ring.setDepth(UI_DEPTH + (open ? WEATHER_LAYER.clockIcon : HUD_LAYER.icon))
    this.icon.setDepth(UI_DEPTH + (open ? WEATHER_LAYER.clockIcon : HUD_LAYER.number))
    this.shadow.setLayer(open ? WEATHER_LAYER.clockShadow : HUD_LAYER.shadow)
  }

  close() {
    if (!this.isOpen) return
    this.note.hide()
    this.play(SOUND.close)
  }

  get isVisible() {
    return this.ring.visible
  }

  place(firstX: number, y: number, besideThief: boolean) {
    const x = firstX + (besideThief ? (THEFT_DISC.size + MEAL_RING.size) / 2 + MEAL_RING.gapLeft : 0)
    // Keep the extra finger room on the outside when the two discs share a row.
    this.hit.x = besideThief ? this.hit.radius : MEAL_RING.size / 2
    const { width, height } = this.ring.scene.scale
    this.shield.setDisplaySize(width, height)
    this.disc.setPosition(x, y)
    this.icon.setPosition(x, y)
    this.ring.setPosition(x, y)
    this.shadow.follow()
    if (this.isOpen) {
      const clock = mealClock(this.store.doc, this.store.now())
      if (clock) this.read(clock)
    }
  }

  private visible(show: boolean) {
    this.disc.setVisible(show)
    this.ring.setVisible(show)
    this.icon.setVisible(show)
    this.shadow.setVisible(show)
  }

  update(now: number) {
    const clock = mealClock(this.store.doc, now)
    if (!clock) {
      if (this.ring.visible) this.visible(false)
      this.close()
      return
    }
    if (!this.ring.visible) this.visible(true)
    const frame = iconFrame(this.ring.scene, clock.product)
    const changed = String(this.icon.frame.name) !== String(frame)
    if (changed) this.icon.setFrame(frame)
    if (!changed && this.shown === clock.share) return
    if (this.isOpen) this.read(clock)
    this.shown = clock.share
    paintRing(this.pixels.data, clock.share, clock.share, MEAL_RING)
    this.canvas.context.putImageData(this.pixels, 0, 0)
    this.canvas.refresh()
  }
}
