/** "Nível, XP e energia": the energy bar, the work areas, the XP curve and the table of every Nível. */
import {
  ACUPUNCTURE,
  ENERGY_COST,
  JAR_MAX_HOURS,
  maxEnergyForLevel,
  RESTED_CAP_SPANS,
  RESTED_SHARE_PER_HOUR,
  SIDE_XP_SHARE,
} from '@ff2/shared'
import { FIRST_LEVEL, GUIDE, LEVEL_SEARCH_LIMIT, SEARCH_ATTR, SECTION, XP_LAST_LEVEL } from '../constants'
import { el } from '../dom'
import { number, percent, times } from '../format'
import { areaRows } from '../model/tools'
import { energyFacts, firstBedSpeedup, levelRows } from '../model/levels'
import { GUIDE_SECTION } from '../guideTexts'
import { AREA_SHAPE, ENERGY, SECTION_TEXT, XP } from '../texts'
import { bullets, heading3, note, paper, seeAlso, table, wikiSection } from './section'
import { CAST_ENERGY } from '@ff2/shared'

/** The first Nível at which the energy bar reaches its soft cap. */
function softCapLevel(): number {
  let level = 1
  while (maxEnergyForLevel(level) < energyFacts.softCap && level < LEVEL_SEARCH_LIMIT) level++
  return level
}

function areaTable(): HTMLElement {
  const rows = areaRows().map((row) => [
    AREA_SHAPE[row.shape],
    ENERGY.levelEnergy(row.byTool.enxada.level, row.byTool.enxada.energy),
    ENERGY.levelEnergy(row.byTool.regador.level, row.byTool.regador.energy),
  ])
  return table(ENERGY.areaHead, rows, { stack: true })
}

export function xpSection(): HTMLElement {
  const title = heading3(XP.tableTitle)
  title.id = 'xp-tabela'
  const list = table(
    [XP.head.level, XP.head.span, XP.head.total, XP.head.energy],
    levelRows(FIRST_LEVEL, XP_LAST_LEVEL).map((row) => [
      String(row.level),
      number(row.span),
      number(row.total),
      number(row.maxEnergy),
    ]),
    { numeric: 'all' },
  )
  list.id = 'xp-rolar'
  list.setAttribute(SEARCH_ATTR.figures, '')
  list.tabIndex = 0
  list.setAttribute('role', 'region')
  list.setAttribute('aria-labelledby', title.id)
  for (const cell of list.querySelectorAll('tbody td:first-child'))
    cell.replaceChildren(el('span', {}, cell.textContent))
  handOffScroll(list)
  return wikiSection(
    SECTION.xp,
    SECTION_TEXT.xp.title,
    SECTION_TEXT.xp.icon,
    paper(
      heading3(ENERGY.title, 'energia'),
      bullets([
        ENERGY.bar(energyFacts.base, energyFacts.step, energyFacts.everyLevels, energyFacts.softCap, softCapLevel()),
        ENERGY.afterCap(energyFacts.stepAfterCap, energyFacts.everyLevels),
        ENERGY.regen(ENERGY.perPoint(1 / energyFacts.awakePerMinute)),
        ENERGY.sleep(times(firstBedSpeedup)),
        seeAlso(ENERGY.eat, SECTION.cooking, GUIDE_SECTION.cozinha.title),
        seeAlso(ENERGY.acupuncture(ACUPUNCTURE.energy), SECTION.village, SECTION_TEXT.vila.title),
        ENERGY.costs(ENERGY_COST.till, ENERGY_COST.plant, ENERGY_COST.water, ENERGY_COST.harvest),
        ENERGY.cast(CAST_ENERGY),
      ]),
      heading3(ENERGY.areaTitle),
      areaTable(),
      note(ENERGY.areaNote),
    ),
    paper(
      heading3(XP.title, 'estrela'),
      bullets(
        [
          XP.curve,
          XP.harvest,
          XP.side(percent(SIDE_XP_SHARE)),
          seeAlso(XP.cooking, SECTION.cooking, GUIDE_SECTION.cozinha.title),
        ],
        XP.search,
      ),
      heading3(XP.restedTitle, 'estrela'),
      bullets(
        [
          XP.jar,
          XP.double,
          XP.rested(percent(RESTED_SHARE_PER_HOUR), XP.restedCap(RESTED_CAP_SPANS), `${JAR_MAX_HOURS} horas`),
        ],
        XP.search,
      ),
      title,
      el('div', { class: 'wk-xp' }, list),
    ),
  )
}

/** Some touch browsers hold a gesture at an inner scroll boundary. Only assist if the page hasn't moved. */
function handOffScroll(list: HTMLElement): void {
  let edge: { y: number; page: number } | undefined
  list.addEventListener(
    'touchstart',
    (e) => {
      edge = e.touches.length === 1 ? { y: e.touches[0]!.clientY, page: scrollY } : undefined
    },
    { passive: true },
  )
  list.addEventListener(
    'touchmove',
    (e) => {
      if (!edge || e.touches.length !== 1 || Math.abs(scrollY - edge.page) > 1) {
        edge = undefined
        return
      }
      const y = e.touches[0]!.clientY
      const dy = edge.y - y
      const atEdge = dy > 0 ? list.scrollTop + list.clientHeight >= list.scrollHeight - 1 : list.scrollTop <= 0
      if (atEdge && Math.abs(dy) > GUIDE.touchThreshold) window.scrollBy({ top: dy, behavior: 'instant' })
      edge = { y, page: scrollY }
    },
    { passive: true },
  )
}
