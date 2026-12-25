import { chestSlotsOf, FARM_COMMAND, FARM_REFUSAL, nextChestStep, vec2, worldToTile, type ChestStep } from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { CHEST, CHEST_GROWTH, CHEST_GROWTH_TEXT } from '../constants/chest'
import { EFFECT } from '../constants/effects'
import { COIN_ICON } from '../constants/ui'
import type { BubbleCaption } from '../interaction/Interactable'
import type { FarmHud } from '../ui/FarmHud'
import { formatReis } from '../ui/formatReis'
import { prefersReducedMotion, squashFeel } from '../ui/kit/feel'
import type { FlyingIcons, ScreenPoint } from '../ui/kit/FlyingIcons'
import { PaperNote } from '../ui/kit/PaperNote'
import type { Toast } from '../ui/kit/Toast'
import type { FarmSession } from './FarmSession'
import type { WorkEffects } from './WorkEffects'

export interface ChestGrowthParts {
  scene: Phaser.Scene
  session: FarmSession
  hud: FarmHud
  flying: FlyingIcons
  effects: WorkEffects
  toast: Toast
  /** The chest's picture on the map. */
  image: Phaser.GameObjects.Image
  toScreen: (world: ScreenPoint) => ScreenPoint
  play: (id: string, semitones?: number) => void
  /** Swings the lid open; the returned call lets go of it. */
  raiseLid: () => () => void
}

/**
 * The Baú grows (#409, Lucas 2026-12-25): its second bubble on the map says what the next step gives and costs. Paid
 * beside it, the coins fly in, the lid opens, a knock per new slot while a paper counts them, and the lid shuts. The
 * slots are there at once: the show only tells it.
 */
export class ChestGrowth {
  private readonly note: PaperNote
  private showing = false

  constructor(private readonly parts: ChestGrowthParts) {
    this.note = new PaperNote(parts.scene)
  }

  /** What the bubble carries; undefined (no bubble) at the largest, or while the last step still shows. */
  bubble(): { caption: BubbleCaption; empty: boolean } | undefined {
    const { doc } = this.parts.session.store
    const step = nextChestStep(doc)
    if (!step || this.showing) return undefined
    const lead = CHEST_GROWTH_TEXT.gain(step.slots - chestSlotsOf(doc))
    if (doc.progress.level < step.level) {
      return { caption: { above: true, lead, lock: true, text: CHEST_GROWTH_TEXT.level(step.level) }, empty: true }
    }
    const short = doc.wallet.reis < step.price
    return { caption: { above: true, lead, coin: true, warn: short, text: formatReis(step.price) }, empty: short }
  }

  /** The greyed bubble was tapped: the toast says what is missing, the Nível or the réis. */
  refused(): void {
    const { session, play, toast, hud } = this.parts
    const { progress, wallet } = session.store.doc
    const step = nextChestStep(session.store.doc)
    if (!step) return
    play(SOUND.denied)
    if (progress.level < step.level) {
      toast.show(CHEST_GROWTH_TEXT.locked(step.level), CHEST.tabIcon)
      return
    }
    hud.blinkCoinShort(CHEST_GROWTH.pillBlinks)
    toast.show(CHEST_GROWTH_TEXT.missing(formatReis(step.price - wallet.reis)), COIN_ICON)
  }

  /** Pays the next step; the farmer stands by the chest. */
  pay(): void {
    const { session, play } = this.parts
    const { doc } = session.store
    const step = nextChestStep(doc)
    if (!step || this.showing) return
    const before = chestSlotsOf(doc)
    const { refusal } = session.run({ type: FARM_COMMAND.aumentarBau })
    // The purse ran short on the way (the bubble was greyed otherwise).
    if (refusal === FARM_REFUSAL.notEnoughMoney || refusal === FARM_REFUSAL.chestLocked) this.refused()
    else if (refusal) play(SOUND.denied)
    else this.show(step, before)
  }

  private show(step: ChestStep, before: number): void {
    const { scene, hud, flying, play, raiseLid } = this.parts
    const { coins, firstKnockMs, knockEveryMs, manyKnocksEveryMs, manyKnocks, lidAfterMs, squash } = CHEST_GROWTH
    this.showing = true
    hud.showChange(-step.price)
    play(SOUND.buy)
    let dropLid: (() => void) | undefined
    let landed = 0
    flying.fly(
      COIN_ICON,
      hud.coinCentre(),
      () => this.mouth(),
      coins,
      () => {
        dropLid ??= raiseLid()
        this.squash(squash.coin)
        play(SOUND.coin, landed++ * 2)
      },
    )
    const count = step.slots - before
    const every = count > manyKnocks ? manyKnocksEveryMs : knockEveryMs
    for (let i = 0; i < count; i++) {
      scene.time.delayedCall(firstKnockMs + i * every, () => this.knock(before + i + 1, i, i === count - 1))
    }
    scene.time.delayedCall(firstKnockMs + (count - 1) * every + lidAfterMs, () => {
      dropLid?.()
      this.squash(squash.lid)
      this.showing = false
    })
  }

  /** One slot more: a knock climbing the scale, chips off the wood, the count on the paper. */
  private knock(slots: number, index: number, last: boolean): void {
    const { effects, image, play } = this.parts
    const { noteLift, noteMs, lastNoteMs, squash, chipsScale } = CHEST_GROWTH
    play(SOUND.fenceKnock, index * 2)
    this.squash(squash.knock)
    if (!prefersReducedMotion()) {
      const at = worldToTile(image.x, image.y, vec2())
      effects.playAtPoint(EFFECT.chips, at.x, at.y, chipsScale)
    }
    const foot = this.parts.toScreen(image)
    this.note.show(
      CHEST_GROWTH_TEXT.slots(slots),
      CHEST.tabIcon,
      { x: foot.x, y: foot.y - noteLift },
      last ? lastNoteMs : noteMs,
    )
  }

  private squash(deep: number): void {
    if (prefersReducedMotion()) return
    const { scene, image } = this.parts
    squashFeel(scene, image, {
      scaleX: 1 + deep * CHEST_GROWTH.squash.widen,
      scaleY: 1 - deep,
      ms: CHEST_GROWTH.squash.ms,
    })
  }

  /** Where the coins go in, on the screen. */
  private mouth(): ScreenPoint {
    const foot = this.parts.toScreen(this.parts.image)
    return { x: foot.x, y: foot.y - CHEST_GROWTH.mouthLift }
  }
}
