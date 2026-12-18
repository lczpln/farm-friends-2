/** The building blocks every wiki section shares: the section frame with its plank heading, paper and tables. */
import { SEARCH_ATTR, type SectionId } from '../constants'
import { el, icon, type Child } from '../dom'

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

export const paper = (...children: Child[]): HTMLDivElement => el('div', { class: 'papel wk-papel' }, ...children)

/** Two papers side by side on wide screens, stacked on phones. */
export const pair = (...papers: Child[]): HTMLDivElement => el('div', { class: 'wk-dois' }, ...papers)

export const heading3 = (title: string, iconId?: string): HTMLHeadingElement =>
  el('h3', {}, iconId ? icon(iconId) : null, title)

export const bullets = (items: readonly Child[]): HTMLUListElement =>
  el('ul', { class: 'wk-pontos' }, ...items.map((item) => el('li', {}, item)))

export const note = (text: string): HTMLParagraphElement => el('p', { class: 'wk-nota' }, text)

export interface TableOptions {
  /** Each cell gets its column's name, so a phone shows the table as labelled rows. */
  stack?: boolean
  /** On phones each row is a name line and one short line of details instead of labelled rows. */
  compact?: boolean
  /** Columns whose figures line up on the right. */
  numeric?: 'all'
  /** Filter the rows with the search box. */
  searchable?: boolean
}

export function table(
  head: readonly string[],
  rows: readonly (readonly Child[])[],
  options: TableOptions = {},
): HTMLElement {
  const isNumeric = (column: number): boolean => options.numeric === 'all' && Number.isInteger(column)
  const header = el(
    'tr',
    {},
    ...head.map((label, column) => el('th', { class: isNumeric(column) ? 'n' : undefined }, label)),
  )
  const body = rows.map((cells) =>
    el(
      'tr',
      options.searchable === false ? {} : { [SEARCH_ATTR.item]: '' },
      ...cells.map((cell, column) =>
        el('td', { 'data-l': head[column], class: isNumeric(column) ? 'n' : undefined }, cell),
      ),
    ),
  )
  return el(
    'div',
    { class: 'wk-rolar' },
    el(
      'table',
      { class: options.compact ? 'wk-compacta' : options.stack ? 'wk-empilha' : undefined },
      el('thead', {}, header),
      el('tbody', {}, ...body),
    ),
  )
}
