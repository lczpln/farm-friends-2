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
