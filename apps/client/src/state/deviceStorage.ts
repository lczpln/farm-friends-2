/** What the browser keeps for the game on this device, or nothing where it is blocked (private modes may throw on access). */
export function deviceStorage(): Storage | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

/** Keeps a text on this device. Where it can't (no room, private modes) the game goes on without it. */
export function keepOnDevice(key: string, text: string): void {
  try {
    deviceStorage()?.setItem(key, text)
  } catch {
    // The next visit starts from the default.
  }
}
