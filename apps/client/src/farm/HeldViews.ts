/** What a visitor is shown of the room's state, one view per thing: the one before stays while a friend's hand is on its way. */
export class HeldViews<Key, View> {
  private readonly shown = new Map<Key, View | undefined>()

  constructor(private readonly holds: (key: Key) => boolean) {}

  /** The view to show, given the room's own now (a copy: the room changes its own in place). */
  latest(key: Key, now: View | undefined): View | undefined {
    if (this.holds(key) && this.shown.has(key)) return this.shown.get(key)
    this.shown.set(key, now)
    return now
  }
}
