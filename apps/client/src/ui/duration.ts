/** The same Atelier frame as the Wiki. Always keep the value in text. */
export const DURATION_ICON = 'relogio'

/** Action captions come from works, busy machines and the press. Exclude hours of day. */
export function isDurationCaption(text: string): boolean {
  return /^(?:Obra - |Faltam? )?\d+(?: h(?: \d+ min)?| min|h \d{2})$/.test(text)
}
