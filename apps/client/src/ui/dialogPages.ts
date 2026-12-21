/** A sentence ends at . ! ? or … followed by a space. */
const SENTENCE_END = /(?<=[.!?…])\s+/

/**
 * Splits a speech line into pages that each fit the speech box. `fits` says whether a piece of text fits the box whole
 * (wrapped to its width). Whole sentences are kept together where they fit, so a page never ends on a stray word;
 * a sentence too long for one page breaks between words, and a single word too long for the box gets its own page.
 */
export function splitIntoPages(line: string, fits: (text: string) => boolean): string[] {
  const pages: string[] = []
  let page = ''
  /** Adds a piece to the open page if it still fits; reports false when it does not. */
  const tryAppend = (piece: string): boolean => {
    const longer = page ? `${page} ${piece}` : piece
    if (!fits(longer)) return false
    page = longer
    return true
  }
  const closePage = () => {
    if (page) pages.push(page)
    page = ''
  }
  for (const sentence of line.split(SENTENCE_END).filter(Boolean)) {
    if (tryAppend(sentence)) continue
    closePage()
    for (const word of sentence.split(' ').filter(Boolean)) {
      if (tryAppend(word)) continue
      closePage()
      page = word
    }
  }
  closePage()
  return pages
}

/** Centre the continuation arrow in the right margin, leaving at least a pixel on either side.
 * The text keeps its full measure and page breaks, even on a line that fills the last row. */
export function continueMarkLayout(paperWidth: number, padding: number, markWidth: number) {
  const scale = Math.min(1, (padding - 2) / markWidth)
  const right = paperWidth / 2
  const x = Math.round(right - (padding - markWidth * scale) / 2)
  return { x, scale }
}
