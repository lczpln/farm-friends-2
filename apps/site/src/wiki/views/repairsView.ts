import { ESTUFA_SIDES, HOUR_MS, type RepairId } from '@ff2/shared'
import { SECTION } from '../constants'
import { PRICED_GROUP } from '../itemLinks'
import { orchardRows, type MonthRun } from '../model/orchard'
import { spoutHour } from '../model/routine'
import { GUIDE_SECTION, MONTHS, REPAIR_USE, REPAIR_USE_TEXT } from '../guideTexts'
import { el, durationLabel } from '../dom'
import { duration, hours, listed, number, reis } from '../format'
import { repairName, repairRows } from '../model/repairs'
import { villageFacts } from '../model/village'
import { CARPENTRY, CROP_STAT, SECTION_TEXT } from '../texts'
import { materialList, named } from './materials'
import { bullets, heading3, paper, seeAlso, table, wikiSection } from './section'
import { starCells, starHead } from './starPrices'

/** The jobs that bring a place to cook. */
const COOKS: ReadonlySet<RepairId> = new Set(['casa', 'forno'])

const monthName = (month: number): string => MONTHS[month - 1]!
const monthsLabel = ({ from, to }: MonthRun): string =>
  from === to ? monthName(from) : REPAIR_USE_TEXT.months(monthName(from), monthName(to))

export function repairsSection(): HTMLElement {
  const text = SECTION_TEXT.carpintaria
  const orchard = orchardRows(MONTHS.length)
  const rows = repairRows().map((row) => [
    named(row.icon, row.name, row.key),
    number(row.nivel),
    reis(row.reis),
    materialList(row.materials),
    durationLabel(hours(row.hours * HOUR_MS)),
  ])
  const greenhouse = ESTUFA_SIDES.map((side) => side * side)
  const extra: Partial<Record<RepairId, string>> = {
    estufa: REPAIR_USE_TEXT.greenhouse(greenhouse[0]!, listed(greenhouse.slice(1).map(String))),
    bica: REPAIR_USE_TEXT.spout(spoutHour),
  }
  const uses = [...new Set(repairRows().map((row) => row.id))].flatMap((id) => {
    const use = [REPAIR_USE[id], extra[id]].filter(Boolean).join(' ')
    const recipes = COOKS.has(id) && seeAlso(REPAIR_USE_TEXT.recipes, SECTION.cooking, GUIDE_SECTION.cozinha.title)
    return use ? [el('span', {}, el('b', {}, `${repairName(id)}. `), use, recipes || null)] : []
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
      heading3(REPAIR_USE_TEXT.orchardTitle, 'viveiro', PRICED_GROUP.fruits),
      bullets(REPAIR_USE_TEXT.orchardTips, REPAIR_USE_TEXT.orchardSearch),
      table(
        starHead(REPAIR_USE_TEXT.orchardHead, CROP_STAT.sell),
        orchard.map(({ tree, firstMs, nextMs, nextOffSeasonMs, season }) => [
          named(tree.fruit, tree.name),
          number(tree.level),
          reis(tree.fair),
          durationLabel(duration(firstMs)),
          durationLabel(duration(nextMs)),
          durationLabel(duration(nextOffSeasonMs)),
          season.map(monthsLabel).join(REPAIR_USE_TEXT.andMonths),
          number(tree.units),
          ...starCells(CROP_STAT.sell, tree.price),
        ]),
        {
          stack: true,
          wrapHead: true,
          rowSearch: REPAIR_USE_TEXT.orchardSearch,
          about: orchard.map(({ tree }) => tree.fruit),
        },
      ),
      heading3(CARPENTRY.pricesTitle),
      table(CARPENTRY.head, rows, { stack: true, about: repairRows().map((row) => row.key) }),
    ),
  )
}
