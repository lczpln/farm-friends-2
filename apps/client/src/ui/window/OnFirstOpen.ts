/**
 * Something with windows that is made the first time the player opens it (Lucas 2026-12-31), never with the map. What it
 * shows is read as it opens, so nothing has to be told to one that does not exist yet.
 */
export class OnFirstOpen<T extends { readonly isOpen: boolean }> {
  private one: T | undefined

  constructor(private readonly make: () => T) {}

  /** To open it. */
  get(): T {
    this.one ??= this.make()
    return this.one
  }

  /** The one already made, or nothing: for whatever only matters once it was opened. */
  get made(): T | undefined {
    return this.one
  }

  get isOpen(): boolean {
    return this.one?.isOpen ?? false
  }
}
