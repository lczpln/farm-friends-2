/**
 * The search box on the page: it asks the smart search (searchIndex.ts) which cards, table rows, chips and lines
 * (`data-item`) answer, hides the rest and puts the subjects that answer best first.
 */
import { SEARCH_ATTR, SECTION_NAME_BONUS, SECTION_NAME_BONUS_ASKED } from './constants'
import { WIKI_ASKS } from './searchAsks'
import { askedWords, buildIndex, searchIndex, type SearchIndex } from './searchIndex'

const ITEM = `[${SEARCH_ATTR.item}]`
const GROUP = `[${SEARCH_ATTR.group}]`

/** The element's words with a space between its parts: a card's name and its Nível are separate elements. */
function textOf(element: Element): string {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const parts: string[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) parts.push((node as Text).data)
  return parts.join(' ')
}

/** The title of the block an item is in; the page wraps each one with its lines (section.ts `paper`). */
function headingOf(item: Element): string {
  for (let block = item.parentElement; block && !block.dataset.secao; block = block.parentElement) {
    const heading = block.querySelector(':scope > h3')
    if (heading) return heading.getAttribute('aria-label') ?? heading.textContent ?? ''
  }
  return ''
}

/** The questions the item is known to answer. */
function asksOf(text: string): string[] {
  return WIKI_ASKS.filter(({ says }) => text.includes(says)).flatMap(({ asks }) => asks)
}

/** A line of a list or a paragraph, never a card of one. */
const isSentence = (item: Element): boolean => item.matches('li:not(.wk-carta), p')

/** What an item is about: a row's first cell, a chip's label, the bold name of a card or of a line. */
function nameOf(item: Element): string {
  if (item instanceof HTMLTableRowElement) return item.cells[0]?.textContent ?? ''
  if (item.matches('.wk-chip')) return item.textContent ?? ''
  return item.querySelector('b')?.textContent ?? ''
}

/** What the item's figures are under: its table's columns, and the stars over a price ("com 3 estrelas"). */
function columnsOf(item: Element): string {
  const heads = [...(item.closest('table')?.querySelectorAll('thead th') ?? [])].map((head) => head.textContent)
  const pictures = [...item.querySelectorAll('[role="img"]')].map((picture) => picture.getAttribute('aria-label'))
  return [...heads, ...pictures].join(' ')
}

export interface PageSearch {
  apply: (query: string) => PageAnswer
}

export interface PageAnswer {
  /** Items left on the page; undefined when the query is empty (everything shows). */
  shown?: number
  corrected?: string
  closest?: boolean
  /** Only the best ones show: there were more. */
  isCut?: boolean
  /** Every section, the ones that answer best first; page order when nothing is being searched. */
  order: HTMLElement[]
}

/** A list, a table's body or a row of cards, whose items can stand in any order. */
interface ItemList {
  parent: Element
  /** In the order of the page. */
  children: readonly Element[]
}

/** The parents that hold only items, so the best answer can come first in each. */
function listsOf(items: readonly Element[]): ItemList[] {
  return [...new Set(items.map((item) => item.parentElement!))]
    .map((parent) => ({ parent, children: [...parent.children] }))
    .filter(({ children }) => children.length > 1 && children.every((child) => child.matches(ITEM)))
}

function arrange(parent: Element, children: readonly Element[]): void {
  if (children.some((child, place) => parent.children[place] !== child)) parent.append(...children)
}

/** Reads the whole page once; `apply` then only looks words up. */
export function bindSearch(sections: readonly HTMLElement[]): PageSearch {
  const pageOrder = [...sections]
  const items = pageOrder.flatMap((section) =>
    [...section.querySelectorAll<HTMLElement>(ITEM)].map((element) => ({ element, section })),
  )
  const index: SearchIndex = buildIndex(
    items.map(({ element, section }) => ({
      text: `${element.getAttribute(SEARCH_ATTR.extra) ?? ''} ${textOf(element)}`,
      title: element.closest(`[${SEARCH_ATTR.figures}]`) ? '' : `${section.dataset.titulo ?? ''} ${headingOf(element)}`,
      name: nameOf(element),
      columns: columnsOf(element),
      isSentence: isSentence(element),
      asks: asksOf(element.textContent?.replace(/\s+/g, ' ') ?? ''),
    })),
  )
  const numbers = new Map<Element, number>(items.map(({ element }, number) => [element, number]))
  const lists = listsOf(items.map(({ element }) => element))
  const names = buildIndex(pageOrder.map((section) => ({ text: section.dataset.titulo ?? '', title: '' })))

  function apply(query: string): PageAnswer {
    const searching = askedWords(query).length > 0
    document.body.classList.toggle('buscando', searching)
    const { scores, corrected, closest, isQuestion, isCut } = searchIndex(index, query)
    const best = new Map<HTMLElement, number>()
    const bestIn = new Map<Element, number>()
    items.forEach(({ element, section }, number) => {
      const score = scores.get(number)
      element.hidden = searching && score === undefined
      if (score === undefined) return
      best.set(section, Math.max(best.get(section) ?? 0, score))
      for (let group = element.closest(GROUP); group; group = group.parentElement?.closest(GROUP) ?? null) {
        bestIn.set(group, Math.max(bestIn.get(group) ?? 0, score))
      }
    })
    for (const { parent, children } of lists) {
      const score = (child: Element): number => scores.get(numbers.get(child) ?? -1) ?? 0
      arrange(parent, searching ? [...children].sort((a, b) => score(b) - score(a)) : children)
    }
    for (const section of pageOrder) {
      for (const group of section.querySelectorAll<HTMLElement>(GROUP)) {
        group.hidden = searching && !group.querySelector(`${ITEM}:not([hidden])`)
        // The best answer's block comes first in its paper, and its paper first in the subject (`order` in guide.css).
        group.style.order = searching ? String(-Math.round(bestIn.get(group) ?? 0)) : ''
      }
      section.hidden = searching && !best.has(section)
    }
    if (!searching) return { order: pageOrder }
    const named = searchIndex(names, corrected ?? query)
    const bonus = isQuestion ? SECTION_NAME_BONUS_ASKED : SECTION_NAME_BONUS
    const value = (section: HTMLElement): number =>
      (best.get(section) ?? 0) * (named.scores.has(pageOrder.indexOf(section)) ? bonus : 1)
    const order = [...pageOrder].sort((a, b) => value(b) - value(a))
    return { shown: scores.size, corrected, closest, isCut, order }
  }
  return { apply }
}
