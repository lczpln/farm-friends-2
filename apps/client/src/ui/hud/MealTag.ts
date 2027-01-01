import Phaser from 'phaser'
import { TAP_MAX_TRAVEL_ART_PX } from '../../constants/input'
import { SOUND } from '../../constants/audio'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_LAYER, MEAL_RING, WEATHER_LAYER } from '../../constants/hud'
import { COUNT_DISC } from '../../constants/countDisc'
import { MEAL_TEXT } from '../../constants/meals'
import { UI_DEPTH } from '../../constants/ui'
import type { PlayerStore } from '../../state/PlayerStore'
import { DURATION_ICON, waitWords } from '../duration'
import { iconFrame } from '../icons'
import { prefersReducedMotion, pressFeel } from '../kit/feel'
import { ensurePipTexture } from '../kit/Pip'
import { OnFirstOpen } from '../window/OnFirstOpen'
import { MealNote, type MealWords } from './MealNote'
import { DropShadow } from './DropShadow'
import { mealClock, paintRing } from './hudMath'

/** The ring shows how full the belly is, falling by the minute, outside the last meal, keeping its colours and silhouette clear. */
export class MealTag {
  private readonly canvas: Phaser.Textures.CanvasTexture
  private readonly pixels: ImageData
  private readonly disc: Phaser.GameObjects.Image
  private readonly icon: Phaser.GameObjects.Image
  private readonly hit = new Phaser.Geom.Circle(MEAL_RING.size / 2, MEAL_RING.size / 2, COUNT_DISC.touch / 2)
  private readonly ring: Phaser.GameObjects.Image
  private readonly shadow: DropShadow
  /** The share the ring is at or on its way to (unset before the first look at the belly), and the one painted now. */
  private target: number | undefined
  private painted = 0
  private rise: Phaser.Tweens.Tween | undefined
  private readonly note: OnFirstOpen<MealNote>

  constructor(
    scene: Phaser.Scene,
    private readonly store: PlayerStore,
    beforeOpen: () => boolean,
    private readonly play: (sound: string) => void,
  ) {
    const { key, size, iconSize } = MEAL_RING
    ensurePipTexture(scene, COUNT_DISC)
    if (scene.textures.exists(key)) scene.textures.remove(key)
    this.canvas = scene.textures.createCanvas(key, size, size)!
    this.pixels = this.canvas.context.createImageData(size, size)
    this.disc = scene.add
      .image(0, 0, COUNT_DISC.key)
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
    this.note = new OnFirstOpen(
      () =>
        new MealNote(
          scene,
          () => this.told(),
          (isOpen) => this.raise(isOpen),
          () => this.play(SOUND.close),
        ),
    )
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
        if (!mealClock(store.doc, store.now())) return
        if (this.note.isOpen) return this.note.get().close()
        if (!beforeOpen()) return
        this.note.get().open()
        this.play(SOUND.open)
      })
  }

  owns(object: Phaser.GameObjects.GameObject) {
    return object === this.ring
  }

  private told(): ReturnType<MealWords> {
    const clock = mealClock(this.store.doc, this.store.now())
    if (!clock) return undefined
    const { x, y } = this.ring
    const half = MEAL_RING.size / 2
    return {
      words: {
        name: MEAL_TEXT.satiety(clock.percent),
        line: MEAL_TEXT.empties(waitWords(clock.remaining)),
        lineIcon: DURATION_ICON,
        locked: false,
      },
      top: { x, y: y - half },
      bottom: { x, y: y + half },
    }
  }

  private raise(open: boolean) {
    this.disc.setDepth(UI_DEPTH + (open ? WEATHER_LAYER.clock : HUD_LAYER.base))
    this.ring.setDepth(UI_DEPTH + (open ? WEATHER_LAYER.clockIcon : HUD_LAYER.icon))
    this.icon.setDepth(UI_DEPTH + (open ? WEATHER_LAYER.clockIcon : HUD_LAYER.number))
    this.shadow.setLayer(open ? WEATHER_LAYER.clockShadow : HUD_LAYER.shadow)
  }

  get isVisible() {
    return this.ring.visible
  }

  place(x: number, y: number, isBesideDisc: boolean) {
    // Keep the extra finger room on the outside when the two discs share a row.
    this.hit.x = isBesideDisc ? this.hit.radius : MEAL_RING.size / 2
    this.disc.setPosition(x, y)
    this.icon.setPosition(x, y)
    this.ring.setPosition(x, y)
    this.shadow.follow()
    if (this.note.isOpen) this.note.get().fitScreen()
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
      this.goTo(0)
      if (this.ring.visible) this.visible(false)
      if (this.note.isOpen) this.note.get().close()
      return
    }
    if (!this.ring.visible) this.visible(true)
    const frame = iconFrame(this.ring.scene, clock.product)
    const changed = String(this.icon.frame.name) !== String(frame)
    if (changed) this.icon.setFrame(frame)
    if (!changed && this.target === clock.share) return
    if (this.note.isOpen) this.note.get().fitScreen()
    this.goTo(clock.share)
  }

  /** A dish just eaten fills the ring up to its new share; hunger, and what was eaten before the map opened, is painted at once. */
  private goTo(share: number): void {
    if (share === this.target) return
    const isMeal = this.target !== undefined && share > this.target
    this.target = share
    this.rise?.remove()
    this.rise = undefined
    if (!isMeal || prefersReducedMotion()) return this.paint(share)
    this.rise = this.ring.scene.tweens.addCounter({
      from: this.painted,
      to: share,
      duration: MEAL_RING.riseMs,
      ease: 'Sine.easeOut',
      onUpdate: (tween) => this.paint(tween.getValue() ?? share),
    })
  }

  private paint(share: number): void {
    this.painted = share
    paintRing(this.pixels.data, share, share, MEAL_RING)
    this.canvas.context.putImageData(this.pixels, 0, 0)
    this.canvas.refresh()
  }
}
