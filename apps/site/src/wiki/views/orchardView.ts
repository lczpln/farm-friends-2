/** "Árvores frutíferas": planting fruit trees, seasons, nursery saplings and harvest prices. */
import { SECTION } from '../constants'
import { durationLabel, el } from '../dom'
import { duration, number, reis } from '../format'
import { GUIDE_SECTION, MONTHS, ORCHARD_GUIDE } from '../guideTexts'
import { PRICED_GROUP, itemId, jobKey } from '../itemLinks'
import { orchardRows, type MonthRun } from '../model/orchard'
import { CROP_STAT } from '../texts'
import { named } from './materials'
import { bullets, heading3, paper, seeAlso, table, wikiSection } from './section'
import { starCells, starHead } from './starPrices'

const monthName = (month: number): string => MONTHS[month - 1]!
const monthsLabel = ({ from, to }: MonthRun): string =>
  from === to ? monthName(from) : ORCHARD_GUIDE.months(monthName(from), monthName(to))

export function orchardSection(): HTMLElement {
  const { title, icon } = GUIDE_SECTION.frutiferas
  const orchard = orchardRows(MONTHS.length)
  return wikiSection(
    SECTION.orchard,
    title,
    icon,
    paper(
      el('p', {}, ORCHARD_GUIDE.intro),
      heading3(ORCHARD_GUIDE.rulesTitle, 'viveiro'),
      bullets(
        [
          ...ORCHARD_GUIDE.tips,
          seeAlso(ORCHARD_GUIDE.nurseryLink, itemId(jobKey('viveiro', 1)), ORCHARD_GUIDE.nurseryName),
        ],
        ORCHARD_GUIDE.search,
      ),
    ),
    paper(
      heading3(ORCHARD_GUIDE.tableTitle, 'fruta-uva', PRICED_GROUP.fruits),
      table(
        starHead(ORCHARD_GUIDE.head, CROP_STAT.sell),
        orchard.map(({ tree, firstMs, nextMs, nextOffSeasonMs, season }) => [
          named(tree.fruit, tree.name),
          number(tree.level),
          reis(tree.fair),
          durationLabel(duration(firstMs)),
          durationLabel(duration(nextMs)),
          durationLabel(duration(nextOffSeasonMs)),
          season.map(monthsLabel).join(ORCHARD_GUIDE.andMonths),
          number(tree.units),
          ...starCells(CROP_STAT.sell, tree.price),
        ]),
        {
          stack: true,
          wrapHead: true,
          rowSearch: ORCHARD_GUIDE.search,
          about: orchard.map(({ tree }) => tree.fruit),
        },
      ),
    ),
  )
}
