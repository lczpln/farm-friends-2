/** "O que cada nível libera": one row per Nível with a medal and a chip for each thing it opens. */
import { DEFAULT_LEVEL_RANGE, LEVEL_RANGES, SEARCH_ATTR, SECTION } from '../constants'
import { el, icon } from '../dom'
import { ITEM_ATTR } from '../itemLinks'
import { timeline } from '../model/timeline'
import { LEVEL_RANGE_ALL, LEVEL_RANGE_GROUP, SECTION_TEXT, levelLabel, levelRangeLabel } from '../texts'
import { paper, wikiSection } from './section'

const ROW_RANGE = { from: 'data-de', to: 'data-ate' } as const

function rangeLabel(index: number): string {
  const range = LEVEL_RANGES[index]!
  return index === LEVEL_RANGES.length - 1 ? LEVEL_RANGE_ALL : levelRangeLabel(range.from, range.to)
}

export function medal(level: number, small = ''): HTMLElement {
  return el('span', { class: 'wk-medalha' }, small ? el('small', {}, small) : null, el('span', {}, String(level)))
}

function rowOf(level: number, unlocks: ReturnType<typeof timeline>[number]['unlocks']): HTMLElement {
  const label = levelLabel(level)
  const chips = unlocks.map((unlock) =>
    el(
      'span',
      { class: 'wk-chip', [SEARCH_ATTR.item]: '', [SEARCH_ATTR.extra]: label, [ITEM_ATTR]: unlock.key ?? unlock.icon },
      icon(unlock.icon),
      unlock.label,
    ),
  )
  return el(
    'li',
    { class: 'wk-marco', [SEARCH_ATTR.group]: '', 'data-nivel': String(level) },
    medal(level),
    el('div', { class: 'wk-chips' }, el('span', { class: 'sr-only' }, label), ...chips),
  )
}

export function timelineSection(): HTMLElement {
  const rows = timeline().map((row) => rowOf(row.level, row.unlocks))
  const list = el('ol', { class: 'wk-marcos' }, ...rows)
  const buttons = LEVEL_RANGES.map((range, index) =>
    el(
      'button',
      {
        class: 'wk-botao',
        type: 'button',
        'aria-pressed': String(index === DEFAULT_LEVEL_RANGE),
        [ROW_RANGE.from]: String(range.from),
        [ROW_RANGE.to]: String(range.to),
      },
      rangeLabel(index),
    ),
  )
  const showRange = (button: HTMLElement): void => {
    for (const other of buttons) other.setAttribute('aria-pressed', String(other === button))
    const from = Number(button.getAttribute(ROW_RANGE.from))
    const to = Number(button.getAttribute(ROW_RANGE.to))
    for (const row of list.children) {
      const level = Number((row as HTMLElement).dataset.nivel)
      ;(row as HTMLElement).classList.toggle('fora-da-faixa', level < from || level > to)
    }
  }
  for (const button of buttons) button.addEventListener('click', () => showRange(button))
  showRange(buttons[DEFAULT_LEVEL_RANGE]!)
  return wikiSection(
    SECTION.levels,
    SECTION_TEXT.niveis.title,
    SECTION_TEXT.niveis.icon,
    paper(
      el('p', {}, SECTION_TEXT.niveis.intro),
      el('div', { class: 'wk-filtros', role: 'group', 'aria-label': LEVEL_RANGE_GROUP }, ...buttons),
      list,
    ),
  )
}
