import { DAY_MS, ESTUFA_SIDES, HOUR_MS, ORCHARD, type RepairId } from '@ff2/shared'
import { SECTION } from '../constants'
import { spoutHour } from '../model/routine'
import { GUIDE_SECTION, REPAIR_USE, REPAIR_USE_TEXT } from '../guideTexts'
import { el, durationLabel } from '../dom'
import { duration, hours, listed, number, reis } from '../format'
import { repairRows } from '../model/repairs'
import { villageFacts } from '../model/village'
import { CARPENTRY, SECTION_TEXT } from '../texts'
import { materialList, named } from './materials'
import { bullets, heading3, paper, seeAlso, table, wikiSection } from './section'

/** The jobs that bring a place to cook. */
const COOKS: ReadonlySet<RepairId> = new Set(['casa', 'forno'])

export function repairsSection(): HTMLElement {
  const text = SECTION_TEXT.carpintaria
  const rows = repairRows().map((row) => [
    named(row.icon, row.name, row.key),
    number(row.nivel),
    reis(row.reis),
    materialList(row.materials),
    durationLabel(hours(row.hours * HOUR_MS)),
  ])
  const extra: Partial<Record<RepairId, string>> = {
    estufa: REPAIR_USE_TEXT.greenhouse(listed(ESTUFA_SIDES.map(REPAIR_USE_TEXT.size))),
    bica: REPAIR_USE_TEXT.spout(spoutHour),
  }
  const uses = [...new Set(repairRows().map((row) => row.id))].flatMap((id) => {
    const use = [REPAIR_USE[id], extra[id]].filter(Boolean).join(' ')
    const recipes = COOKS.has(id) && seeAlso(REPAIR_USE_TEXT.recipes, SECTION.cooking, GUIDE_SECTION.cozinha.title)
    return use ? [el('span', {}, el('b', {}, `${CARPENTRY.names[id]}. `), use, recipes || null)] : []
  })
  return wikiSection(
    SECTION.repairs,
    text.title,
    text.icon,
    paper(
      heading3(CARPENTRY.title),
      el('p', {}, text.intro(villageFacts.openHour, villageFacts.closeHour)),
      heading3(REPAIR_USE_TEXT.title),
      bullets(uses),
      heading3(REPAIR_USE_TEXT.orchardTitle, 'viveiro'),
      bullets(REPAIR_USE_TEXT.orchardTips, REPAIR_USE_TEXT.orchardSearch),
      table(
        REPAIR_USE_TEXT.orchardHead,
        ORCHARD.map((t) => [
          named(t.fruit, t.name),
          number(t.level),
          reis(t.fair),
          durationLabel(duration(t.first * DAY_MS)),
          number(t.units),
          reis(t.price),
        ]),
        { stack: true, about: ORCHARD.map((t) => t.fruit) },
      ),
      heading3(CARPENTRY.pricesTitle),
      table(CARPENTRY.head, rows, { stack: true, about: repairRows().map((row) => row.key) }),
    ),
  )
}
