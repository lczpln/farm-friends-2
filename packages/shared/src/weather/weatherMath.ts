/** Saturation humidity at a temperature (°C). */
export function saturation(T: number): number {
  return 3.8 * Math.exp((17.27 * T) / (T + 237.3))
}

/** Dew point (°C) of a humidity. */
export function dewPoint(q: number): number {
  const g = Math.log(Math.max(0.05, q) / 3.8)
  return (237.3 * g) / (17.27 - g)
}

/** One step of the xorshift generator; returns the new state. */
export function nextRng(state: number): number {
  let r = state >>> 0
  r ^= r << 13
  r >>>= 0
  r ^= r >> 17 // arithmetic shift on purpose: the tuned runs of the prototype used it
  r ^= r << 5
  r >>>= 0
  return r
}

/** A random number in [0, 1) from a generator state. */
export function rngUnit(state: number): number {
  return state / 4294967296
}
