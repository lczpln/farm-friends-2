/** The building blocks every wiki section shares: the section frame with its plank heading, paper and tables. */
import { SEARCH_ATTR, type SectionId } from '../constants'
import { append, el, icon, type Child } from '../dom'
import { itemId } from '../itemLinks'
import { CROP_STAT, MINE } from '../texts'

/** `<section>` with a wood plank heading (icon + bitmap title) over the content. */
export function wikiSection(id: SectionId, title: string, iconId: string, ...body: Child[]): HTMLElement {
  const heading = el(
    'h2',
    { class: 'wk-cabeca wk-tabua', 'aria-label': title },
    icon(iconId),
    el('span', { class: 'wk-titulo', 'data-fonte': 'hud' }, title),
  )
  return el('section', { class: 'wk-secao', id, 'data-secao': id, 'data-titulo': title }, heading, ...body)
}

/**
 * Keep each heading with its results, so a filtered table or list leaves no orphan title. A paragraph is an answer like
 * any line of a list: left out of the search, what it says could not be found.
 */
export function paper(...children: Child[]): HTMLDivElement {
  const panel = el('div', { class: 'papel wk-papel' })
  let block = panel
  for (const child of children) {
    if (child instanceof HTMLHeadingElement) {
      block = el('div', { [SEARCH_ATTR.group]: '' })
      panel.append(block)
    }
    if (child instanceof HTMLParagraphElement) child.setAttribute(SEARCH_ATTR.item, '')
    append(block, [child])
  }
  for (const group of panel.querySelectorAll(`:scope > div[${SEARCH_ATTR.group}]`)) {
    if (!group.querySelector(`[${SEARCH_ATTR.item}]`)) {
      group.removeAttribute(SEARCH_ATTR.group)
      group.setAttribute(SEARCH_ATTR.item, '')
    }
  }
  if (panel.querySelector(`[${SEARCH_ATTR.item}]`)) panel.setAttribute(SEARCH_ATTR.group, '')
  return panel
}

/** Two papers side by side on wide screens, stacked on phones. */
export const pair = (...papers: Child[]): HTMLDivElement => el('div', { class: 'wk-dois' }, ...papers)

/** `about`: the thing the paragraph under it tells about, for the links to it. */
export const heading3 = (title: string, iconId?: string, about?: string): HTMLHeadingElement =>
  el('h3', { id: about && itemId(about) }, iconId ? icon(iconId) : null, title)

/** `search`: words that also find every line of the list, for what people type but the text does not say. */
export const bullets = (items: readonly Child[], search?: string): HTMLUListElement =>
  el(
    'ul',
    { class: 'wk-pontos' },
    ...items.map((item) => el('li', { [SEARCH_ATTR.item]: '', [SEARCH_ATTR.extra]: search }, item)),
  )

/** Numbered lines, for what is done in order. */
export const steps = (items: readonly Child[], search?: string): HTMLOListElement =>
  el(
    'ol',
    { class: 'wk-pontos wk-passos' },
    ...items.map((item) => el('li', { [SEARCH_ATTR.item]: '', [SEARCH_ATTR.extra]: search }, item)),
  )

/** A link to another subject or subheading anchor of the wiki. */
export const sectionLink = (target: string, title: string): HTMLAnchorElement => el('a', { href: `#${target}` }, title)

/** "Veja mais em Clima.": a sentence that ends in a link to another subject or subheading. */
export const seeAlso = (lead: string, target: string, title: string): HTMLSpanElement =>
  el('span', {}, lead, sectionLink(target, title), '.')

export const note = (text: string): HTMLParagraphElement => el('p', { class: 'wk-nota' }, text)

export interface TableOptions {
  /** Each cell gets its column's name, so a phone shows the table as labelled rows. */
  stack?: boolean
  /** On phones each row is a name line and one short line of details instead of labelled rows. */
  compact?: boolean
  /** On phones the pictures stand over their names: for many narrow columns that must stay side by side. */
  tight?: boolean
  /** Column names may take two lines on wide screens: for many columns with long names. */
  wrapHead?: boolean
  /** Columns whose figures line up on the right. */
  numeric?: 'all'
  /** What each row tells about, by its key: links to that thing arrive there (itemLinks.ts). */
  about?: readonly (string | undefined)[]
  /** More words that every row answers to. */
  rowSearch?: string
  /** Filter the rows with the search box. */
  searchable?: boolean
}

/** A column's name as text: a heading may be a picture with its name. */
const labelOf = (head: string | HTMLElement | undefined): string | undefined =>
  typeof head === 'string' ? head : (head?.textContent ?? undefined)

const LAYOUT_CLASS = { compact: 'wk-compacta', stack: 'wk-empilha', tight: 'wk-apertada', plain: undefined } as const
const layoutOf = (options: TableOptions): keyof typeof LAYOUT_CLASS =>
  options.compact ? 'compact' : options.stack ? 'stack' : options.tight ? 'tight' : 'plain'

export function table(
  head: readonly (string | HTMLElement)[],
  rows: readonly (readonly Child[])[],
  options: TableOptions = {},
): HTMLElement {
  const isNumeric = (column: number): boolean => options.numeric === 'all' && Number.isInteger(column)
  const withStars = rows[0]?.some((cell) => cell instanceof HTMLElement && cell.matches('.wk-por-estrela'))
  const header = el(
    'tr',
    {},
    ...head.map((label, column) => el('th', { class: isNumeric(column) ? 'n' : undefined }, label)),
  )
  // "Nível 20" and "andar 20" find the row of that number: the figure alone would be anything.
  const numbered = head.findIndex((label) => label === CROP_STAT.level || label === MINE.floor)
  const body = rows.map((cells, place) => {
    const key = options.about?.[place]
    return el(
      'tr',
      {
        id: key && itemId(key),
        ...(options.searchable === false
          ? {}
          : {
              [SEARCH_ATTR.item]: '',
              [SEARCH_ATTR.extra]:
                [numbered < 0 ? undefined : `${labelOf(head[numbered])} ${cells[numbered]}`, options.rowSearch]
                  .filter(Boolean)
                  .join(' ') || undefined,
            }),
      },
      ...cells.map((cell, column) =>
        el('td', { 'data-l': labelOf(head[column]), class: isNumeric(column) ? 'n' : undefined }, cell),
      ),
    )
  })
  return el(
    'div',
    { class: 'wk-rolar', [SEARCH_ATTR.group]: options.searchable === false ? undefined : '' },
    el(
      'table',
      {
        class: [LAYOUT_CLASS[layoutOf(options)], withStars && 'wk-com-estrelas'].filter(Boolean).join(' ') || undefined,
      },
      el('thead', { class: options.wrapHead ? 'wk-cabeca-quebra' : undefined }, header),
      el('tbody', {}, ...body),
    ),
  )
}
