import { cropOfSeed } from '@ff2/shared'
import { SOUND } from '../../constants/audio'
import { ACTION } from '../../constants/interaction'
import type { BubbleOption, Interactable } from '../../interaction/Interactable'
import { RECENT_SEEDS } from '../RecentSeeds'
import { seedArcPages, seedBubbleOptions } from '../seedBag'
import type { FarmTouchParts } from './FarmTouchParts'

/** The arc of seeds that "Plantar" opens, a page at a time. */
export class SeedArc {
  /** The planting arc's pages of seeds, and the one it shows. */
  private pages: BubbleOption[][] = []
  private page = 0

  constructor(private readonly parts: FarmTouchParts) {}

  /** The planting arc: the seeds planted last, then the newest the bag holds, with counts and any level lock (#636). */
  open(target: Interactable | undefined): void {
    const p = this.parts
    if (!target) return
    const { doc } = p.store
    const seeds = seedBubbleOptions(doc.inventory, doc.progress.level, RECENT_SEEDS.lastFirst(doc))
    // The Plantar bubble is greyed out when the bag has none; this only catches the bag emptied while it was open.
    if (seeds.length === 0) {
      p.audio.play(SOUND.denied)
      return
    }
    this.pages = seedArcPages(seeds)
    this.page = 0
    p.bubbles.showSeeds(target, this.pages[0]!)
    p.audio.play(SOUND.bubbles)
  }

  /** The arc turns to its next seeds, and from the last ones back to the first. */
  turn(): void {
    this.page = (this.page + 1) % this.pages.length
    this.parts.bubbles.turn(this.pages[this.page]!)
  }

  /** Recompute locked states on an already open plot seed picker when the player levels up (#636). */
  refresh(): void {
    const { bubbles, store } = this.parts
    if (!bubbles.isOpen) return
    const level = store.doc.progress.level
    for (const option of bubbles.shownOptions()) {
      if (option.action !== ACTION.plant || !option.seedId) continue
      const unlockLevel = cropOfSeed(option.seedId)?.unlockLevel ?? 1
      bubbles.setSeedLocked(option.seedId, level < unlockLevel)
    }
  }
}
