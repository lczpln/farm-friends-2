/**
 * The search box: accent-insensitive, every word of the query must appear. It filters the cards, table rows and chips
 * (`data-item`), hides a group or a section that has nothing left, and counts what is shown.
 */
import { SEARCH_ATTR, SEARCH_MIN_CHARS } from './constants'
import { CROP_STAT } from './texts'

/** Lower case without accents or extra spaces: "Traíra" and "traira" meet. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

const LEVEL = normalize(CROP_STAT.level)

export function words(query: string): string[] {
  const clean = normalize(query)
  return clean.length < SEARCH_MIN_CHARS ? [] : clean.split(' ')
}

/** Whether every word of the query is somewhere in the (already normalized) text. */
export function matchesWords(haystack: string, queryWords: readonly string[]): boolean {
  // Keep a level and its number together. A price or an XP total can contain the same digits.
  return queryWords.every((word, index) => {
    if (queryWords[index - 1] === LEVEL && /^\d+$/.test(word)) {
      return new RegExp(`${LEVEL} ${word}(?!\\d)`).test(haystack)
    }
    return haystack.includes(word)
  })
}

const haystacks = new WeakMap<Element, string>()
function haystackOf(item: Element): string {
  let text = haystacks.get(item)
  if (text === undefined) {
    text = normalize(`${item.getAttribute(SEARCH_ATTR.extra) ?? ''} ${item.textContent ?? ''}`)
    haystacks.set(item, text)
  }
  return text
}

export interface SearchResult {
  /** Items left on the page; undefined when the query is empty (everything shows). */
  shown: number | undefined
}

const ITEM = `[${SEARCH_ATTR.item}]`
const GROUP = `[${SEARCH_ATTR.group}]`

/** Applies the query to every section under `root`; returns how many items stay. */
export function applySearch(root: HTMLElement, query: string): SearchResult {
  const queryWords = words(query)
  const searching = queryWords.length > 0
  document.body.classList.toggle('buscando', searching)
  let shown = 0
  for (const section of root.querySelectorAll<HTMLElement>('.wk-secao')) {
    const items = section.querySelectorAll<HTMLElement>(ITEM)
    const titleHit = searching && matchesWords(normalize(section.dataset.titulo ?? ''), queryWords)
    let visible = 0
    for (const item of items) {
      const hit = !searching || titleHit || matchesWords(haystackOf(item), queryWords)
      item.hidden = !hit
      if (hit) visible++
    }
    for (const group of section.querySelectorAll<HTMLElement>(GROUP)) {
      group.hidden = searching && group.querySelectorAll(`${ITEM}:not([hidden])`).length === 0
    }
    section.hidden = searching && visible === 0
    if (searching) shown += visible
  }
  return { shown: searching ? shown : undefined }
}
