/** Every fish is measured to one decimal of a centimetre (Lucas 2026-12-30), so two of the same size are rare. */
const TENTHS = 10

export function roundCm(cm: number): number {
  return Math.round(cm * TENTHS) / TENTHS
}

/** "14,7 cm"; a whole number shows no decimal ("15 cm", never "15,0"). The one way the game says a fish's size. */
export function cmWords(cm: number): string {
  return `${String(roundCm(cm)).replace('.', ',')} cm`
}
