import Phaser from 'phaser'
import type { WorkAreaShape } from '@ff2/shared'
import { AREA_FEEL, AREA_SLOT } from '../../constants/workArea'
import { ensureAreaGlyph } from './areaGlyphs'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { HUD_ICON, HUD_LAYER, TOOL_CHIP } from '../../constants/hud'
import { UI_DEPTH } from '../../constants/ui'
import { BUBBLE_EMPTY } from '../../constants/interaction'
import { iconFrame } from '../icons'
import { pressFeel, pulseFeel } from '../kit/feel'
import { setGrey } from '../kit/greyIcon'
import { CountBadge, ensurePressedSlotTexture } from '../kit/pressedSlot'
import { DropShadow } from './DropShadow'
import { dropCounts } from './dropCounts'

/** What the chip shows for the tool in hand: its icon, and the can's water or a seed's count. */
export interface ToolLook {
  iconId: string
  /** The watering can: charges left of its max, one drop each. */
  water?: { left: number; max: number }
  /** Seeds: how many the bag still holds. */
  count?: number
  /** The hoe or the can from bronze (#401): the work area picked, shown in its slot by the check. */
  area?: WorkAreaShape
}

/** A tool leaving the chip for the Bolsa: its icon and where it was (screen art px). */
export interface StowedTool {
  iconId: string
  x: number
  y: number
}

