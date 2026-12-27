import { DAY_MS, ESTUFA_SIDES, ORCHARD, OVEN, itemInfo, HOUR_MS, MINUTE_MS, type RepairId } from '@ff2/shared'
import { SECTION } from '../constants'
import { spoutHour } from '../model/routine'
import { REPAIR_USE, REPAIR_USE_TEXT } from '../guideTexts'
import { el, durationLabel } from '../dom'
import { duration, hours, listed, number, reis } from '../format'
import { repairRows } from '../model/repairs'
import { villageFacts } from '../model/village'
import { CARPENTRY, SECTION_TEXT } from '../texts'
import { materialList, named } from './materials'
import { bullets, heading3, paper, table, wikiSection } from './section'

export function repairsSection(): HTMLElement {
  const text = SECTION_TEXT.carpintaria
  const rows = repairRows().map((row) => [
    named(row.icon, row.name),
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
    return use ? [el('span', {}, el('b', {}, `${CARPENTRY.names[id]}. `), use)] : []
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
      heading3(REPAIR_USE_TEXT.recipes, 'forno'),
      el('p', {}, REPAIR_USE_TEXT.eating),
      table(
        REPAIR_USE_TEXT.recipeHead,
        OVEN.recipes.map((r) => [
          named(r.product, r.name),
          number(r.level),
          materialList([
            { icon: r.input, qty: r.units, name: REPAIR_USE_TEXT.ingredient(itemInfo(r.input)!.name, r.units) },
          ]),
          durationLabel(duration(r.minutes * MINUTE_MS)),
          '+' + number(r.energy),
          reis(r.price),
        ]),
        { stack: true },
      ),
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
        { stack: true },
      ),
      heading3(CARPENTRY.pricesTitle),
      table(CARPENTRY.head, rows, { stack: true }),
    ),
  )
}
