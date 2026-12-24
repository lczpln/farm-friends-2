/** A bake asked for and not done yet, and whether each of those waiting for it still wants it. */
interface WaitingBake<T> {
  result: Promise<T | undefined>
  wantedBy: (() => boolean)[]
}

/**
 * Bakes one after another: a look's layer sheets are tens of MB of video memory, and a scene that dresses many figures
 * at once (the village's NPCs) held them all together and crashed an iPhone's tab (Lucas 2026-12-12).
 */
export class BakeQueue<T> {
  private readonly waiting = new Map<string, WaitingBake<T>>()
  private last: Promise<unknown> = Promise.resolve()

  /** Bakes asked for and not done yet. */
  get size(): number {
    return this.waiting.size
  }

  /**
   * Runs `bake` when its turn comes; those who ask for the same `key` meanwhile share it. A bake nobody wants any more
   * by its turn is skipped and gives undefined: of many colours tapped in a row only the last is put on.
   */
  add(key: string, bake: () => Promise<T | undefined>, wanted: () => boolean): Promise<T | undefined> {
    const waiting = this.waiting.get(key)
    if (waiting) {
      waiting.wantedBy.push(wanted)
      return waiting.result
    }
    const wantedBy = [wanted]
    const result = this.last
      .then(() => (wantedBy.some((wants) => wants()) ? bake() : undefined))
      .finally(() => this.waiting.delete(key))
    this.last = result.catch(() => undefined)
    this.waiting.set(key, { result, wantedBy })
    return result
  }
}