/** What the chip's area slot does when touched (#401). */
export interface AreaSlotInput {
  /** A tap: the next shape. */
  tap: () => void
  /** A long press: the fan of shapes over the slot (its centre and the chip's top, screen art px). */
  hold: (centreX: number, chipTop: number) => void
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
  private readonly areaSlot: Phaser.GameObjects.Image
  private readonly areaGlyph: Phaser.GameObjects.Image
  private areaHeld: Phaser.Time.TimerEvent | undefined
  private areaLongPressed = false
  private look: ToolLook | undefined
  /** How far the chip has slid down while being put away (screen art px); 0 at rest. */
  private slide = 0
  /** How far the count is off its place in its hop at 0 (screen art px). */
  private countLift = 0
  private leaving: Phaser.Tweens.Tween | undefined
  /** What was in hand ran out: the chip shows it empty for a moment before it leaves. */
  private spent: Phaser.Time.TimerEvent | undefined
  private arriving: Phaser.Tweens.Tween | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    onDone: () => void,
    private readonly areaInput?: AreaSlotInput,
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
    ensurePressedSlotTexture(scene, AREA_SLOT.key, AREA_SLOT.size)
    this.areaSlot = image(AREA_SLOT.key).setInteractive({ useHandCursor: true })
    this.areaGlyph = image(ensureAreaGlyph(scene, 'one'), undefined, HUD_LAYER.icon)
    this.areaSlot.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.pressArea())
    this.areaSlot.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.releaseArea())
    this.areaSlot.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => this.cancelAreaHold())
    this.hide()
    const relayout = () => this.layout()
    scene.scale.on(Phaser.Scale.Events.RESIZE, relayout)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, relayout))
  }

  /** Shown with a tool in hand (a chip on its way out no longer counts). */
  get isShown(): boolean {
    return this.chip.visible && !this.leaving && !this.spent
  }

  /** Whether a game object is part of the chip (taps on it are not taps on the ground). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.chip || gameObject === this.button || gameObject === this.areaSlot
  }

  /** The area slot's centre in screen art px while it shows, else undefined (scripted checks, the fan). */
  areaSlotCentre(): { x: number; y: number } | undefined {
    if (!this.isShown || !this.areaSlot.visible) return undefined
    return { x: this.areaSlot.x, y: this.areaSlot.y }
  }

  /** The shape the slot shows, or undefined while it is hidden. */
  get areaShown(): WorkAreaShape | undefined {
    return this.isShown && this.look?.area !== undefined ? this.look.area : undefined
  }

  private pressArea(): void {
    pressFeel(this.scene, [this.areaSlot, this.areaGlyph])
    this.areaLongPressed = false
    this.cancelAreaHold()
    this.areaHeld = this.scene.time.delayedCall(AREA_FEEL.longPressMs, () => {
      this.areaHeld = undefined
      this.areaLongPressed = true
      this.areaInput?.hold(this.areaSlot.x, this.chip.y)
    })
  }

  private releaseArea(): void {
    this.cancelAreaHold()
    if (!this.areaLongPressed) this.areaInput?.tap()
    this.areaLongPressed = false
  }

  private cancelAreaHold(): void {
    this.areaHeld?.remove()
    this.areaHeld = undefined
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
    // The chip is as long as what it holds: the can's drops need the long one (critique 04 r1), the area slot (#401)
    // the long one beside the hoe and the wide one beside the drops.
    this.chip.setTexture(this.chipTexture(look))
    for (const part of this.fixedParts()) part.setVisible(true)
    this.setArea(look.area, before?.area)
    this.tool.setFrame(iconFrame(this.scene, look.iconId))
    this.count.setVisible(look.count !== undefined).setText(look.count === undefined ? '' : String(look.count))
    this.setDrops(look.water)
    this.setUsedUp(look.count === 0, before?.count)
    this.layout()
    if (arrives) this.slideIn()
    if (toolChanged) pulseFeel(this.scene, [this.tool])
    else if (look.water && before?.water) {
      const now = dropCounts(look.water.left, look.water.max).full
      const was = dropCounts(before.water.left, before.water.max).full
      const emptied = now < was ? this.drops[now] : undefined
      if (emptied) pulseFeel(this.scene, [emptied])
    }
  }

  /**
   * The player put the tool away: the tool leaves its niche (the caller flies it to the Bolsa from the returned point),
   * the chip jolts up on the very frame of the touch, then drops off the screen empty and hides (critic, PR 89 r1).
   */
  putAway(): StowedTool | undefined {
    const look = this.look
    if (!this.isShown || !look) return undefined
    const from = { iconId: look.iconId, x: this.tool.x, y: this.tool.y }
    this.tool.setVisible(false)
    this.count.setVisible(false)
    this.areaSlot.setVisible(false)
    this.areaGlyph.setVisible(false)
    this.dropOff()
    return from
  }

  /**
   * What was in hand ran out (Lucas 2026-12-25): the chip shows it empty for a moment, then leaves by itself as when it
   * is put away. A tool goes back to the Bolsa (`stow` flies it there); used up seeds or feed leave with the chip, as
   * nothing is left to keep.
   */
  runOut(leaves: { stow: (tool: StowedTool) => void } | { gone: () => void }): void {
    if (!this.isShown) return
    this.cancelAreaHold()
    const holdMs = 'stow' in leaves ? TOOL_CHIP.dryHoldMs : TOOL_CHIP.usedUpHoldMs
    this.spent = this.scene.time.delayedCall(holdMs, () => {
      this.spent = undefined
      if ('stow' in leaves) {
        const tool = this.putAway()
        if (tool) leaves.stow(tool)
        return
      }
      this.dropOff()
      leaves.gone()
    })
  }

  private dropOff(): void {
    this.leaving = this.slideTween(
      -TOOL_CHIP.putAwayJolt,
      TOOL_CHIP.putAwayDrop,
      TOOL_CHIP.putAwayMs,
      TOOL_CHIP.putAwayEase,
      () => this.hide(),
    )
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

  /** The chip's paper for what it holds. */
  private chipTexture(look: ToolLook): string {
    if (look.water && look.area !== undefined && this.scene.textures.exists(HUD_SCENE.toolChipWide)) {
      return HUD_SCENE.toolChipWide
    }
    return look.water || look.area !== undefined ? HUD_SCENE.toolChip : HUD_SCENE.toolChipShort
  }

  /** Nothing left of what is in hand: its icon turns grey, as a bubble at 0, and the count hops when it gets there. */
  private setUsedUp(usedUp: boolean, countBefore: number | undefined): void {
    setGrey(this.tool, usedUp)
    this.tool.setAlpha(usedUp ? BUBBLE_EMPTY.iconAlpha : 1)
    if (!usedUp || !countBefore) return
    const { px, ms } = TOOL_CHIP.zeroHop
    const hop = { px: 0 }
    this.scene.tweens.add({
      targets: hop,
      px,
      duration: ms / 2,
      yoyo: true,
      ease: 'Quad.easeOut',
      onUpdate: () => {
        this.countLift = Math.round(hop.px)
        this.layout()
      },
      onComplete: () => {
        this.countLift = 0
        this.layout()
      },
    })
  }

  /** The area slot shows the picked shape; a new pick pops its glyph. */
  private setArea(area: WorkAreaShape | undefined, before: WorkAreaShape | undefined): void {
    const shown = area !== undefined
    this.areaSlot.setVisible(shown)
    this.areaGlyph.setVisible(shown)
    if (!shown) return
    this.areaGlyph.setTexture(ensureAreaGlyph(this.scene, area))
    if (before !== undefined && before !== area) pulseFeel(this.scene, [this.areaGlyph])
  }

  hide(): void {
    this.cancelAreaHold()
    this.stopArriving()
    this.stopLeaving()
    this.slide = 0
    this.look = undefined
    for (const part of [...this.fixedParts(), ...this.drops, this.areaSlot, this.areaGlyph]) part.setVisible(false)
    this.count.setVisible(false)
    this.chipShadow.setVisible(false)
  }

  private stopLeaving(): void {
    this.spent?.remove()
    this.spent = undefined
    this.leaving?.remove()
    this.leaving = undefined
  }

  private fixedParts() {
    return [this.chip, this.niche, this.tool, this.button, this.check]
  }

  /** The can's drops, full or empty: one per charge up to TOOL_CHIP.maxDrops, then each drop holds several. */
  private setDrops(water: ToolLook['water']): void {
    const { shown: max, full } = dropCounts(water?.left ?? 0, water?.max ?? 0)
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
      if (i < max) drop.setFrame(iconFrame(this.scene, i < full ? HUD_ICON.dropFull : HUD_ICON.dropEmpty))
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
    this.count.placeBottomRight(nicheRight + TOOL_CHIP.countOut, nicheTop + TOOL_CHIP.countDrop - this.countLift)
    // The area slot sits just left of the button; the drops fill what is left between it and the niche.
    const slotX = buttonX - this.button.width / 2 - TOOL_CHIP.inset - AREA_SLOT.size / 2
    this.areaSlot.setPosition(slotX, middleY)
    this.areaGlyph.setPosition(slotX, middleY)
    const middleEnd = this.areaSlot.visible ? slotX - AREA_SLOT.size / 2 : buttonX - this.button.width / 2
    const middleX = (nicheRight + middleEnd) / 2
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
