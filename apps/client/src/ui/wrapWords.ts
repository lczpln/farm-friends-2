/**
 * Breaks a text into lines of whole words that fit. A text that types out needs its breaks before the first letter:
 * wrapped as it grows, a word would start on one line and jump to the next.
 */
export function wrapWords(text: string, fits: (line: string) => boolean): string[] {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const longer = lines.length > 0 ? `${lines.at(-1)} ${word}` : word
    if (lines.length > 0 && fits(longer)) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  return lines
}

/** The same number of lines, as even as whole words allow, so none is left with a single word. */
export function wrapEvenly(text: string, widthOf: (line: string) => number, maxWidth: number): string[] {
  const wrap = (width: number) => wrapWords(text, (line) => widthOf(line) <= width)
  let lines = wrap(maxWidth)
  const count = lines.length
  for (;;) {
    // Narrower than its widest line: the next different way to break it.
    const narrower = wrap(Math.max(...lines.map(widthOf)) - 1)
    if (narrower.length > count || narrower.join() === lines.join()) return lines
    lines = narrower
  }
}
