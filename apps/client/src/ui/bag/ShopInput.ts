import Phaser from 'phaser'
import { SOUND } from '../../constants/audio'
import type { BagAction, BagPoint } from '../BagPanel'
import type { ShopControls, ShopTarget } from './ShopControls'
import { holdDelay, quantityFor, steppedPrice } from './shopModel'

interface Selection {
  action(): BagAction | undefined
  quantity(): number
  change(n: number): void
  price(): number
  changePrice(n: number): void
  page(step: -1 | 1): void
  quick(): void
  centre(): BagPoint | null
  dismiss(): void
  play(sound: string): void
}

/** The keys that step while held. */
type StepTarget = Extract<ShopTarget, 'minus' | 'plus' | 'priceMinus' | 'pricePlus'>
const STEP_TARGETS: ReadonlySet<ShopTarget> = new Set<StepTarget>(['minus', 'plus', 'priceMinus', 'pricePlus'])
const isStep = (target: ShopTarget): target is StepTarget => STEP_TARGETS.has(target)

/** One gesture per press. Only +/- act on down. A purchase or transfer always requires a matching release. */
export class ShopInput {
  private pressed?: { x: number; y: number; target?: ShopTarget; label?: string }
  private repeat?: Phaser.Time.TimerEvent
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly controls: Pick<ShopControls, 'hit' | 'press' | 'toggleInfo'> &
      Partial<Pick<ShopControls, 'shakeAction'>>,
    private readonly selection: Selection,
  ) {
    const stop = () => this.cancel()
    scene.input.keyboard?.on('keydown-ESC', selection.dismiss)
    scene.game.canvas.addEventListener('touchcancel', stop, true)
    scene.game.canvas.addEventListener('pointercancel', stop, true)
    scene.game.events.on(Phaser.Core.Events.BLUR, stop)
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, stop)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stop()
      scene.input.keyboard?.off('keydown-ESC', selection.dismiss)
      scene.game.canvas.removeEventListener('touchcancel', stop, true)
      scene.game.canvas.removeEventListener('pointercancel', stop, true)
      scene.game.events.off(Phaser.Core.Events.BLUR, stop)
      scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, stop)
    })
  }
  /** What the finger is on now: a control, or the grid. */
  get pressing(): ShopTarget | 'grid' | undefined {
    return this.pressed && (this.pressed.target ?? 'grid')
  }
  cancel() {
    this.pressed = undefined
    this.repeat?.remove()
    this.repeat = undefined
  }
  move(x: number, y: number) {
    const down = this.pressed
    if (!down?.target) return
    // A drag across a wide plank must stay cancelled even if it returns to its starting point.
    if (this.controls.hit(x, y) !== down.target || (down.target === 'act' && Math.hypot(x - down.x, y - down.y) > 24))
      this.cancel()
  }
  down(x: number, y: number) {
    this.cancel()
    const target = this.controls.hit(x, y)
    this.pressed = { x, y, target }
    if (!target) return
    if (isStep(target)) {
      this.step(target, 0)
      return
    }
    const action = this.selection.action()
    if (target === 'act') {
      this.pressed.label = action?.label
      if (action?.disabled) return
    }
    if (target !== 'value' || (action?.max ?? 1) > 1) this.controls.press(target)
  }
  /** Moves the quantity or the price by one step; false at the end of its range. */
  private stepOnce(target: StepTarget, current: BagAction): boolean {
    const dir = target === 'plus' || target === 'pricePlus' ? 1 : -1
    if (target === 'priceMinus' || target === 'pricePlus') {
      if (!current.price) return false
      const before = this.selection.price()
      const next = steppedPrice(current.price, before, dir)
      if (next !== before) this.selection.changePrice(next)
      return next !== before
    }
    if (!current.max) return false
    const before = this.selection.quantity()
    const next = quantityFor(current, before + dir)
    if (next !== before) this.selection.change(next)
    return next !== before
  }
  private step(target: StepTarget, n: number) {
    const current = this.selection.action()
    if (!current || current.disabled || this.pressed?.target !== target || !this.stepOnce(target, current)) return
    if (n === 0) {
      this.controls.press(target)
      this.selection.play(SOUND.tap)
    }
    this.repeat = this.scene.time.delayedCall(holdDelay(n), () => this.step(target, n + 1))
  }
  /** Only an uninterrupted tap in the grid can fall through to cell selection. */
  up(x: number, y: number): boolean {
    const down = this.pressed
    this.cancel()
    if (!down) return false
    const dx = x - down.x,
      dy = y - down.y
    if (!down.target && Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      this.selection.page(dx < 0 ? 1 : -1)
      return false
    }
    if (Math.abs(dx) > 24 || Math.abs(dy) > 24 || this.controls.hit(x, y) !== down.target) return false
    if (!down.target) return true
    const action = this.selection.action()
    switch (down.target) {
      case 'next':
      case 'prev':
        this.selection.page(down.target === 'next' ? 1 : -1)
        break
      case 'info':
        this.selection.play(this.controls.toggleInfo() ? SOUND.paperTears : SOUND.paperCloses)
        break
      case 'quick':
        this.selection.quick()
        break
      case 'value':
        if (action?.max && action.max > 1 && !action.disabled) {
          this.selection.change(this.selection.quantity() === 1 ? action.max : 1)
          this.selection.play(SOUND.tap)
        }
        break
      case 'priceValue':
        if (action?.price && !action.disabled) {
          const { min, max } = action.price
          this.selection.changePrice(this.selection.price() === min ? max : min)
          this.selection.play(SOUND.tap)
        }
        break
      case 'act': {
        // Inventory updates can change the ingredient quality while the finger is still down.
        if (action?.label !== down.label) return false
        const centre = this.selection.centre()
        if (centre && action && !action.disabled) {
          const qty = quantityFor(action, this.selection.quantity())
          if (action.price) action.run?.(qty, centre, this.selection.price())
          else action.run?.(qty, centre)
        } else {
          this.selection.play(SOUND.denied)
          if (action?.disabled) {
            if (action.locked) this.controls.shakeAction?.()
            action.onDisabled?.()
          }
        }
        break
      }
    }
    return false
  }
}
