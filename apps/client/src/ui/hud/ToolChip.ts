import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { HUD_ICON, HUD_LAYER, TOOL_CHIP } from '../../constants/hud'
import { UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { pressFeel, pulseFeel } from '../kit/feel'
import { CountBadge, ensurePressedSlotTexture } from '../kit/pressedSlot'
import { DropShadow } from './DropShadow'

/** What the chip shows for the tool in hand: its icon, and the can's water or a seed's count. */
export interface ToolLook {
  iconId: string
  /** The watering can: charges left of its max, one drop each. */
  water?: { left: number; max: number }
  /** Seeds: how many the bag still holds. */
  count?: number
}

/**
 * The chip at the bottom centre while a tool is in hand (way 3, critique 04): the tool in a dark niche, what it holds
 * (drops that empty one by one as the can waters, or the seeds left), and a green round button with a check that puts
 * the tool down. No words. It replaces "Na mão: Regador 7/10" and "Pronto" (which sat under the Bolsa).
 */
export class ToolChip {
  private readonly chip: Phaser.GameObjects.Image
  private readonly chipShadow: DropShadow
  private readonly niche: Phaser.GameObjects.Image
  private readonly tool: Phaser.GameObjects.Image
  private readonly button: Phaser.GameObjects.Image
  private readonly check: Phaser.GameObjects.Image
  private readonly count: CountBadge
  private readonly drops: Phaser.GameObjects.Image[] = []
  private look: ToolLook | undefined
  /** How far the chip has slid down while being put away (screen art px); 0 at rest. */
  private slide = 0
  private leaving: Phaser.Tweens.Tween | undefined
  private arriving: Phaser.Tweens.Tween | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    onDone: () => void,
  ) {
    const image = (key: string, frame?: number, layer: number = HUD_LAYER.base) =>
      scene.add
        .image(0, 0, key, frame)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + layer)
    this.chip = image(HUD_SCENE.toolChip).setOrigin(0, 0)
    this.chipShadow = new DropShadow(scene, this.chip, HUD_LAYER.shadow)
    ensurePressedSlotTexture(scene, TOOL_CHIP.nicheKey, TOOL_CHIP.nicheSize)
    this.niche = image(TOOL_CHIP.nicheKey)
    this.tool = image(ICONS_KEY, undefined, HUD_LAYER.icon)
    this.button = image(HUD_SCENE.doneButton)
    this.check = image(ICONS_KEY, iconFrame(scene, HUD_ICON.done), HUD_LAYER.icon)
    this.count = new CountBadge(scene, UI_DEPTH + HUD_LAYER.number)
    this.button.setInteractive({ useHandCursor: true })
    this.button.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => pressFeel(scene, [this.button, this.check]))
    this.button.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onDone)
    this.hide()
    const relayout = () => this.layout()
    scene.scale.on(Phaser.Scale.Events.RESIZE, relayout)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, relayout))
  }

  /** Shown with a tool in hand (a chip sliding away no longer counts). */
  get isShown(): boolean {
    return this.chip.visible && !this.leaving
  }

  /** Whether a game object is part of the chip (taps on it are not taps on the ground). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.chip || gameObject === this.button
  }

  /** The chip's top edge on the screen while shown (what floats over the world keeps above it), else undefined. */
  get top(): number | undefined {
    return this.isShown ? this.chip.y : undefined
  }

  /** The done button's centre in screen art px, or undefined while hidden. */
  doneButtonCentre(): { x: number; y: number } | undefined {
    if (!this.isShown) return undefined
    return { x: this.button.x, y: this.button.y }
  }

  /** Shows the chip for a tool, or updates it (a drop used, a seed planted); the tool swells when it changes. */
  show(look: ToolLook): void {
    const arrives = !this.isShown
    this.stopLeaving()
    const before = this.look
    this.look = look
    const toolChanged = before?.iconId !== look.iconId || arrives
    // The chip is as long as what it holds: the can's drops need the long one (critique 04 r1).
    this.chip.setTexture(look.water ? HUD_SCENE.toolChip : HUD_SCENE.toolChipShort)
    for (const part of this.fixedParts()) part.setVisible(true)
    this.tool.setFrame(iconFrame(this.scene, look.iconId))
    this.count.setVisible(look.count !== undefined).setText(look.count === undefined ? '' : String(look.count))
    this.setDrops(look.water)
    this.layout()
    if (arrives) this.slideIn()
    if (toolChanged) pulseFeel(this.scene, [this.tool])
    else if (look.water && before?.water && look.water.left < before.water.left) {
      const emptied = this.drops[look.water.left]
      if (emptied) pulseFeel(this.scene, [emptied])
    }
  }

  /**
   * The player put the tool away: the tool leaves its niche (the caller flies it to the Bolsa from the returned point),
   * the chip jolts up on the very frame of the touch, then drops off the screen empty and hides (critic, PR 89 r1).
   */
  putAway(): { iconId: string; x: number; y: number } | undefined {
    const look = this.look
    if (!this.isShown || !look) return undefined
    const from = { iconId: look.iconId, x: this.tool.x, y: this.tool.y }
    this.tool.setVisible(false)
    this.count.setVisible(false)
    this.leaving = this.slideTween(
      -TOOL_CHIP.putAwayJolt,
      TOOL_CHIP.putAwayDrop,
      TOOL_CHIP.putAwayMs,
      TOOL_CHIP.putAwayEase,
      () => this.hide(),
    )
    return from
  }

  /** A tool taken in hand: the chip rises from below the screen and settles with a small bounce. */
  private slideIn(): void {
    // Taken up again while sliding away: rise from where it is.
    const from = this.slide > 0 ? this.slide : TOOL_CHIP.putAwayDrop
    this.arriving = this.slideTween(from, 0, TOOL_CHIP.takeUpMs, TOOL_CHIP.takeUpEase, () => {
      this.arriving = undefined
    })
  }

  private slideTween(from: number, to: number, duration: number, ease: string, onComplete: () => void) {
    this.stopArriving()
    const slid = { px: from }
    this.slide = from
    this.layout()
    return this.scene.tweens.add({
      targets: slid,
      px: to,
      duration,
      ease,
      onUpdate: () => {
        this.slide = Math.round(slid.px)
        this.layout()
      },
      onComplete,
    })
  }

  private stopArriving(): void {
    this.arriving?.remove()
    this.arriving = undefined
  }

  hide(): void {
    this.stopArriving()
    this.stopLeaving()
    this.slide = 0
    this.look = undefined
    for (const part of [...this.fixedParts(), ...this.drops]) part.setVisible(false)
    this.count.setVisible(false)
    this.chipShadow.setVisible(false)
  }

  private stopLeaving(): void {
    this.leaving?.remove()
    this.leaving = undefined
  }

  private fixedParts() {
    return [this.chip, this.niche, this.tool, this.button, this.check]
  }

  /** One drop per charge of the can, full or empty. */
  private setDrops(water: ToolLook['water']): void {
    const max = water?.max ?? 0
    while (this.drops.length < max) {
      this.drops.push(
        this.scene.add
          .image(0, 0, ICONS_KEY)
          .setScrollFactor(0)
          .setDepth(UI_DEPTH + HUD_LAYER.icon),
      )
    }
    this.drops.forEach((drop, i) => {
      drop.setVisible(i < max)
      if (i < max) drop.setFrame(iconFrame(this.scene, i < water!.left ? HUD_ICON.dropFull : HUD_ICON.dropEmpty))
    })
  }

  private layout(): void {
    if (!this.chip.visible) return
    const left = Math.round((this.scene.scale.width - this.chip.width) / 2)
    const top = this.scene.scale.height - TOOL_CHIP.bottomMargin - this.chip.height + this.slide
    const middleY = top + this.chip.height / 2
    this.chip.setPosition(left, top)
    this.chipShadow.follow()
    const nicheX = left + TOOL_CHIP.inset + this.niche.width / 2
    this.niche.setPosition(nicheX, middleY)
    this.tool.setPosition(nicheX, middleY)
    const buttonX = left + this.chip.width - TOOL_CHIP.inset - this.button.width / 2
    this.button.setPosition(buttonX, middleY)
    this.check.setPosition(buttonX, middleY)
    // A seed's count is the bag's paper tag, on the niche's upper right corner and over the chip's edge, so it
    // hides little of the packet; the can's drops sit between niche and button.
    const nicheRight = nicheX + this.niche.width / 2
    const nicheTop = middleY - this.niche.height / 2
    this.count.placeBottomRight(nicheRight + TOOL_CHIP.countOut, nicheTop + TOOL_CHIP.countDrop)
    const middleX = (nicheRight + buttonX - this.button.width / 2) / 2
    const shown = this.drops.filter((drop) => drop.visible)
    const rows = Math.ceil(shown.length / TOOL_CHIP.dropColumns)
    const columns = Math.min(shown.length, TOOL_CHIP.dropColumns)
    const firstX = middleX - ((columns - 1) * TOOL_CHIP.dropStepX) / 2
    const firstY = middleY - ((rows - 1) * TOOL_CHIP.dropStepY) / 2
    shown.forEach((drop, i) => {
      const column = i % TOOL_CHIP.dropColumns
      const row = Math.floor(i / TOOL_CHIP.dropColumns)
      drop.setPosition(
        Math.round(firstX + column * TOOL_CHIP.dropStepX),
        Math.round(firstY + row * TOOL_CHIP.dropStepY),
      )
    })
  }
}
