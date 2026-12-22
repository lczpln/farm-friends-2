import { HOUR_MS } from '@ff2/shared'
import { SECTION } from '../constants'
import { el, icon, durationLabel } from '../dom'
import { duration, number, reis } from '../format'
import { repairRows } from '../model/repairs'
import { villageFacts } from '../model/village'
import { CARPENTRY, SECTION_TEXT } from '../texts'
import { heading3, paper, table, wikiSection } from './section'

export function repairsSection(): HTMLElement {
  const text = SECTION_TEXT.carpintaria
  const rows = repairRows().map((row) => [
    el('span', { class: 'wk-nome' }, icon(row.icon), row.name),
    number(row.nivel),
    reis(row.reis),
    number(row.wood),
    number(row.stone),
    row.copperBars ? number(row.copperBars) : '—',
    durationLabel(duration(row.hours * HOUR_MS)),
  ])
  return wikiSection(
    SECTION.repairs,
    text.title,
    text.icon,
    paper(
      heading3(CARPENTRY.title),
      el('p', {}, text.intro(villageFacts.openHour, villageFacts.closeHour)),
      table(CARPENTRY.head, rows, { stack: true }),
    ),
  )
}
