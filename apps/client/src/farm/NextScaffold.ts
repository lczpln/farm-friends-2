/** When his hammer bites, from the start of the swing: the cycle's impact is its frame 4. */
export const HAMMER_IMPACT_MS = 245
/** How long the dust takes to hide a whole building, from the blow (the fullest frames of `poeira-obra`). */
const DUST_COVERS_MS = 300
/** How long the view rests on the new scaffold and its bar before it goes back to the farmer. */
const SCAFFOLD_SEEN_MS = 400

/**
 * A work just shown finished goes under the scaffold of its next size, already ordered: Tio Cedinho swings, his blow
 * raises dust over all of it, the scaffold takes its place behind the dust, and the view stays on it for a moment.
 */
export class NextScaffold {
  private elapsed = 0
  private hasLanded = false

  constructor(private readonly blow: () => void) {}

  get isUp(): boolean {
    return this.elapsed >= HAMMER_IMPACT_MS + DUST_COVERS_MS
  }

  get isSeen(): boolean {
    return this.elapsed >= HAMMER_IMPACT_MS + DUST_COVERS_MS + SCAFFOLD_SEEN_MS
  }

  update(ms: number): void {
    this.elapsed += ms
    if (this.hasLanded || this.elapsed < HAMMER_IMPACT_MS) return
    this.hasLanded = true
    this.blow()
  }
}
