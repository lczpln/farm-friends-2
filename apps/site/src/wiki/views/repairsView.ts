import { ESTUFA_SIDES, HOUR_MS } from '@ff2/shared'
import { SECTION } from '../constants'
import { spoutHour } from '../model/routine'
import { REPAIR_USE, REPAIR_USE_TEXT } from '../guideTexts'
import { el, icon, durationLabel } from '../dom'
import { hours, listed, number, reis } from '../format'
import { repairRows } from '../model/repairs'
import { villageFacts } from '../model/village'
import { CARPENTRY, SECTION_TEXT } from '../texts'
import { bullets, heading3, paper, table, wikiSection } from './section'

export function repairsSection(): HTMLElement {
  const text = SECTION_TEXT.carpintaria
  const rows = repairRows().map((row) => [
    el('span', { class: 'wk-nome' }, icon(row.icon), row.name),
    number(row.nivel),
    reis(row.reis),
    number(row.wood),
    number(row.stone),
    row.copperBars ? number(row.copperBars) : '—',
    durationLabel(hours(row.hours * HOUR_MS)),
  ])
  const uses = [...new Set(repairRows().map((row) => row.id))].flatMap((id) => {
    const use = REPAIR_USE[id]
    return use ? [el('span', {}, el('b', {}, `${CARPENTRY.names[id]}. `), use)] : []
  })
  const sizes = listed(ESTUFA_SIDES.map(REPAIR_USE_TEXT.size))
  return wikiSection(
    SECTION.repairs,
    text.title,
    text.icon,
    paper(
      heading3(CARPENTRY.title),
      el('p', {}, text.intro(villageFacts.openHour, villageFacts.closeHour)),
      heading3(REPAIR_USE_TEXT.title),
      bullets([...uses, REPAIR_USE_TEXT.greenhouse(sizes), REPAIR_USE_TEXT.spout(spoutHour)]),
      heading3(CARPENTRY.pricesTitle),
      table(CARPENTRY.head, rows, { stack: true }),
    ),
  )
}
